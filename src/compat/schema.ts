import { sortKeys } from "../canonical.js";
import type { Finding, Schema, Severity } from "../types.js";

type Direction = "input" | "output";

interface Ctx {
  direction: Direction;
  tool: string;
  findings: Finding[];
}

interface RefIssue {
  path: string;
  message: string;
}

interface PreparedSchema {
  schema: Schema;
  issues: RefIssue[];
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

const KNOWN_STRING_FORMATS = new Set([
  "date-time",
  "date",
  "time",
  "duration",
  "email",
  "idn-email",
  "hostname",
  "idn-hostname",
  "ipv4",
  "ipv6",
  "uri",
  "uri-reference",
  "iri",
  "iri-reference",
  "uuid",
  "uri-template",
  "json-pointer",
  "relative-json-pointer",
  "regex",
]);

const LOCAL_DEF_REF = /^#\/(\$defs|definitions)\/([^/]+)$/;

export function compareSchema(
  baseline: Schema | undefined,
  candidate: Schema | undefined,
  direction: Direction,
  tool: string,
  path: string,
  findings: Finding[],
): void {
  const ctx: Ctx = { direction, tool, findings };
  const oldRoot = normalize(baseline);
  const newRoot = normalize(candidate);
  const oldPrepared = prepareSchema(oldRoot, path);
  const newPrepared = prepareSchema(newRoot, path);

  reportUnprovenRefs(oldRoot, newRoot, oldPrepared, newPrepared, path, ctx);
  walk(oldPrepared.schema, newPrepared.schema, path, ctx);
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
  compareFormat(oldSchema, newSchema, path, ctx);
  compareArray(oldSchema, newSchema, path, ctx);
  compareObject(oldSchema, newSchema, path, ctx);
  compareComposition(oldSchema, newSchema, path, ctx);
  compareMcpHeader(oldSchema, newSchema, path, ctx);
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

function compareFormat(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  const oldFormat = typeof baseline.format === "string" ? baseline.format : undefined;
  const newFormat = typeof candidate.format === "string" ? candidate.format : undefined;
  if (oldFormat === undefined && newFormat === undefined) return;
  if (oldFormat === newFormat) return;

  if (ctx.direction === "output") {
    push(
      ctx,
      "review",
      oldFormat === undefined ? "FORMAT_ADDED" : newFormat === undefined ? "FORMAT_REMOVED" : "FORMAT_CHANGED",
      path,
      "Output format changed. Readers may validate the previous format guarantee, so this needs review.",
    );
    return;
  }

  if (oldFormat === undefined && newFormat !== undefined) {
    if (KNOWN_STRING_FORMATS.has(newFormat)) {
      push(
        ctx,
        "breaking",
        "FORMAT_ADDED",
        path,
        `Candidate adds format "${newFormat}", which is stricter than an unconstrained value.`,
      );
    } else {
      push(
        ctx,
        "review",
        "FORMAT_ADDED",
        path,
        `Candidate adds format "${newFormat}". The checker cannot name this format as a known stricter constraint.`,
      );
    }
    return;
  }

  if (oldFormat !== undefined && newFormat === undefined) {
    push(ctx, "compatible", "FORMAT_REMOVED", path, `Candidate removes format "${oldFormat}".`);
    return;
  }

  push(
    ctx,
    "review",
    "FORMAT_CHANGED",
    path,
    `Format changed from "${oldFormat}" to "${newFormat}". The checker cannot prove the new format still accepts every previous value.`,
  );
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
  comparePrefixItems(baseline, candidate, path, ctx);

  const oldPrefix = asArray(baseline.prefixItems);
  const newPrefix = asArray(candidate.prefixItems);
  if (!("items" in baseline) && !("items" in candidate) && !oldPrefix && !newPrefix) return;

  const oldItems = (("items" in baseline ? baseline.items : true) ?? true) as Schema;
  const newItems = (("items" in candidate ? candidate.items : true) ?? true) as Schema;
  walk(oldItems, newItems, `${path}/items`, ctx);
}

function comparePrefixItems(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  const oldPrefix = asArray(baseline.prefixItems);
  const newPrefix = asArray(candidate.prefixItems);
  if (!oldPrefix && !newPrefix) return;

  const oldItems = (("items" in baseline ? baseline.items : true) ?? true) as Schema;
  const newItems = (("items" in candidate ? candidate.items : true) ?? true) as Schema;
  const oldCount = oldPrefix?.length ?? 0;
  const newCount = newPrefix?.length ?? 0;
  const shared = Math.min(oldCount, newCount);

  for (let index = 0; index < shared; index += 1) {
    const oldSlot = (oldPrefix?.[index] ?? true) as Schema;
    const newSlot = (newPrefix?.[index] ?? true) as Schema;
    if (!isSchema(oldSlot) || !isSchema(newSlot)) {
      push(
        ctx,
        "review",
        "COMPOSITION_CHANGED",
        `${path}/prefixItems/${index}`,
        "prefixItems entries are not comparable schemas.",
      );
      continue;
    }
    walk(oldSlot, newSlot, `${path}/prefixItems/${index}`, ctx);
  }

  for (let index = shared; index < newCount; index += 1) {
    const newSlot = (newPrefix?.[index] ?? true) as Schema;
    if (!isSchema(newSlot)) {
      push(
        ctx,
        "review",
        "COMPOSITION_CHANGED",
        `${path}/prefixItems/${index}`,
        "prefixItems entries are not comparable schemas.",
      );
      continue;
    }
    walk(oldItems, newSlot, `${path}/prefixItems/${index}`, ctx);
  }

  for (let index = shared; index < oldCount; index += 1) {
    const oldSlot = (oldPrefix?.[index] ?? true) as Schema;
    if (!isSchema(oldSlot)) {
      push(
        ctx,
        "review",
        "COMPOSITION_CHANGED",
        `${path}/prefixItems/${index}`,
        "prefixItems entries are not comparable schemas.",
      );
      continue;
    }
    walk(oldSlot, newItems, `${path}/prefixItems/${index}`, ctx);
  }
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

  compareUnevaluatedProperties(baseline, candidate, path, ctx);
  comparePropertyNames(baseline, candidate, path, ctx);
  compareDependentRequired(baseline, candidate, path, ctx);
}

function compareUnevaluatedProperties(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  const oldValue = baseline.unevaluatedProperties;
  const newValue = candidate.unevaluatedProperties;
  if (oldValue === undefined && newValue === undefined) return;
  if (oldValue !== false && newValue === false) {
    push(
      ctx,
      ctx.direction === "input" ? "breaking" : "review",
      "UNEVALUATED_PROPERTIES_CLOSED",
      `${path}/unevaluatedProperties`,
      "Candidate now rejects unevaluated properties.",
    );
    return;
  }
  if (oldValue === false && newValue !== false) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "UNEVALUATED_PROPERTIES_OPENED",
      `${path}/unevaluatedProperties`,
      "Candidate now accepts unevaluated properties.",
    );
    return;
  }
  if (isSchema(oldValue) && isSchema(newValue) && oldValue !== true && newValue !== true) {
    walk(oldValue, newValue, `${path}/unevaluatedProperties`, ctx);
  }
}

function comparePropertyNames(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  if (!("propertyNames" in baseline) && !("propertyNames" in candidate)) return;
  const oldNames = (("propertyNames" in baseline ? baseline.propertyNames : true) ?? true) as Schema;
  const newNames = (("propertyNames" in candidate ? candidate.propertyNames : true) ?? true) as Schema;
  walk(oldNames, newNames, `${path}/propertyNames`, ctx);
}

function compareDependentRequired(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  const oldDeps = asStringListMap(baseline.dependentRequired);
  const newDeps = asStringListMap(candidate.dependentRequired);
  if (!oldDeps && !newDeps) return;

  const keys = new Set([...Object.keys(oldDeps ?? {}), ...Object.keys(newDeps ?? {})]);
  for (const key of keys) {
    const oldRequired = new Set(oldDeps?.[key] ?? []);
    const newRequired = new Set(newDeps?.[key] ?? []);
    for (const name of newRequired) {
      if (oldRequired.has(name)) continue;
      if (ctx.direction === "input") {
        push(
          ctx,
          "breaking",
          "DEPENDENT_REQUIRED_ADDED",
          `${path}/dependentRequired/${escapePointer(key)}`,
          `Property "${key}" now also requires "${name}". Callers that omit it will fail.`,
          `Keep "${name}" optional when "${key}" is present, or ship a new tool name.`,
        );
      } else {
        push(
          ctx,
          "compatible",
          "OUTPUT_DEPENDENT_REQUIRED_ADDED",
          `${path}/dependentRequired/${escapePointer(key)}`,
          `Output field "${key}" now also guarantees "${name}".`,
        );
      }
    }
    for (const name of oldRequired) {
      if (newRequired.has(name)) continue;
      if (ctx.direction === "input") {
        push(
          ctx,
          "compatible",
          "DEPENDENT_REQUIRED_REMOVED",
          `${path}/dependentRequired/${escapePointer(key)}`,
          `Property "${key}" no longer requires "${name}".`,
        );
      } else {
        push(
          ctx,
          "breaking",
          "OUTPUT_DEPENDENT_REQUIRED_REMOVED",
          `${path}/dependentRequired/${escapePointer(key)}`,
          `Output field "${key}" no longer guarantees "${name}".`,
        );
      }
    }
  }
}

function compareComposition(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  compareBranchList(baseline, candidate, path, ctx, "anyOf");
  compareBranchList(baseline, candidate, path, ctx, "allOf");
  compareBranchList(baseline, candidate, path, ctx, "oneOf");
  compareNot(baseline, candidate, path, ctx);
  compareConditional(baseline, candidate, path, ctx);
}

function compareNot(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  const oldHas = "not" in baseline;
  const newHas = "not" in candidate;
  if (!oldHas && !newHas) return;
  if (oldHas && newHas) {
    if (!isSchema(baseline.not) || !isSchema(candidate.not)) {
      if (!sameJson(baseline.not, candidate.not)) {
        push(
          ctx,
          "review",
          "COMPOSITION_CHANGED",
          `${path}/not`,
          "not changed and cannot be compared as schemas.",
        );
      }
      return;
    }
    // `not` inverts the accepted set, so the inner schemas are compared in reverse.
    walk(candidate.not as Schema, baseline.not as Schema, `${path}/not`, ctx);
    return;
  }
  if (!oldHas && newHas) {
    push(
      ctx,
      "breaking",
      "NOT_ADDED",
      `${path}/not`,
      "Candidate adds a not constraint that can reject previously accepted values.",
    );
    return;
  }
  push(
    ctx,
    ctx.direction === "input" ? "compatible" : "review",
    "NOT_REMOVED",
    `${path}/not`,
    "Candidate removes the previous not constraint.",
  );
}

function compareConditional(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  const keys = ["if", "then", "else"] as const;
  const changed = keys.some((key) => !sameJson(baseline[key], candidate[key]));
  if (!changed) return;

  if (sameJson(baseline.if, candidate.if) && "if" in baseline && "if" in candidate) {
    for (const key of ["then", "else"] as const) {
      if (!(key in baseline) && !(key in candidate)) continue;
      if (isSchema(baseline[key] ?? true) && isSchema(candidate[key] ?? true)) {
        walk((baseline[key] ?? true) as Schema, (candidate[key] ?? true) as Schema, `${path}/${key}`, ctx);
        continue;
      }
      if (!sameJson(baseline[key], candidate[key])) {
        push(
          ctx,
          "review",
          "COMPOSITION_CHANGED",
          `${path}/${key}`,
          `${key} changed and cannot be compared as schemas.`,
        );
      }
    }
    return;
  }

  push(
    ctx,
    "review",
    "COMPOSITION_CHANGED",
    `${path}/if`,
    "if / then / else changed and the condition itself is not identical, so compatibility is not proven automatically.",
  );
}

function compareBranchList(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
  key: "anyOf" | "allOf" | "oneOf",
): void {
  const oldHas = key in baseline;
  const newHas = key in candidate;
  if (!oldHas && !newHas) return;
  if (sameJson(baseline[key], candidate[key])) return;

  const oldBranches = asArray(baseline[key]);
  const newBranches = asArray(candidate[key]);
  if (!oldHas || !newHas || !oldBranches || !newBranches) {
    push(
      ctx,
      "review",
      "COMPOSITION_CHANGED",
      `${path}/${key}`,
      `${key} changed and cannot be paired because one side is missing a comparable ${key} list.`,
    );
    return;
  }
  if (oldBranches.length !== newBranches.length) {
    push(
      ctx,
      "review",
      "COMPOSITION_CHANGED",
      `${path}/${key}`,
      `${key} branch counts differ (${oldBranches.length} vs ${newBranches.length}). Pairwise comparison requires the same number of branches.`,
    );
    return;
  }

  const oldSorted = sortBranches(oldBranches);
  const newSorted = sortBranches(newBranches);
  for (let index = 0; index < oldSorted.length; index += 1) {
    const oldBranch = oldSorted[index];
    const newBranch = newSorted[index];
    if (!isSchema(oldBranch) || !isSchema(newBranch)) {
      push(
        ctx,
        "review",
        "COMPOSITION_CHANGED",
        `${path}/${key}/${index}`,
        `${key} branches are not comparable schemas after a stable sort.`,
      );
      return;
    }
    walk(oldBranch, newBranch, `${path}/${key}/${index}`, ctx);
  }
}

function compareMcpHeader(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  if (sameJson(baseline["x-mcp-header"], candidate["x-mcp-header"])) return;
  push(
    ctx,
    "review",
    "MCP_HEADER_CHANGED",
    `${path}/x-mcp-header`,
    "The Streamable HTTP header mapping for this parameter changed. Tool arguments stay the same; intermediaries that keyed off the header may not.",
  );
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
    "format",
    "minimum",
    "maximum",
    "exclusiveMinimum",
    "exclusiveMaximum",
    "minLength",
    "maxLength",
    "pattern",
    "items",
    "prefixItems",
    "minItems",
    "maxItems",
    "properties",
    "required",
    "additionalProperties",
    "unevaluatedProperties",
    "propertyNames",
    "dependentRequired",
    "anyOf",
    "oneOf",
    "allOf",
    "not",
    "$ref",
    "$defs",
    "definitions",
    "if",
    "then",
    "else",
    "x-mcp-header",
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

function prepareSchema(schema: Schema, path: string): PreparedSchema {
  const issues: RefIssue[] = [];
  return { schema: inlineSchema(schema, schema, [], path, issues), issues };
}

function reportUnprovenRefs(
  oldRoot: Schema,
  newRoot: Schema,
  oldPrepared: PreparedSchema,
  newPrepared: PreparedSchema,
  path: string,
  ctx: Ctx,
): void {
  if (sameJson(oldRoot, newRoot)) return;
  const seen = new Set<string>();
  for (const issue of [...oldPrepared.issues, ...newPrepared.issues]) {
    const key = `${issue.path}\0${issue.message}`;
    if (seen.has(key)) continue;
    seen.add(key);
    push(ctx, "review", "COMPOSITION_CHANGED", issue.path, issue.message);
  }
  if (
    (oldPrepared.issues.length > 0 || newPrepared.issues.length > 0) &&
    defsChanged(oldRoot, newRoot)
  ) {
    push(
      ctx,
      "review",
      "COMPOSITION_CHANGED",
      `${path}/$defs`,
      "A $ref could not be inlined, and $defs or definitions changed. Compatibility for that composition is not proven.",
    );
  }
}

function defsChanged(baseline: Schema, candidate: Schema): boolean {
  if (!isObjectSchema(baseline) || !isObjectSchema(candidate)) {
    return !sameJson(baseline, candidate);
  }
  return !sameJson(baseline.$defs, candidate.$defs) || !sameJson(baseline.definitions, candidate.definitions);
}

function inlineSchema(
  schema: Schema,
  root: Schema,
  stack: string[],
  path: string,
  issues: RefIssue[],
): Schema {
  if (typeof schema === "boolean") return schema;
  if (!isObjectSchema(schema)) return schema;

  let current: Record<string, unknown> = { ...schema };
  if ("$ref" in current) {
    const ref = current.$ref;
    if (typeof ref !== "string") {
      issues.push({
        path: `${path}/$ref`,
        message: "$ref is not a string. Compatibility for composition is not proven automatically.",
      });
    } else {
      const resolved = resolveLocalRef(ref, root, stack);
      if (!resolved.ok) {
        issues.push({ path: `${path}/$ref`, message: resolved.message });
      } else {
        const siblings = { ...current };
        delete siblings.$ref;
        const inlinedTarget = inlineSchema(resolved.schema, root, [...stack, ref], path, issues);
        const merged = mergeResolved(inlinedTarget, siblings);
        if (typeof merged === "boolean") return merged;
        current = merged;
      }
    }
  }

  return inlineChildren(current, root, stack, path, issues);
}

function mergeResolved(target: Schema, siblings: Record<string, unknown>): Schema {
  const siblingKeys = Object.keys(siblings);
  if (siblingKeys.length === 0) return target;

  const assertionKeys = siblingKeys.filter((key) => !ANNOTATIONS.has(key));
  if (assertionKeys.length === 0) {
    if (target === true) return { ...siblings };
    if (target === false) return false;
    return { ...target, ...siblings };
  }

  if (target === true) return { ...siblings };
  if (target === false) return false;
  return { allOf: [target, siblings] };
}

function inlineChildren(
  schema: Record<string, unknown>,
  root: Schema,
  stack: string[],
  path: string,
  issues: RefIssue[],
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...schema };

  if (isObjectSchema(next.properties) || isRecord(next.properties)) {
    const properties = asRecord(next.properties);
    const inlinedProps: Record<string, unknown> = {};
    for (const [name, value] of Object.entries(properties)) {
      inlinedProps[name] = isSchema(value)
        ? inlineSchema(value, root, stack, `${path}/properties/${escapePointer(name)}`, issues)
        : value;
    }
    next.properties = inlinedProps;
  }

  for (const key of ["$defs", "definitions"] as const) {
    if (!isRecord(next[key])) continue;
    const defs = asRecord(next[key]);
    const inlinedDefs: Record<string, unknown> = {};
    for (const [name, value] of Object.entries(defs)) {
      inlinedDefs[name] = isSchema(value)
        ? inlineSchema(value, root, stack, `${path}/${key}/${escapePointer(name)}`, issues)
        : value;
    }
    next[key] = inlinedDefs;
  }

  if ("items" in next) {
    next.items = inlineMaybeSchema(next.items, root, stack, `${path}/items`, issues);
  }
  if ("prefixItems" in next) {
    next.prefixItems = inlineMaybeSchema(next.prefixItems, root, stack, `${path}/prefixItems`, issues);
  }
  if ("propertyNames" in next) {
    next.propertyNames = inlineMaybeSchema(next.propertyNames, root, stack, `${path}/propertyNames`, issues);
  }
  if ("unevaluatedProperties" in next && next.unevaluatedProperties !== false) {
    next.unevaluatedProperties = inlineMaybeSchema(
      next.unevaluatedProperties,
      root,
      stack,
      `${path}/unevaluatedProperties`,
      issues,
    );
  }
  if ("additionalProperties" in next && next.additionalProperties !== false) {
    next.additionalProperties = inlineMaybeSchema(
      next.additionalProperties,
      root,
      stack,
      `${path}/additionalProperties`,
      issues,
    );
  }
  for (const key of ["not", "if", "then", "else"] as const) {
    if (key in next) {
      next[key] = inlineMaybeSchema(next[key], root, stack, `${path}/${key}`, issues);
    }
  }
  for (const key of ["anyOf", "oneOf", "allOf"] as const) {
    const branches = asArray(next[key]);
    if (!branches) continue;
    next[key] = branches.map((branch, index) =>
      inlineMaybeSchema(branch, root, stack, `${path}/${key}/${index}`, issues),
    );
  }

  return next;
}

function inlineMaybeSchema(
  value: unknown,
  root: Schema,
  stack: string[],
  path: string,
  issues: RefIssue[],
): unknown {
  if (Array.isArray(value)) {
    return value.map((item, index) => inlineMaybeSchema(item, root, stack, `${path}/${index}`, issues));
  }
  if (isSchema(value)) return inlineSchema(value, root, stack, path, issues);
  return value;
}

function resolveLocalRef(
  ref: string,
  root: Schema,
  stack: string[],
): { ok: true; schema: Schema } | { ok: false; message: string } {
  if (!ref.startsWith("#")) {
    return {
      ok: false,
      message: `$ref ${ref} is remote. Compatibility for composition is not proven automatically.`,
    };
  }
  const match = LOCAL_DEF_REF.exec(ref);
  if (!match) {
    return {
      ok: false,
      message: `$ref ${ref} is not a same-document #/$defs/Name or #/definitions/Name pointer, so it cannot be inlined.`,
    };
  }
  if (stack.includes(ref)) {
    return {
      ok: false,
      message: `$ref ${ref} is recursive. Compatibility for composition is not proven automatically.`,
    };
  }

  const containerName = match[1];
  const rawName = match[2];
  if (containerName === undefined || rawName === undefined) {
    return {
      ok: false,
      message: `$ref ${ref} could not be resolved in this document.`,
    };
  }
  const name = decodePointer(rawName);
  if (!isObjectSchema(root)) {
    return {
      ok: false,
      message: `$ref ${ref} could not be resolved in this document.`,
    };
  }
  const container = root[containerName];
  if (!isRecord(container) || !(name in container) || !isSchema(container[name])) {
    return {
      ok: false,
      message: `$ref ${ref} could not be resolved in this document.`,
    };
  }
  const target = container[name];
  if (!isSchema(target)) {
    return {
      ok: false,
      message: `$ref ${ref} could not be resolved in this document.`,
    };
  }
  if (containsRef(target, ref) || refCycleFrom(target, root, [ref])) {
    return {
      ok: false,
      message: `$ref ${ref} is recursive. Compatibility for composition is not proven automatically.`,
    };
  }
  return { ok: true, schema: target };
}

function refCycleFrom(schema: Schema, root: Schema, stack: string[]): boolean {
  if (!isObjectSchema(schema) && typeof schema !== "boolean") return false;
  const refs = collectRefs(schema);
  for (const ref of refs) {
    if (stack.includes(ref)) return true;
    const match = LOCAL_DEF_REF.exec(ref);
    if (!match || !isObjectSchema(root)) continue;
    const containerName = match[1];
    const rawName = match[2];
    if (containerName === undefined || rawName === undefined) continue;
    const container = root[containerName];
    if (!isRecord(container)) continue;
    const target = container[decodePointer(rawName)];
    if (!isSchema(target)) continue;
    if (refCycleFrom(target, root, [...stack, ref])) return true;
  }
  return false;
}

function containsRef(schema: Schema, ref: string): boolean {
  return collectRefs(schema).includes(ref);
}

function collectRefs(schema: Schema): string[] {
  const refs: string[] = [];
  visitSchema(schema, (node) => {
    if (typeof node.$ref === "string") refs.push(node.$ref);
  });
  return refs;
}

function visitSchema(schema: Schema, visit: (node: Record<string, unknown>) => void): void {
  if (!isObjectSchema(schema)) return;
  visit(schema);
  const properties = asRecord(schema.properties);
  for (const value of Object.values(properties)) {
    if (isSchema(value)) visitSchema(value, visit);
  }
  for (const key of ["$defs", "definitions"] as const) {
    const defs = asRecord(schema[key]);
    for (const value of Object.values(defs)) {
      if (isSchema(value)) visitSchema(value, visit);
    }
  }
  if (isSchema(schema.items)) visitSchema(schema.items, visit);
  if (Array.isArray(schema.items)) {
    for (const item of schema.items) {
      if (isSchema(item)) visitSchema(item, visit);
    }
  }
  if (Array.isArray(schema.prefixItems)) {
    for (const item of schema.prefixItems) {
      if (isSchema(item)) visitSchema(item, visit);
    }
  }
  if (isSchema(schema.propertyNames)) visitSchema(schema.propertyNames, visit);
  if (isSchema(schema.additionalProperties)) visitSchema(schema.additionalProperties, visit);
  if (isSchema(schema.unevaluatedProperties)) visitSchema(schema.unevaluatedProperties, visit);
  for (const key of ["not", "if", "then", "else"] as const) {
    if (isSchema(schema[key])) visitSchema(schema[key], visit);
  }
  for (const key of ["anyOf", "oneOf", "allOf"] as const) {
    const branches = asArray(schema[key]);
    if (!branches) continue;
    for (const branch of branches) {
      if (isSchema(branch)) visitSchema(branch, visit);
    }
  }
}

function sortBranches(branches: unknown[]): unknown[] {
  return [...branches].sort((left, right) => canonicalKey(left).localeCompare(canonicalKey(right)));
}

function canonicalKey(value: unknown): string {
  return JSON.stringify(sortKeys(value));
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

function asStringListMap(value: unknown): Record<string, string[]> | undefined {
  if (!isRecord(value)) return undefined;
  const mapped: Record<string, string[]> = {};
  for (const [key, entry] of Object.entries(value)) {
    mapped[key] = asStringArray(entry);
  }
  return mapped;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isObjectSchema(value: unknown): value is Record<string, unknown> {
  return isRecord(value);
}

function isSchema(value: unknown): value is Schema {
  return typeof value === "boolean" || isRecord(value);
}

function sameJson(a: unknown, b: unknown): boolean {
  return canonicalKey(a) === canonicalKey(b);
}

function shortJson(value: unknown): string {
  const text = JSON.stringify(value);
  return text.length > 80 ? `${text.slice(0, 77)}...` : text;
}

function escapePointer(value: string): string {
  return value.replaceAll("~", "~0").replaceAll("/", "~1");
}

function decodePointer(value: string): string {
  return value.replaceAll("~1", "/").replaceAll("~0", "~");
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
