import type { Finding, Schema, Severity } from "../types.js";

type Direction = "input" | "output";

interface Ctx {
  direction: Direction;
  tool: string;
  findings: Finding[];
}

const ANNOTATIONS = new Set([
  "title",
  "description",
  "examples",
  "default",
  "$comment",
  "$schema",
  "$id",
  "deprecated",
  "readOnly",
  "writeOnly",
]);

export function compareSchema(
  baseline: Schema | undefined,
  candidate: Schema | undefined,
  direction: Direction,
  tool: string,
  path: string,
  findings: Finding[],
): void {
  const ctx: Ctx = { direction, tool, findings };
  walk(normalize(baseline), normalize(candidate), path, ctx);
}

function normalize(schema: Schema | undefined): Schema {
  if (schema === undefined) return {};
  return schema;
}

function walk(baseline: Schema, candidate: Schema, path: string, ctx: Ctx): void {
  if (baseline === true && candidate === true) return;
  if (baseline === false && candidate === false) return;

  if (candidate === false && baseline !== false) {
    push(ctx, "breaking", "SCHEMA_NOW_REJECTS_ALL", path, "The candidate schema rejects every value.");
    return;
  }
  if (baseline === false && candidate !== false) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "breaking",
      "SCHEMA_NOW_ACCEPTS_VALUES",
      path,
      "The baseline rejected every value and the candidate does not.",
    );
    return;
  }
  if (baseline === true || candidate === true) {
    if (baseline === true && candidate !== true) {
      push(
        ctx,
        "breaking",
        "SCHEMA_NARROWED_FROM_TRUE",
        path,
        "The baseline accepted every value; the candidate adds constraints.",
      );
    } else if (candidate === true && baseline !== true) {
      push(
        ctx,
        ctx.direction === "input" ? "compatible" : "review",
        "SCHEMA_WIDENED_TO_TRUE",
        path,
        "The candidate accepts every value.",
      );
    }
    return;
  }

  const oldSchema = baseline as Record<string, unknown>;
  const newSchema = candidate as Record<string, unknown>;

  compareType(oldSchema, newSchema, path, ctx);
  compareEnum(oldSchema, newSchema, path, ctx);
  compareConst(oldSchema, newSchema, path, ctx);
  compareNumberBounds(oldSchema, newSchema, path, ctx);
  compareStringBounds(oldSchema, newSchema, path, ctx);
  compareArray(oldSchema, newSchema, path, ctx);
  compareObject(oldSchema, newSchema, path, ctx);
  compareComposition(oldSchema, newSchema, path, ctx);
  compareUnknownKeywords(oldSchema, newSchema, path, ctx);
}

function compareType(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  const oldTypes = typeSet(baseline.type);
  const newTypes = typeSet(candidate.type);
  if (!oldTypes && !newTypes) return;
  if (!oldTypes && newTypes) {
    push(ctx, "breaking", "TYPE_ADDED", path, `Candidate now requires type ${formatTypes(newTypes)}.`);
    return;
  }
  if (oldTypes && !newTypes) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "TYPE_REMOVED",
      path,
      "Candidate no longer declares a type.",
    );
    return;
  }
  if (!oldTypes || !newTypes) return;

  const missing = [...oldTypes].filter((type) => !covers(newTypes, type));
  if (missing.length > 0) {
    push(
      ctx,
      "breaking",
      "TYPE_NARROWED",
      path,
      `Candidate no longer accepts ${formatTypes(new Set(missing))}.`,
    );
  }

  const added = [...newTypes].filter((type) => !covers(oldTypes, type));
  if (added.length > 0 && missing.length === 0) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "TYPE_WIDENED",
      path,
      `Candidate also accepts ${formatTypes(new Set(added))}.`,
    );
  }
}

function compareEnum(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  const oldEnum = asArray(baseline.enum);
  const newEnum = asArray(candidate.enum);
  if (!oldEnum && !newEnum) return;

  if (!oldEnum && newEnum) {
    push(ctx, "breaking", "ENUM_ADDED", path, "Candidate now restricts values to an enum.");
    return;
  }
  if (oldEnum && !newEnum) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "ENUM_REMOVED",
      path,
      "Candidate no longer restricts values to the previous enum.",
    );
    return;
  }
  if (!oldEnum || !newEnum) return;

  const removed = oldEnum.filter((value) => !newEnum.some((item) => sameJson(item, value)));
  const added = newEnum.filter((value) => !oldEnum.some((item) => sameJson(item, value)));

  if (removed.length > 0) {
    push(
      ctx,
      "breaking",
      "ENUM_NARROWED",
      path,
      `Candidate rejects previously accepted values: ${removed.map(shortJson).join(", ")}.`,
    );
  }
  if (added.length > 0 && removed.length === 0) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "ENUM_WIDENED",
      path,
      `Candidate accepts additional values: ${added.map(shortJson).join(", ")}.`,
    );
  }
}

function compareConst(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  const hasOld = "const" in baseline;
  const hasNew = "const" in candidate;
  if (!hasOld && !hasNew) return;
  if (!hasOld && hasNew) {
    push(ctx, "breaking", "CONST_ADDED", path, `Candidate now requires const ${shortJson(candidate.const)}.`);
    return;
  }
  if (hasOld && !hasNew) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "CONST_REMOVED",
      path,
      "Candidate no longer requires the previous const value.",
    );
    return;
  }
  if (!sameJson(baseline.const, candidate.const)) {
    push(
      ctx,
      "breaking",
      "CONST_CHANGED",
      path,
      `Const changed from ${shortJson(baseline.const)} to ${shortJson(candidate.const)}.`,
    );
  }
}

function compareNumberBounds(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  compareMin(baseline, candidate, path, ctx, "minimum", "exclusiveMinimum");
  compareMax(baseline, candidate, path, ctx, "maximum", "exclusiveMaximum");
}

function compareMin(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
  minKey: string,
  exclusiveKey: string,
): void {
  const oldBound = numericBound(baseline, minKey, exclusiveKey, "min");
  const newBound = numericBound(candidate, minKey, exclusiveKey, "min");
  if (oldBound === undefined && newBound === undefined) return;
  if (oldBound === undefined && newBound !== undefined) {
    push(ctx, "breaking", "MINIMUM_ADDED", path, `Candidate adds a lower bound of ${newBound.label}.`);
    return;
  }
  if (oldBound !== undefined && newBound === undefined) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "MINIMUM_REMOVED",
      path,
      "Candidate removes the previous lower bound.",
    );
    return;
  }
  if (!oldBound || !newBound) return;
  if (newBound.value > oldBound.value || (newBound.value === oldBound.value && newBound.exclusive && !oldBound.exclusive)) {
    push(ctx, "breaking", "MINIMUM_RAISED", path, `Lower bound moved from ${oldBound.label} to ${newBound.label}.`);
  } else if (newBound.value < oldBound.value || (newBound.value === oldBound.value && !newBound.exclusive && oldBound.exclusive)) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "MINIMUM_LOWERED",
      path,
      `Lower bound moved from ${oldBound.label} to ${newBound.label}.`,
    );
  }
}

function compareMax(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
  maxKey: string,
  exclusiveKey: string,
): void {
  const oldBound = numericBound(baseline, maxKey, exclusiveKey, "max");
  const newBound = numericBound(candidate, maxKey, exclusiveKey, "max");
  if (oldBound === undefined && newBound === undefined) return;
  if (oldBound === undefined && newBound !== undefined) {
    push(ctx, "breaking", "MAXIMUM_ADDED", path, `Candidate adds an upper bound of ${newBound.label}.`);
    return;
  }
  if (oldBound !== undefined && newBound === undefined) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "MAXIMUM_REMOVED",
      path,
      "Candidate removes the previous upper bound.",
    );
    return;
  }
  if (!oldBound || !newBound) return;
  if (newBound.value < oldBound.value || (newBound.value === oldBound.value && newBound.exclusive && !oldBound.exclusive)) {
    push(ctx, "breaking", "MAXIMUM_LOWERED", path, `Upper bound moved from ${oldBound.label} to ${newBound.label}.`);
  } else if (newBound.value > oldBound.value || (newBound.value === oldBound.value && !newBound.exclusive && oldBound.exclusive)) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "MAXIMUM_RAISED",
      path,
      `Upper bound moved from ${oldBound.label} to ${newBound.label}.`,
    );
  }
}

function compareStringBounds(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  compareLen(baseline, candidate, path, ctx, "minLength", "min");
  compareLen(baseline, candidate, path, ctx, "maxLength", "max");
  compareLen(baseline, candidate, path, ctx, "minItems", "min");
  compareLen(baseline, candidate, path, ctx, "maxItems", "max");

  const oldPattern = typeof baseline.pattern === "string" ? baseline.pattern : undefined;
  const newPattern = typeof candidate.pattern === "string" ? candidate.pattern : undefined;
  if (oldPattern === undefined && newPattern !== undefined) {
    push(ctx, "breaking", "PATTERN_ADDED", path, `Candidate adds pattern ${newPattern}.`);
  } else if (oldPattern !== undefined && newPattern === undefined) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "PATTERN_REMOVED",
      path,
      "Candidate removes the previous pattern.",
    );
  } else if (oldPattern !== undefined && newPattern !== undefined && oldPattern !== newPattern) {
    push(
      ctx,
      "review",
      "PATTERN_CHANGED",
      path,
      "Pattern changed. Proving one regular language contains the other is out of scope, so this needs review.",
    );
  }
}

function compareLen(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
  key: string,
  kind: "min" | "max",
): void {
  const oldValue = typeof baseline[key] === "number" ? baseline[key] : undefined;
  const newValue = typeof candidate[key] === "number" ? candidate[key] : undefined;
  if (oldValue === undefined && newValue === undefined) return;
  const code = key.replace(/[A-Z]/g, (ch) => `_${ch}`).toUpperCase();
  if (oldValue === undefined && newValue !== undefined) {
    push(ctx, "breaking", `${code}_ADDED`, path, `Candidate adds ${key}: ${newValue}.`);
    return;
  }
  if (oldValue !== undefined && newValue === undefined) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      `${code}_REMOVED`,
      path,
      `Candidate removes ${key}.`,
    );
    return;
  }
  if (oldValue === undefined || newValue === undefined) return;
  const narrowed = kind === "min" ? newValue > oldValue : newValue < oldValue;
  const widened = kind === "min" ? newValue < oldValue : newValue > oldValue;
  if (narrowed) {
    push(ctx, "breaking", `${code}_NARROWED`, path, `${key} moved from ${oldValue} to ${newValue}.`);
  } else if (widened) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      `${code}_WIDENED`,
      path,
      `${key} moved from ${oldValue} to ${newValue}.`,
    );
  }
}

function compareArray(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  if (!("items" in baseline) && !("items" in candidate)) return;
  const oldItems = (baseline.items ?? true) as Schema;
  const newItems = (candidate.items ?? true) as Schema;
  walk(oldItems, newItems, `${path}/items`, ctx);
}

function compareObject(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  const oldProps = asRecord(baseline.properties);
  const newProps = asRecord(candidate.properties);
  const oldRequired = new Set(asStringArray(baseline.required));
  const newRequired = new Set(asStringArray(candidate.required));
  const names = new Set([...Object.keys(oldProps), ...Object.keys(newProps), ...oldRequired, ...newRequired]);

  for (const name of names) {
    const child = `${path}/properties/${escapePointer(name)}`;
    const inOld = name in oldProps || oldRequired.has(name);
    const inNew = name in newProps || newRequired.has(name);

    if (inOld && !inNew) {
      if (ctx.direction === "input") {
        const closed = candidate.additionalProperties === false;
        push(
          ctx,
          closed || oldRequired.has(name) ? "breaking" : "review",
          "PROPERTY_REMOVED",
          child,
          closed
            ? `Property "${name}" was removed and additionalProperties is false, so callers that still send it are rejected.`
            : `Property "${name}" was removed. Callers may still send it.`,
        );
      } else if (oldRequired.has(name)) {
        push(
          ctx,
          "breaking",
          "OUTPUT_REQUIRED_REMOVED",
          child,
          `Output no longer guarantees required field "${name}".`,
        );
      } else {
        push(ctx, "review", "OUTPUT_PROPERTY_REMOVED", child, `Optional output field "${name}" was removed.`);
      }
      continue;
    }

    if (!inOld && inNew) {
      if (ctx.direction === "input" && newRequired.has(name)) {
        push(
          ctx,
          "breaking",
          "REQUIRED_ADDED",
          child,
          `Property "${name}" is now required. Callers that omit it will fail.`,
          `Keep "${name}" optional, or ship a new tool name.`,
        );
      } else {
        push(
          ctx,
          "compatible",
          ctx.direction === "input" ? "OPTIONAL_PROPERTY_ADDED" : "OUTPUT_PROPERTY_ADDED",
          child,
          `Property "${name}" was added.`,
        );
      }
      if (inNew && newProps[name] !== undefined) {
        // new property schema is informational only
      }
      continue;
    }

    if (ctx.direction === "input" && !oldRequired.has(name) && newRequired.has(name)) {
      push(
        ctx,
        "breaking",
        "REQUIRED_ADDED",
        child,
        `Property "${name}" changed from optional to required.`,
        `Keep "${name}" optional, or ship a new tool name.`,
      );
    }
    if (ctx.direction === "input" && oldRequired.has(name) && !newRequired.has(name)) {
      push(ctx, "compatible", "REQUIRED_REMOVED", child, `Property "${name}" is now optional.`);
    }
    if (ctx.direction === "output" && oldRequired.has(name) && !newRequired.has(name)) {
      push(
        ctx,
        "breaking",
        "OUTPUT_REQUIRED_WEAKENED",
        `${path}/required`,
        `Output field "${name}" is no longer required.`,
      );
    }
    if (ctx.direction === "output" && !oldRequired.has(name) && newRequired.has(name)) {
      push(ctx, "compatible", "OUTPUT_REQUIRED_ADDED", `${path}/required`, `Output field "${name}" is now required.`);
    }

    if (oldProps[name] !== undefined || newProps[name] !== undefined) {
      walk((oldProps[name] ?? true) as Schema, (newProps[name] ?? true) as Schema, child, ctx);
    }
  }

  const oldAdditional = baseline.additionalProperties;
  const newAdditional = candidate.additionalProperties;
  if (oldAdditional !== false && newAdditional === false) {
    push(
      ctx,
      ctx.direction === "input" ? "breaking" : "review",
      "ADDITIONAL_PROPERTIES_CLOSED",
      `${path}/additionalProperties`,
      "Candidate now rejects undeclared properties.",
    );
  } else if (oldAdditional === false && newAdditional !== false) {
    push(
      ctx,
      "compatible",
      "ADDITIONAL_PROPERTIES_OPENED",
      `${path}/additionalProperties`,
      "Candidate now accepts undeclared properties.",
    );
  } else if (isSchema(oldAdditional) && isSchema(newAdditional) && oldAdditional !== true && newAdditional !== true) {
    walk(oldAdditional, newAdditional, `${path}/additionalProperties`, ctx);
  }
}

function compareComposition(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  for (const key of ["anyOf", "oneOf", "allOf", "not", "$ref", "if", "then", "else"]) {
    const oldHas = key in baseline;
    const newHas = key in candidate;
    if (!oldHas && !newHas) continue;
    if (!sameJson(baseline[key], candidate[key])) {
      push(
        ctx,
        "review",
        "COMPOSITION_CHANGED",
        `${path}/${key}`,
        `${key} changed. Compatibility for composition is not proven automatically.`,
      );
    }
  }
}

function compareUnknownKeywords(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  const known = new Set([
    ...ANNOTATIONS,
    "type",
    "enum",
    "const",
    "minimum",
    "maximum",
    "exclusiveMinimum",
    "exclusiveMaximum",
    "minLength",
    "maxLength",
    "pattern",
    "items",
    "minItems",
    "maxItems",
    "properties",
    "required",
    "additionalProperties",
    "anyOf",
    "oneOf",
    "allOf",
    "not",
    "$ref",
    "if",
    "then",
    "else",
  ]);

  const keys = new Set([...Object.keys(baseline), ...Object.keys(candidate)]);
  for (const key of keys) {
    if (known.has(key)) continue;
    if (!sameJson(baseline[key], candidate[key])) {
      push(
        ctx,
        "review",
        "UNKNOWN_KEYWORD_CHANGED",
        `${path}/${key}`,
        `Keyword "${key}" changed and is not part of the compatibility subset.`,
      );
    }
  }
}

function push(
  ctx: Ctx,
  severity: Severity,
  code: string,
  path: string,
  message: string,
  fix?: string,
): void {
  const finding: Finding = {
    severity,
    code,
    tool: ctx.tool,
    path,
    message,
  };
  if (fix) finding.fix = fix;
  ctx.findings.push(finding);
}

function typeSet(value: unknown): Set<string> | null {
  if (typeof value === "string") return new Set([value]);
  if (Array.isArray(value) && value.every((item) => typeof item === "string")) {
    return new Set(value);
  }
  return null;
}

function covers(types: Set<string>, type: string): boolean {
  if (types.has(type)) return true;
  return type === "integer" && types.has("number");
}

function formatTypes(types: Set<string>): string {
  return [...types].sort().join(" | ");
}

function asArray(value: unknown): unknown[] | null {
  return Array.isArray(value) ? value : null;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function isSchema(value: unknown): value is Schema {
  return typeof value === "boolean" || (!!value && typeof value === "object" && !Array.isArray(value));
}

function sameJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function shortJson(value: unknown): string {
  const text = JSON.stringify(value);
  return text.length > 80 ? `${text.slice(0, 77)}...` : text;
}

function escapePointer(value: string): string {
  return value.replaceAll("~", "~0").replaceAll("/", "~1");
}

function numericBound(
  schema: Record<string, unknown>,
  inclusiveKey: string,
  exclusiveKey: string,
  kind: "min" | "max",
): { value: number; exclusive: boolean; label: string } | undefined {
  const exclusive = schema[exclusiveKey];
  if (typeof exclusive === "number") {
    return {
      value: exclusive,
      exclusive: true,
      label: `${kind === "min" ? ">" : "<"} ${exclusive}`,
    };
  }
  const inclusive = schema[inclusiveKey];
  if (typeof inclusive === "number") {
    return {
      value: inclusive,
      exclusive: false,
      label: `${kind === "min" ? ">=" : "<="} ${inclusive}`,
    };
  }
  return undefined;
}
