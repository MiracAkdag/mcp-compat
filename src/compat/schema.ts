import { sortKeys } from "../canonical.js";
import { certifyWitness, createValidator, isValidAgainst, validatorsAvailable } from "./certify.js";
import { nodesAlong, placeAt } from "./locate.js";
import { searchVocabulary, searchWitness } from "./search.js";
import {
  detectDialect,
  effectiveMaximum,
  effectiveMinimum,
  schemaAcceptsArrays,
  schemaAcceptsObjects,
  tupleView,
} from "./dialect.js";
import { LEDGERED_SCHEMA_KEYWORDS } from "./ledger.js";
import {
  checkBoundedPatternContainment,
  checkPatternContainment,
  findCommonPatternMatch,
  type RegexContainment,
} from "./regex.js";
import {
  extraPropertyWitness,
  findOutputViolatedWitness,
  generateCandidatesFromSchema,
  generateCounterexample,
  generateMinimalValid,
  liftWitness,
  synthesizePatternKey,
} from "./witness.js";
import type { Finding, Schema, SchemaDialect, Severity } from "../types.js";
import type { OutputCertifyMode } from "./certify.js";

type Direction = "input" | "output";

interface Ctx {
  direction: Direction;
  tool: string;
  findings: Finding[];
  dialect: SchemaDialect;
  baselineDialect: SchemaDialect;
  candidateDialect: SchemaDialect;
  rawBaseline: Schema;
  rawCandidate: Schema;
  baselineRoot: Schema;
  candidateRoot: Schema;
  rootPath: string;
  depth: number;
  searched?: { witness: unknown };
}

interface RefIssue {
  path: string;
  message: string;
}

interface PreparedSchema {
  schema: Schema;
  issues: RefIssue[];
}

const MAX_DEPTH = 64;

const ANNOTATIONS = new Set([
  "title",
  "description",
  "examples",
  "default",
  "$comment",
  "$schema",
  "$id",
  "$anchor",
  "$dynamicAnchor",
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

export function compareSchema(
  baseline: Schema | undefined,
  candidate: Schema | undefined,
  direction: Direction,
  tool: string,
  path: string,
  findings: Finding[],
): void {
  const start = findings.length;
  const rawBaseline = normalize(baseline);
  const rawCandidate = normalize(candidate);
  const baselineDialect = detectDialect(rawBaseline);
  const candidateDialect = detectDialect(rawCandidate);
  const dialect = pickDialect(rawBaseline, rawCandidate);
  const ctx: Ctx = {
    direction,
    tool,
    findings,
    dialect,
    baselineDialect,
    candidateDialect,
    rawBaseline,
    rawCandidate,
    baselineRoot: rawBaseline,
    candidateRoot: rawCandidate,
    rootPath: path,
    depth: 0,
  };

  if (!isUsableSchema(ctx.baselineRoot) || !isUsableSchema(ctx.candidateRoot)) {
    push(ctx, "review", "INVALID_SCHEMA", path, "A schema is not a boolean or object, so compatibility is not proven.");
    annotateFindings(findings, start, ctx);
    return;
  }

  const oldPrepared = prepareSchema(ctx.baselineRoot, path);
  const newPrepared = prepareSchema(ctx.candidateRoot, path);
  ctx.baselineRoot = flattenSchema(oldPrepared.schema);
  ctx.candidateRoot = flattenSchema(newPrepared.schema);

  reportUnprovenRefs(normalize(baseline), normalize(candidate), oldPrepared, newPrepared, path, ctx);
  walk(ctx.baselineRoot, ctx.candidateRoot, path, ctx);
  annotateFindings(findings, start, ctx);
  // Runs after annotation so a finding downgraded there cannot hide a break found here.
  const proven = findings.length;
  proveContainment(ctx);
  annotateFindings(findings, proven, ctx);
}

function normalize(schema: Schema | undefined): Schema {
  if (schema === undefined) return {};
  return schema;
}

function pickDialect(baseline: Schema | undefined, candidate: Schema | undefined): SchemaDialect {
  const left = detectDialect(baseline);
  const right = detectDialect(candidate);
  if (left === right) return left;
  if (left === "unknown") return right;
  if (right === "unknown") return left;
  return left;
}

function walk(baseline: Schema, candidate: Schema, path: string, ctx: Ctx): void {
  if (ctx.depth > MAX_DEPTH) {
    push(ctx, "review", "SCHEMA_DEPTH_LIMIT", path, "Schema nesting exceeded the depth limit, so compatibility is not proven.");
    return;
  }
  ctx.depth += 1;
  try {
    walkInner(baseline, candidate, path, ctx);
  } finally {
    ctx.depth -= 1;
  }
}

function walkInner(baseline: Schema, candidate: Schema, path: string, ctx: Ctx): void {
  if (!isUsableSchema(baseline) || !isUsableSchema(candidate)) {
    push(ctx, "review", "INVALID_SCHEMA", path, "A nested schema is not a boolean or object, so compatibility is not proven.");
    return;
  }
  if (baseline === true && candidate === true) return;
  if (baseline === false && candidate === false) return;

  if (candidate === false && baseline !== false) {
    const effect = ctx.direction === "input" ? "breaking" : outputNothingEffect(ctx, path);
    push(ctx, effect, "SCHEMA_NOW_REJECTS_ALL", path, "The candidate schema rejects every value.");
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
        narrowingSeverity(ctx),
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

  const oldSchema = flattenSchema(baseline) as Record<string, unknown>;
  const newSchema = flattenSchema(candidate) as Record<string, unknown>;
  if (sameJson(normalizeConstEnum(oldSchema), normalizeConstEnum(newSchema))) return;

  compareType(oldSchema, newSchema, path, ctx);
  compareEnumAndConst(oldSchema, newSchema, path, ctx);
  compareNumberBounds(oldSchema, newSchema, path, ctx);
  compareMultipleOf(oldSchema, newSchema, path, ctx);
  compareStringBounds(oldSchema, newSchema, path, ctx);
  compareFormat(oldSchema, newSchema, path, ctx);
  compareArray(oldSchema, newSchema, path, ctx);
  compareObject(oldSchema, newSchema, path, ctx);
  compareComposition(oldSchema, newSchema, path, ctx);
  compareConditionals(oldSchema, newSchema, path, ctx);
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
    if (valuesAlreadyMatchTypes(baseline, newTypes)) return;
    push(ctx, narrowingSeverity(ctx), "TYPE_ADDED", path, `Candidate now requires type ${formatTypes(newTypes)}.`);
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
  const added = [...newTypes].filter((type) => !covers(oldTypes, type));

  if (ctx.direction === "output") {
    if (added.length > 0 && missing.length > 0) {
      push(
        ctx,
        "breaking",
        "TYPE_NARROWED",
        path,
        `Candidate output type ${formatTypes(newTypes)} is not consumable as ${formatTypes(oldTypes)}.`,
      );
      return;
    }
    if (added.length > 0) {
      push(ctx, "review", "TYPE_WIDENED", path, `Candidate also produces ${formatTypes(new Set(added))}.`);
      return;
    }
    if (missing.length > 0) {
      push(
        ctx,
        "compatible",
        "TYPE_NARROWED",
        path,
        `Candidate output type is a stronger guarantee: ${formatTypes(newTypes)}.`,
      );
    }
    return;
  }

  if (missing.length > 0) {
    push(ctx, "breaking", "TYPE_NARROWED", path, `Candidate no longer accepts ${formatTypes(new Set(missing))}.`);
  }
  if (added.length > 0 && missing.length === 0) {
    push(ctx, "compatible", "TYPE_WIDENED", path, `Candidate also accepts ${formatTypes(new Set(added))}.`);
  }
}

function compareEnumAndConst(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  const oldValues = valueSet(baseline);
  const newValues = valueSet(candidate);
  if (!oldValues && !newValues) return;

  if (!oldValues && newValues) {
    const code = "const" in candidate && !("enum" in candidate) ? "CONST_ADDED" : "ENUM_ADDED";
    push(ctx, narrowingSeverity(ctx), code, path, "Candidate now restricts values to a finite set.");
    return;
  }
  if (oldValues && !newValues) {
    const code = "const" in baseline && !("enum" in baseline) ? "CONST_REMOVED" : "ENUM_REMOVED";
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      code,
      path,
      "Candidate no longer restricts values to the previous finite set.",
    );
    return;
  }
  if (!oldValues || !newValues) return;

  const removed = oldValues.filter((value) => !newValues.some((item) => sameJson(item, value)));
  const added = newValues.filter((value) => !oldValues.some((item) => sameJson(item, value)));

  if (removed.length > 0 && added.length > 0) {
    push(
      ctx,
      "breaking",
      "const" in baseline || "const" in candidate ? "CONST_CHANGED" : "ENUM_NARROWED",
      path,
      `Finite value set changed; rejected previously accepted values: ${removed.map(shortJson).join(", ")}.`,
    );
    return;
  }
  if (removed.length > 0) {
    push(
      ctx,
      narrowingSeverity(ctx),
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

function compareNumberBounds(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  compareBoundSide(baseline, candidate, path, ctx, "min");
  compareBoundSide(baseline, candidate, path, ctx, "max");
}

function compareBoundSide(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
  kind: "min" | "max",
): void {
  const oldBound = integerAwareBound(baseline, ctx.baselineDialect, kind);
  const newBound = integerAwareBound(candidate, ctx.candidateDialect, kind);
  if (oldBound === undefined && newBound === undefined) return;
  if (oldBound === undefined && newBound !== undefined) {
    push(
      ctx,
      narrowingSeverity(ctx),
      kind === "min" ? "MINIMUM_ADDED" : "MAXIMUM_ADDED",
      path,
      `Candidate adds a ${kind === "min" ? "lower" : "upper"} bound of ${newBound.label}.`,
    );
    return;
  }
  if (oldBound !== undefined && newBound === undefined) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      kind === "min" ? "MINIMUM_REMOVED" : "MAXIMUM_REMOVED",
      path,
      `Candidate removes the previous ${kind === "min" ? "lower" : "upper"} bound.`,
    );
    return;
  }
  if (!oldBound || !newBound) return;

  const raisedMin =
    kind === "min" &&
    (newBound.value > oldBound.value || (newBound.value === oldBound.value && !newBound.inclusive && oldBound.inclusive));
  const loweredMin =
    kind === "min" &&
    (newBound.value < oldBound.value || (newBound.value === oldBound.value && newBound.inclusive && !oldBound.inclusive));
  const loweredMax =
    kind === "max" &&
    (newBound.value < oldBound.value || (newBound.value === oldBound.value && !newBound.inclusive && oldBound.inclusive));
  const raisedMax =
    kind === "max" &&
    (newBound.value > oldBound.value || (newBound.value === oldBound.value && newBound.inclusive && !oldBound.inclusive));

  if (raisedMin) {
    push(ctx, narrowingSeverity(ctx), "MINIMUM_RAISED", path, `Lower bound moved from ${oldBound.label} to ${newBound.label}.`);
  } else if (loweredMin) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "MINIMUM_LOWERED",
      path,
      `Lower bound moved from ${oldBound.label} to ${newBound.label}.`,
    );
  } else if (loweredMax) {
    push(ctx, narrowingSeverity(ctx), "MAXIMUM_LOWERED", path, `Upper bound moved from ${oldBound.label} to ${newBound.label}.`);
  } else if (raisedMax) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "MAXIMUM_RAISED",
      path,
      `Upper bound moved from ${oldBound.label} to ${newBound.label}.`,
    );
  }
}

function compareMultipleOf(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  const oldValue = typeof baseline.multipleOf === "number" ? baseline.multipleOf : undefined;
  const newValue = typeof candidate.multipleOf === "number" ? candidate.multipleOf : undefined;
  if (oldValue === undefined && newValue === undefined) return;
  if (oldValue === undefined && newValue !== undefined) {
    push(ctx, narrowingSeverity(ctx), "MULTIPLE_OF_ADDED", path, `Candidate adds multipleOf: ${newValue}.`);
    return;
  }
  if (oldValue !== undefined && newValue === undefined) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "MULTIPLE_OF_REMOVED",
      path,
      "Candidate removes multipleOf.",
    );
    return;
  }
  if (oldValue === undefined || newValue === undefined || oldValue === newValue) return;
  if (oldValue % newValue === 0) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "MULTIPLE_OF_WIDENED",
      path,
      `multipleOf moved from ${oldValue} to ${newValue}.`,
    );
    return;
  }
  push(ctx, narrowingSeverity(ctx), "MULTIPLE_OF_NARROWED", path, `multipleOf moved from ${oldValue} to ${newValue}.`);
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
  compareLen(baseline, candidate, path, ctx, "minProperties", "min");
  compareLen(baseline, candidate, path, ctx, "maxProperties", "max");
  compareMinContains(baseline, candidate, path, ctx);
  compareLen(baseline, candidate, path, ctx, "maxContains", "max");

  const oldPattern = typeof baseline.pattern === "string" ? baseline.pattern : undefined;
  const newPattern = typeof candidate.pattern === "string" ? candidate.pattern : undefined;
  if (oldPattern === undefined && newPattern !== undefined) {
    push(ctx, narrowingSeverity(ctx), "PATTERN_ADDED", path, `Candidate adds pattern ${newPattern}.`);
  } else if (oldPattern !== undefined && newPattern === undefined) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "PATTERN_REMOVED",
      path,
      "Candidate removes the previous pattern.",
    );
  } else if (oldPattern !== undefined && newPattern !== undefined && oldPattern !== newPattern) {
    comparePattern(baseline, candidate, oldPattern, newPattern, path, ctx);
  }

  compareUniqueItems(baseline, candidate, path, ctx);
}

const patternCache = new Map<string, RegexContainment>();
const patternWitnesses = new WeakMap<Finding, unknown>();

function patternContainment(from: string, to: string): RegexContainment {
  const key = JSON.stringify([from, to]);
  const cached = patternCache.get(key);
  if (cached) return cached;
  let result: RegexContainment;
  try {
    new RegExp(from, "u");
    new RegExp(to, "u");
    result = checkPatternContainment(from, to);
  } catch {
    result = { status: "unknown", reason: "Pattern is not a valid Unicode regular expression" };
  }
  if (patternCache.size >= 512) patternCache.clear();
  patternCache.set(key, result);
  return result;
}

const intersectionCache = new Map<string, string | null | undefined>();

function patternIntersection(left: string, right: string): string | null | undefined {
  const key = JSON.stringify([left, right]);
  if (intersectionCache.has(key)) return intersectionCache.get(key);
  const result = findCommonPatternMatch(left, right);
  if (intersectionCache.size >= 512) intersectionCache.clear();
  intersectionCache.set(key, result);
  return result;
}

function comparePattern(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  oldPattern: string,
  newPattern: string,
  path: string,
  ctx: Ctx,
): void {
  const input = ctx.direction === "input";
  const [from, to] = input ? [oldPattern, newPattern] : [newPattern, oldPattern];
  const accepting = input ? baseline : candidate;
  const review = (reason: string) =>
    push(ctx, "review", "PATTERN_CHANGED", path, `Pattern changed and containment is not proven: ${reason}.`);

  const result = patternContainment(from, to);
  if (result.status === "unknown") {
    review(result.reason);
    return;
  }
  if (result.status === "subset") {
    const reverse = patternContainment(to, from);
    if (reverse.status === "subset") return;
    if (input) {
      push(ctx, "compatible", "PATTERN_WIDENED", path, `Pattern ${newPattern} accepts every string accepted by ${oldPattern}.`);
    } else {
      push(ctx, "compatible", "PATTERN_NARROWED", path, `Output pattern ${newPattern} only produces strings accepted by ${oldPattern}.`);
    }
    return;
  }

  const types = typeSet(accepting.type);
  const tokens = pathTokens(relativePath(path, ctx.rootPath));
  if (types && !types.has("string") && !endsInPropertyNames(tokens)) return;

  const candidates = [result.witness];
  const minLength = typeof accepting.minLength === "number" ? accepting.minLength : 0;
  const maxLength = typeof accepting.maxLength === "number" ? accepting.maxLength : Infinity;
  if (result.witness.length < minLength || result.witness.length > maxLength) {
    const bounded = checkBoundedPatternContainment(from, to, minLength, maxLength);
    if (bounded.status === "subset") return;
    if (bounded.status === "not-subset") candidates.unshift(bounded.witness);
  }
  for (const value of valueSet(accepting) ?? []) {
    if (typeof value === "string") candidates.push(value);
  }

  for (const local of candidates) {
    const witness = liftPatternWitness(ctx, path, tokens, local);
    if (witness === undefined) continue;
    if (input) {
      push(ctx, "breaking", "PATTERN_NARROWED", path, `Pattern ${newPattern} rejects ${shortJson(local)}, which ${oldPattern} accepted.`);
    } else {
      push(ctx, "breaking", "PATTERN_WIDENED", path, `Output pattern ${newPattern} can produce ${shortJson(local)}, which ${oldPattern} rejected.`);
    }
    patternWitnesses.set(ctx.findings[ctx.findings.length - 1]!, witness);
    return;
  }
  review("no distinguishing witness could be certified against the original schemas");
}

function pathTokens(path: string): string[] {
  return path === "" ? [] : path.replace(/^\//, "").split("/").map(decodePointer);
}

const COMPOSITION_TOKENS = new Set(["anyOf", "oneOf", "allOf", "not", "then", "else"]);

function endsInPropertyNames(tokens: string[]): boolean {
  let propertyName = false;
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index]!;
    if (token === "propertyNames") {
      propertyName = true;
      continue;
    }
    if (COMPOSITION_TOKENS.has(token)) {
      if (token === "anyOf" || token === "oneOf" || token === "allOf") index += 1;
      continue;
    }
    propertyName = false;
    if (token === "properties" || token === "patternProperties" || token === "dependentSchemas" || token === "prefixItems") {
      index += 1;
    }
  }
  return propertyName;
}

function liftPatternWitness(ctx: Ctx, path: string, tokens: string[], local: string): unknown | undefined {
  const input = ctx.direction === "input";
  const root = input ? ctx.baselineRoot : ctx.candidateRoot;
  const dialect = input ? ctx.baselineDialect : ctx.candidateDialect;
  const certify = (value: unknown) => certifyRoot(ctx, value, ctx.direction);
  if (tokens.length === 0) return certify(local) ? local : undefined;

  const lifter = new PatternLifter(root, dialect);
  for (const value of lifter.lift(root, tokens, local)) {
    if (certify(value)) return value;
  }
  const lifted = liftWitness(
    ctx.rawBaseline,
    ctx.rawCandidate,
    relativePath(path, ctx.rootPath),
    local,
    ctx.baselineDialect,
    input ? "PATTERN_NARROWED" : "PATTERN_WIDENED",
    ctx.direction,
  );
  return lifted !== undefined && certify(lifted) ? lifted : undefined;
}

class PatternLifter {
  constructor(
    private readonly root: Schema,
    private readonly dialect: SchemaDialect,
  ) {}

  private minimal(schema: Schema): unknown {
    return generateMinimalValid(schema, { dialect: this.dialect, rootSchema: this.root });
  }

  private object(schema: Schema): Record<string, unknown> {
    const value = this.minimal(schema);
    return isRecord(value) ? value : {};
  }

  private array(schema: Schema): unknown[] {
    const value = this.minimal(schema);
    return Array.isArray(value) ? value : [];
  }

  lift(schema: Schema, tokens: string[], local: string): unknown[] {
    if (tokens.length === 0) return [local];
    const node = isRecord(schema) ? (flattenSchema(schema) as Record<string, unknown>) : {};
    const [head, ...rest] = tokens;
    const child = (value: unknown): Schema => (isSchema(value) ? value : true);
    const wrap = (values: unknown[], make: (value: unknown) => unknown[]): unknown[] =>
      values.slice(0, 8).flatMap(make).slice(0, 24);

    switch (head) {
      case "properties": {
        const [name, ...tail] = rest;
        if (name === undefined) return [];
        const base = this.object(node);
        return wrap(this.lift(child(asRecord(node.properties)[name]), tail, local), (value) => [
          { ...base, [name]: value },
          { [name]: value },
        ]);
      }
      case "patternProperties": {
        const [pattern, ...tail] = rest;
        if (pattern === undefined) return [];
        const key = this.keyFor(pattern, Object.keys(asRecord(node.properties)));
        if (key === undefined) return [];
        const base = this.object(node);
        return wrap(this.lift(child(asRecord(node.patternProperties)[pattern]), tail, local), (value) => [
          { ...base, [key]: value },
          { [key]: value },
        ]);
      }
      case "additionalProperties":
      case "unevaluatedProperties": {
        const names = asRecord(node.properties);
        const patterns = Object.keys(asRecord(node.patternProperties));
        const key = ["x", "extra", "k0", "_extra"].find(
          (name) => !Object.hasOwn(names, name) && !patterns.some((pattern) => safeTest(pattern, name)),
        );
        if (key === undefined) return [];
        const base = this.object(node);
        return wrap(this.lift(child(node[head]), rest, local), (value) => [{ ...base, [key]: value }, { [key]: value }]);
      }
      case "propertyNames": {
        const base = this.object(node);
        const values = this.propertyValues(node, local);
        return wrap(this.lift(child(node.propertyNames), rest, local), (name) => {
          if (typeof name !== "string") return [];
          return values.flatMap((value) => [{ [name]: value }, { ...base, [name]: value }]);
        });
      }
      case "items":
      case "prefixItems":
      case "unevaluatedItems": {
        const view = tupleView(node, this.dialect);
        const indexed = head === "prefixItems";
        const index = indexed ? Number(rest[0]) : view.prefix.length;
        const slot = head === "unevaluatedItems" ? child(node.unevaluatedItems) : indexed ? (view.prefix[index] ?? view.rest) : view.rest;
        const base = this.array(node);
        return wrap(this.lift(slot, indexed ? rest.slice(1) : rest, local), (value) => {
          const filled = [...base];
          while (filled.length <= index) filled.push(this.minimal(view.prefix[filled.length] ?? view.rest) ?? null);
          filled[index] = value;
          return [filled, filled.slice(0, index + 1)];
        });
      }
      case "contains": {
        const base = this.array(node);
        const count = Math.min(Math.max(effectiveMinContains(node) ?? 1, 1), 16);
        return wrap(this.lift(child(node.contains), rest, local), (value) => {
          const items = Array.from({ length: count }, () => value);
          return [items, [...items, ...base.slice(count)]];
        });
      }
      case "anyOf":
      case "oneOf":
      case "allOf": {
        const branches = (asArray(node[head]) ?? [true]).map(child);
        const tail = rest.slice(1);
        if (tail.length === 0) return [local];
        return branches.flatMap((branch) => this.lift(branch, tail, local)).slice(0, 24);
      }
      case "not":
      case "then":
      case "else":
        return this.lift(child(node[head]), rest, local);
      case "dependentSchemas": {
        const [trigger, ...tail] = rest;
        if (trigger === undefined) return [];
        const triggerValue = this.minimal(child(asRecord(node.properties)[trigger])) ?? "";
        return wrap(this.lift(child(asRecord(node.dependentSchemas)[trigger]), tail, local), (value) =>
          isRecord(value) ? [{ ...this.object(node), [trigger]: triggerValue, ...value }] : [value],
        );
      }
      default:
        return [];
    }
  }

  private keyFor(pattern: string, forbidden: string[]): string | undefined {
    const known = synthesizePatternKey(pattern, [], forbidden);
    if (known !== undefined) return known;
    const generated = checkPatternContainment(pattern, "[]");
    return generated.status === "not-subset" && !forbidden.includes(generated.witness) ? generated.witness : undefined;
  }

  private propertyValues(node: Record<string, unknown>, key: string): unknown[] {
    const schemas: Schema[] = [];
    const properties = asRecord(node.properties);
    if (Object.hasOwn(properties, key) && isSchema(properties[key])) schemas.push(properties[key]);
    for (const [pattern, value] of Object.entries(asRecord(node.patternProperties))) {
      if (isSchema(value) && safeTest(pattern, key)) schemas.push(value);
    }
    if (schemas.length === 0) schemas.push(extraSchema(node));
    const values: unknown[] = [];
    for (const schema of schemas) {
      if (schema === true) values.push("");
      else if (schema !== false) {
        const value = this.minimal(schema);
        if (value !== undefined) values.push(value);
      }
    }
    values.push("", 0, null, true, [], {});
    return values;
  }
}

function safeTest(pattern: string, value: string): boolean {
  try {
    return new RegExp(pattern, "u").test(value);
  } catch {
    return false;
  }
}

function effectiveMinContains(schema: Record<string, unknown>): number | undefined {
  if (!("contains" in schema) && typeof schema.minContains !== "number") return undefined;
  if (typeof schema.minContains === "number") return schema.minContains;
  return "contains" in schema ? 1 : undefined;
}

function compareMinContains(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  const oldValue = effectiveMinContains(baseline);
  const newValue = effectiveMinContains(candidate);
  if (oldValue === undefined && newValue === undefined) return;
  if (oldValue === undefined && newValue !== undefined) {
    push(ctx, narrowingSeverity(ctx), "MIN_CONTAINS_ADDED", path, `Candidate adds minContains: ${newValue}.`);
    return;
  }
  if (oldValue !== undefined && newValue === undefined) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "MIN_CONTAINS_REMOVED",
      path,
      "Candidate removes minContains.",
    );
    return;
  }
  if (oldValue === undefined || newValue === undefined || oldValue === newValue) return;
  if (newValue > oldValue) {
    push(ctx, narrowingSeverity(ctx), "MIN_CONTAINS_NARROWED", path, `minContains moved from ${oldValue} to ${newValue}.`);
    return;
  }
  push(
    ctx,
    ctx.direction === "input" ? "compatible" : "review",
    "MIN_CONTAINS_WIDENED",
    path,
    `minContains moved from ${oldValue} to ${newValue}.`,
  );
}

function compareUniqueItems(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  const oldUnique = baseline.uniqueItems === true;
  const newUnique = candidate.uniqueItems === true;
  if (oldUnique === newUnique) return;
  if (!oldUnique && newUnique) {
    if (arrayContainsDisjointFromItems(baseline) || arrayContainsDisjointFromItems(candidate)) return;
    push(ctx, narrowingSeverity(ctx), "UNIQUE_ITEMS_ADDED", path, "Candidate now requires uniqueItems.");
    return;
  }
  push(
    ctx,
    ctx.direction === "input" ? "compatible" : "review",
    "UNIQUE_ITEMS_REMOVED",
    path,
    "Candidate no longer requires uniqueItems.",
  );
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
      push(ctx, "breaking", "FORMAT_ADDED", path, `Candidate adds format "${newFormat}", which is stricter than an unconstrained value.`);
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
    push(ctx, narrowingSeverity(ctx), `${code}_ADDED`, path, `Candidate adds ${key}: ${newValue}.`);
    return;
  }
  if (oldValue !== undefined && newValue === undefined) {
    push(ctx, ctx.direction === "input" ? "compatible" : "review", `${code}_REMOVED`, path, `Candidate removes ${key}.`);
    return;
  }
  if (oldValue === undefined || newValue === undefined) return;
  const narrowed = kind === "min" ? newValue > oldValue : newValue < oldValue;
  const widened = kind === "min" ? newValue < oldValue : newValue > oldValue;
  if (narrowed) {
    push(ctx, narrowingSeverity(ctx), `${code}_NARROWED`, path, `${key} moved from ${oldValue} to ${newValue}.`);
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
  if (!schemaAcceptsArrays(baseline) && !schemaAcceptsArrays(candidate)) return;

  const oldView = tupleView(baseline, ctx.baselineDialect);
  const newView = tupleView(candidate, ctx.candidateDialect);
  const oldHas = "items" in baseline || "prefixItems" in baseline || "additionalItems" in baseline || "unevaluatedItems" in baseline;
  const newHas = "items" in candidate || "prefixItems" in candidate || "additionalItems" in candidate || "unevaluatedItems" in candidate;
  if (!oldHas && !newHas && !oldView.tuple && !newView.tuple) return;

  const shared = Math.min(oldView.prefix.length, newView.prefix.length);
  for (let index = 0; index < shared; index += 1) {
    walk(oldView.prefix[index] ?? true, newView.prefix[index] ?? true, `${path}/prefixItems/${index}`, ctx);
  }
  for (let index = shared; index < newView.prefix.length; index += 1) {
    walk(oldView.rest, newView.prefix[index] ?? true, `${path}/prefixItems/${index}`, ctx);
  }
  for (let index = shared; index < oldView.prefix.length; index += 1) {
    walk(oldView.prefix[index] ?? true, newView.rest, `${path}/prefixItems/${index}`, ctx);
  }

  if (!oldView.tuple && !newView.tuple) {
    walk(oldView.rest, newView.rest, `${path}/items`, ctx);
  } else {
    walk(oldView.rest, newView.rest, `${path}/items`, ctx);
  }

  compareContains(baseline, candidate, path, ctx);
  compareUnevaluatedItems(baseline, candidate, path, ctx);
}

function compareContains(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  if (!("contains" in baseline) && !("contains" in candidate)) return;
  const oldContains = (("contains" in baseline ? baseline.contains : true) ?? true) as Schema;
  const newContains = (("contains" in candidate ? candidate.contains : true) ?? true) as Schema;
  if (!("contains" in baseline) && "contains" in candidate) {
    push(ctx, narrowingSeverity(ctx), "CONTAINS_ADDED", `${path}/contains`, "Candidate adds a contains constraint.");
  } else if ("contains" in baseline && !("contains" in candidate)) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "CONTAINS_REMOVED",
      `${path}/contains`,
      "Candidate removes contains.",
    );
  }
  if (isSchema(oldContains) && isSchema(newContains)) {
    walk(oldContains, newContains, `${path}/contains`, ctx);
  }
}

function compareUnevaluatedItems(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  if (!("unevaluatedItems" in baseline) && !("unevaluatedItems" in candidate)) return;
  const oldValue = (("unevaluatedItems" in baseline ? baseline.unevaluatedItems : true) ?? true) as Schema;
  const newValue = (("unevaluatedItems" in candidate ? candidate.unevaluatedItems : true) ?? true) as Schema;
  if (oldValue !== false && newValue === false) {
    push(
      ctx,
      narrowingSeverity(ctx),
      "UNEVALUATED_ITEMS_CLOSED",
      `${path}/unevaluatedItems`,
      "Candidate now rejects unevaluated items.",
    );
    return;
  }
  if (isSchema(oldValue) && isSchema(newValue)) walk(oldValue, newValue, `${path}/unevaluatedItems`, ctx);
}

function compareObject(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  if (!schemaAcceptsObjects(baseline) && !schemaAcceptsObjects(candidate) && !hasObjectKeywords(baseline) && !hasObjectKeywords(candidate)) {
    return;
  }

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
        const closed = extraClosed(candidate);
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
        push(ctx, "breaking", "OUTPUT_REQUIRED_REMOVED", child, `Output no longer guarantees required field "${name}".`);
      } else {
        push(ctx, "review", "OUTPUT_PROPERTY_REMOVED", child, `Optional output field "${name}" was removed.`);
      }
      continue;
    }

    if (!inOld && inNew) {
      if (ctx.direction === "input" && newRequired.has(name)) {
        if (baselineAllowsOmitting(ctx, child, name)) {
          push(
            ctx,
            "breaking",
            "REQUIRED_ADDED",
            child,
            `Property "${name}" is now required. Callers that omit it will fail.`,
            `Keep "${name}" optional, or ship a new tool name.`,
          );
        }
      } else if (ctx.direction === "input" && newProps[name] === false && !extraClosed(baseline)) {
        push(
          ctx,
          "breaking",
          "PROPERTY_NOW_REJECTED",
          child,
          `Optional property "${name}" is now rejected. Callers that still send it will fail.`,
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
      continue;
    }

    if (ctx.direction === "input" && !oldRequired.has(name) && newRequired.has(name)) {
      if (baselineAllowsOmitting(ctx, child, name)) {
        push(
          ctx,
          "breaking",
          "REQUIRED_ADDED",
          child,
          `Property "${name}" changed from optional to required.`,
          `Keep "${name}" optional, or ship a new tool name.`,
        );
      }
    }
    if (ctx.direction === "input" && oldRequired.has(name) && !newRequired.has(name)) {
      push(ctx, "compatible", "REQUIRED_REMOVED", child, `Property "${name}" is now optional.`);
    }
    if (ctx.direction === "output" && oldRequired.has(name) && !newRequired.has(name)) {
      push(ctx, "breaking", "OUTPUT_REQUIRED_WEAKENED", `${path}/required`, `Output field "${name}" is no longer required.`);
    }
    if (ctx.direction === "output" && !oldRequired.has(name) && newRequired.has(name)) {
      push(ctx, "compatible", "OUTPUT_REQUIRED_ADDED", `${path}/required`, `Output field "${name}" is now required.`);
    }

    if (oldProps[name] !== undefined || newProps[name] !== undefined) {
      walk((oldProps[name] ?? true) as Schema, (newProps[name] ?? true) as Schema, child, ctx);
    }
  }

  compareAdditionalProperties(baseline, candidate, path, ctx);
  compareUnevaluatedProperties(baseline, candidate, path, ctx);
  comparePropertyNames(baseline, candidate, path, ctx);
  compareDependentRequired(baseline, candidate, path, ctx);
  compareDependentSchemas(baseline, candidate, path, ctx);
  comparePatternProperties(baseline, candidate, path, ctx);
}

function compareAdditionalProperties(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  if (flatClosedEquivalent(baseline, candidate)) return;

  const oldExtra = extraSchema(baseline);
  const newExtra = extraSchema(candidate);
  if (sameJson(oldExtra, newExtra) && baseline.additionalProperties === candidate.additionalProperties) return;

  if (oldExtra !== false && newExtra === false) {
    push(
      ctx,
      ctx.direction === "input" ? "breaking" : "review",
      "ADDITIONAL_PROPERTIES_CLOSED",
      `${path}/additionalProperties`,
      "Candidate now rejects undeclared properties.",
    );
    return;
  }
  if (oldExtra === false && newExtra !== false) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "breaking",
      ctx.direction === "input" ? "ADDITIONAL_PROPERTIES_OPENED" : "OUTPUT_ADDITIONAL_PROPERTIES_OPENED",
      `${path}/additionalProperties`,
      ctx.direction === "input"
        ? "Candidate now accepts undeclared properties."
        : "Output additionalProperties opened, so the server may emit keys the baseline reader schema rejected.",
    );
    return;
  }
  if (oldExtra === true && newExtra !== true && newExtra !== false) {
    push(
      ctx,
      narrowingSeverity(ctx),
      "ADDITIONAL_PROPERTIES_NARROWED",
      `${path}/additionalProperties`,
      "Candidate now constrains undeclared properties with a schema.",
    );
    walk(true, newExtra, `${path}/additionalProperties`, ctx);
    return;
  }
  if (oldExtra !== true && oldExtra !== false && newExtra === true) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "review",
      "ADDITIONAL_PROPERTIES_WIDENED",
      `${path}/additionalProperties`,
      "Candidate no longer constrains undeclared properties.",
    );
    return;
  }
  if (isSchema(oldExtra) && isSchema(newExtra) && oldExtra !== true && newExtra !== true) {
    walk(oldExtra, newExtra, `${path}/additionalProperties`, ctx);
  }
}

function compareUnevaluatedProperties(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  if (flatClosedEquivalent(baseline, candidate)) return;
  const oldValue = baseline.unevaluatedProperties;
  const newValue = candidate.unevaluatedProperties;
  if (oldValue === undefined && newValue === undefined) return;

  const oldExtra = oldValue === undefined ? true : oldValue;
  const newExtra = newValue === undefined ? true : newValue;

  if (oldExtra !== false && newExtra === false) {
    if (extraClosed(baseline) && extraClosed(candidate)) return;
    push(
      ctx,
      ctx.direction === "input" ? "breaking" : "review",
      "UNEVALUATED_PROPERTIES_CLOSED",
      `${path}/unevaluatedProperties`,
      "Candidate now rejects unevaluated properties.",
    );
    return;
  }
  if (oldExtra === false && newExtra !== false) {
    push(
      ctx,
      ctx.direction === "input" ? "compatible" : "breaking",
      "UNEVALUATED_PROPERTIES_OPENED",
      `${path}/unevaluatedProperties`,
      "Candidate now accepts unevaluated properties.",
    );
    return;
  }
  if ((oldExtra === true || oldExtra === undefined) && isSchema(newExtra) && newExtra !== true && newExtra !== false) {
    push(
      ctx,
      narrowingSeverity(ctx),
      "UNEVALUATED_PROPERTIES_NARROWED",
      `${path}/unevaluatedProperties`,
      "Candidate now constrains unevaluated properties with a schema.",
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
  const oldDeps = asStringListMap(baseline.dependentRequired) ?? draft04DependentRequired(baseline);
  const newDeps = asStringListMap(candidate.dependentRequired) ?? draft04DependentRequired(candidate);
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

function compareDependentSchemas(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  const oldDeps = asRecord(baseline.dependentSchemas);
  const newDeps = asRecord(candidate.dependentSchemas);
  if (Object.keys(oldDeps).length === 0 && Object.keys(newDeps).length === 0) return;
  const keys = new Set([...Object.keys(oldDeps), ...Object.keys(newDeps)]);
  for (const key of keys) {
    const child = `${path}/dependentSchemas/${escapePointer(key)}`;
    if (!(key in oldDeps) && key in newDeps) {
      push(ctx, narrowingSeverity(ctx), "DEPENDENT_SCHEMA_ADDED", child, `Candidate adds dependentSchemas for "${key}".`);
      continue;
    }
    if (key in oldDeps && !(key in newDeps)) {
      push(
        ctx,
        ctx.direction === "input" ? "compatible" : "review",
        "DEPENDENT_SCHEMA_REMOVED",
        child,
        `Candidate removes dependentSchemas for "${key}".`,
      );
      continue;
    }
    walk((oldDeps[key] ?? true) as Schema, (newDeps[key] ?? true) as Schema, child, ctx);
  }
}

function comparePatternProperties(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  const oldProps = asRecord(baseline.patternProperties);
  const newProps = asRecord(candidate.patternProperties);
  if (Object.keys(oldProps).length === 0 && Object.keys(newProps).length === 0) return;
  const keys = new Set([...Object.keys(oldProps), ...Object.keys(newProps)]);
  for (const pattern of keys) {
    const child = `${path}/patternProperties/${escapePointer(pattern)}`;
    if (!(pattern in oldProps) && pattern in newProps) {
      push(ctx, narrowingSeverity(ctx), "PATTERN_PROPERTIES_ADDED", child, `Candidate adds patternProperties "${pattern}".`);
      continue;
    }
    if (pattern in oldProps && !(pattern in newProps)) {
      const closed =
        candidate.additionalProperties === false ||
        (isSchema(candidate.additionalProperties) && candidate.additionalProperties !== true) ||
        candidate.unevaluatedProperties === false;
      if (ctx.direction === "input" && closed) {
        push(
          ctx,
          "breaking",
          "PATTERN_PROPERTIES_REMOVED",
          child,
          `patternProperties "${pattern}" was removed and extra keys are closed, so previously accepted matching keys are rejected.`,
        );
      } else {
        push(
          ctx,
          ctx.direction === "input" ? "compatible" : "review",
          "PATTERN_PROPERTIES_REMOVED",
          child,
          `Candidate removes patternProperties "${pattern}".`,
        );
      }
      continue;
    }
    walk((oldProps[pattern] ?? true) as Schema, (newProps[pattern] ?? true) as Schema, child, ctx);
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
  compareOneOf(baseline, candidate, path, ctx);
  compareNot(baseline, candidate, path, ctx);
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
        push(ctx, "review", "COMPOSITION_CHANGED", `${path}/not`, "not changed and cannot be compared as schemas.");
      }
      return;
    }
    walk(candidate.not as Schema, baseline.not as Schema, `${path}/not`, ctx);
    return;
  }
  if (!oldHas && newHas) {
    push(ctx, narrowingSeverity(ctx), "NOT_ADDED", `${path}/not`, "Candidate adds a not constraint that can reject previously accepted values.");
    return;
  }
  push(ctx, ctx.direction === "input" ? "compatible" : "review", "NOT_REMOVED", `${path}/not`, "Candidate removes the previous not constraint.");
}

function compareConditionals(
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
        push(ctx, "review", "COMPOSITION_CHANGED", `${path}/${key}`, `${key} changed and cannot be compared as schemas.`);
      }
    }
    return;
  }

  const witness = generateCounterexample(ctx.rawBaseline, ctx.rawCandidate, {
    direction: ctx.direction,
    dialect: ctx.baselineDialect,
  });
  if (witness !== undefined && validatorsAvailable(ctx.rawBaseline, ctx.rawCandidate, ctx.baselineDialect, ctx.candidateDialect)) {
    const certified =
      ctx.direction === "input"
        ? certifyRoot(ctx, witness, "input")
        : certifyRoot(ctx, witness, "output") || certifyRoot(ctx, witness, "output", "output-rejected");
    if (certified) {
      push(ctx, "breaking", "CONDITIONAL_NARROWED", `${path}/if`, "if / then / else changed and a certified witness distinguishes the schemas.");
      return;
    }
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
  key: "anyOf" | "allOf",
): void {
  const oldHas = key in baseline;
  const newHas = key in candidate;
  if (!oldHas && !newHas) return;
  if (sameJson(baseline[key], candidate[key])) return;

  const oldBranches = asArray(baseline[key]);
  const newBranches = asArray(candidate[key]);
  const branchCountChanged =
    !!oldBranches && !!newBranches && oldHas && newHas && oldBranches.length !== newBranches.length;
  if (!branchCountChanged && compositionEquivalent(baseline, candidate, ctx)) return;

  if (!oldHas || !newHas || !oldBranches || !newBranches) {
    push(ctx, "review", "COMPOSITION_CHANGED", `${path}/${key}`, `${key} changed and cannot be paired because one side is missing a comparable ${key} list.`);
    return;
  }
  if (oldBranches.length !== newBranches.length) {
    const witness = generateCounterexample(ctx.rawBaseline, ctx.rawCandidate, {
      direction: ctx.direction,
      dialect: ctx.baselineDialect,
    });
    if (witness !== undefined && ctx.direction === "input" && certifyRoot(ctx, witness, "input")) {
      push(ctx, "breaking", "SCHEMA_CONTRAVENTION", `${path}/${key}`, `${key} no longer accepts a value the baseline accepted.`);
      return;
    }
    if (ctx.direction === "output") {
      const violated = outputViolatedWitness(ctx, witness);
      if (violated !== undefined) {
        push(ctx, "breaking", "OUTPUT_GUARANTEE_WEAKENED", `${path}/${key}`, `${key} no longer preserves a baseline output guarantee.`);
        return;
      }
    }
    push(
      ctx,
      "review",
      "COMPOSITION_CHANGED",
      `${path}/${key}`,
      `${key} branch counts differ (${oldBranches.length} vs ${newBranches.length}). Pairwise comparison requires the same number of branches.`,
    );
    return;
  }

  const mark = ctx.findings.length;
  const oldSorted = sortBranches(oldBranches);
  const newSorted = sortBranches(newBranches);
  for (let index = 0; index < oldSorted.length; index += 1) {
    const oldBranch = oldSorted[index];
    const newBranch = newSorted[index];
    if (!isSchema(oldBranch) || !isSchema(newBranch)) {
      push(ctx, "review", "COMPOSITION_CHANGED", `${path}/${key}/${index}`, `${key} branches are not comparable schemas after a stable sort.`);
      return;
    }
    walk(oldBranch, newBranch, `${path}/${key}/${index}`, ctx);
  }
  suppressUncertifiedCompositionBreaks(ctx, mark, baseline, candidate);
}

function compareOneOf(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  const oldHas = "oneOf" in baseline;
  const newHas = "oneOf" in candidate;
  if (!oldHas && !newHas) return;
  if (sameJson(baseline.oneOf, candidate.oneOf)) return;

  const overlap = oneOfOverlapWitness(baseline, candidate, ctx);
  if (overlap !== undefined && ctx.direction === "input") {
    push(
      ctx,
      "breaking",
      "ONE_OF_OVERLAP",
      `${path}/oneOf`,
      "Candidate oneOf accepts a baseline value in zero or several branches, so exact-one semantics fail.",
    );
    if (typeof overlap === "string" && oneOfPatternIntersections(baseline, candidate).includes(overlap)) {
      const witness = liftPatternWitness(ctx, path, pathTokens(relativePath(path, ctx.rootPath)), overlap);
      if (witness !== undefined) patternWitnesses.set(ctx.findings[ctx.findings.length - 1]!, witness);
    }
  }
  if (ctx.direction === "output") {
    const violated = outputViolatedWitness(ctx, overlap);
    if (violated !== undefined) {
      push(
        ctx,
        "breaking",
        "ONE_OF_OVERLAP",
        `${path}/oneOf`,
        "Candidate oneOf produces a value the baseline reader schema rejects.",
      );
    }
  }

  const oldOneOfBranches = asArray(baseline.oneOf);
  const newOneOfBranches = asArray(candidate.oneOf);
  const oneOfCountChanged =
    !!oldOneOfBranches && !!newOneOfBranches && oldHas && newHas && oldOneOfBranches.length !== newOneOfBranches.length;
  if (
    !oneOfCountChanged &&
    overlap === undefined &&
    !(ctx.direction === "input" && oneOfPatternsMayOverlap(baseline, candidate)) &&
    compositionEquivalent(baseline, candidate, ctx)
  ) {
    return;
  }

  const oldBranches = asArray(baseline.oneOf);
  const newBranches = asArray(candidate.oneOf);
  if (!oldHas || !newHas || !oldBranches || !newBranches) {
    if (overlap === undefined) {
      push(ctx, "review", "COMPOSITION_CHANGED", `${path}/oneOf`, "oneOf changed and cannot be paired because one side is missing a comparable oneOf list.");
    }
    return;
  }
  if (oldBranches.length !== newBranches.length) {
    if (overlap === undefined) {
      const witness = generateCounterexample(ctx.rawBaseline, ctx.rawCandidate, {
        direction: ctx.direction,
        dialect: ctx.baselineDialect,
      });
      if (witness !== undefined && ctx.direction === "input" && certifyRoot(ctx, witness, "input")) {
        push(ctx, "breaking", "SCHEMA_CONTRAVENTION", `${path}/oneOf`, "oneOf no longer accepts a value the baseline accepted.");
        return;
      }
      if (ctx.direction === "output") {
        const violated = outputViolatedWitness(ctx, witness);
        if (violated !== undefined) {
          push(ctx, "breaking", "OUTPUT_GUARANTEE_WEAKENED", `${path}/oneOf`, "oneOf no longer preserves a baseline output guarantee.");
          return;
        }
      }
      push(
        ctx,
        "review",
        "COMPOSITION_CHANGED",
        `${path}/oneOf`,
        `oneOf branch counts differ (${oldBranches.length} vs ${newBranches.length}). Pairwise comparison requires the same number of branches.`,
      );
    }
    return;
  }

  const mark = ctx.findings.length;
  const oldSorted = sortBranches(oldBranches);
  const newSorted = sortBranches(newBranches);
  for (let index = 0; index < oldSorted.length; index += 1) {
    const oldBranch = oldSorted[index];
    const newBranch = newSorted[index];
    if (!isSchema(oldBranch) || !isSchema(newBranch)) {
      push(ctx, "review", "COMPOSITION_CHANGED", `${path}/oneOf/${index}`, "oneOf branches are not comparable schemas after a stable sort.");
      return;
    }
    walk(oldBranch, newBranch, `${path}/oneOf/${index}`, ctx);
  }
  if (overlap === undefined) {
    suppressUncertifiedCompositionBreaks(ctx, mark, baseline, candidate);
    if (ctx.direction === "input") guardOneOfPatternWidening(ctx, mark, newSorted as Schema[], `${path}/oneOf`);
  }
}

function oneOfPatternsMayOverlap(baseline: Record<string, unknown>, candidate: Record<string, unknown>): boolean {
  const before = new Set((asArray(baseline.oneOf) ?? []).map((branch) => (isRecord(branch) ? branch.pattern : undefined)));
  const branches = (asArray(candidate.oneOf) ?? []).filter(isSchema);
  return branches.some(
    (branch, index) =>
      isRecord(branch) &&
      typeof branch.pattern === "string" &&
      !before.has(branch.pattern) &&
      !patternDisjointFromSiblings(branch.pattern, branches, index),
  );
}

function patternDisjointFromSiblings(pattern: string, branches: Schema[], index: number): boolean {
  return branches.every((sibling, other) => {
    if (other === index || sibling === false) return true;
    if (!isRecord(sibling)) return false;
    const types = typeSet(sibling.type);
    if (types && !types.has("string")) return true;
    const values = valueSet(sibling);
    if (values) return !values.some((value) => typeof value === "string" && safeTest(pattern, value));
    return typeof sibling.pattern === "string" && patternIntersection(pattern, sibling.pattern) === null;
  });
}

function guardOneOfPatternWidening(ctx: Ctx, mark: number, branches: Schema[], path: string): void {
  branches.forEach((branch, index) => {
    const widened = ctx.findings
      .slice(mark)
      .find((finding) => finding.path === `${path}/${index}` && finding.code === "PATTERN_WIDENED" && finding.severity === "compatible");
    if (!widened || !isRecord(branch) || typeof branch.pattern !== "string") return;
    const pattern = branch.pattern;
    if (patternDisjointFromSiblings(pattern, branches, index)) return;
    widened.severity = "review";
    widened.code = "PATTERN_CHANGED";
    widened.message = `Pattern ${pattern} widens a oneOf branch that may now overlap another branch.`;
  });
}

function compareMcpHeader(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  path: string,
  ctx: Ctx,
): void {
  if (ctx.direction !== "input") return;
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
  const keys = new Set([...Object.keys(baseline), ...Object.keys(candidate)]);
  for (const key of keys) {
    if (LEDGERED_SCHEMA_KEYWORDS.has(key) || ANNOTATIONS.has(key)) continue;
    if (key === "$ref" || key === "$dynamicRef" || key === "$defs" || key === "definitions") continue;
    if (!sameJson(baseline[key], candidate[key])) {
      push(ctx, "review", "UNKNOWN_KEYWORD_CHANGED", `${path}/${key}`, `Keyword "${key}" changed and is not part of the compatibility subset.`);
    }
  }
}

function proveContainment(ctx: Ctx): void {
  if (!validatorsAvailable(ctx.rawBaseline, ctx.rawCandidate, ctx.baselineDialect, ctx.candidateDialect)) return;
  const alreadyBreaking = ctx.findings.some((finding) => finding.severity === "breaking" && finding.tool === ctx.tool);
  const witness =
    generateCounterexample(ctx.rawBaseline, ctx.rawCandidate, {
      direction: ctx.direction,
      dialect: ctx.baselineDialect,
    }) ??
    generateCounterexample(ctx.baselineRoot, ctx.candidateRoot, {
      direction: ctx.direction,
      dialect: ctx.baselineDialect,
    });
  if (witness === undefined) {
    if (!alreadyBreaking) reportNestedBreak(ctx);
    return;
  }
  const certified =
    ctx.direction === "input"
      ? certifyRoot(ctx, witness, "input")
      : certifyRoot(ctx, witness, "output") || certifyRoot(ctx, witness, "output", "output-rejected");
  if (!certified) return;
  if (alreadyBreaking) return;
  if (ctx.direction === "input") {
    push(ctx, "breaking", "SCHEMA_CONTRAVENTION", ctx.rootPath, "A certified witness is accepted by the baseline input schema and rejected by the candidate.");
    return;
  }
  const oldValid = isValidAgainst(ctx.rawBaseline, witness, ctx.baselineDialect);
  const newValid = isValidAgainst(ctx.rawCandidate, witness, ctx.candidateDialect);
  if (newValid === true && oldValid === false) {
    push(ctx, "breaking", "OUTPUT_GUARANTEE_WEAKENED", ctx.rootPath, "A certified witness is produced under the candidate output schema and rejected by the baseline reader schema.");
  }
}

/** A change reported as review deep in a schema can still break: check it at the node where it happens. */
function reportNestedBreak(ctx: Ctx): void {
  for (const finding of ctx.findings) {
    if (finding.severity !== "review" || finding.tool !== ctx.tool) continue;
    if (nestedCertifiedWitness(ctx, finding) === undefined) continue;
    const input = ctx.direction === "input";
    push(
      ctx,
      "breaking",
      input ? "SCHEMA_CONTRAVENTION" : "OUTPUT_GUARANTEE_WEAKENED",
      finding.path,
      input
        ? "A certified witness is accepted by the baseline input schema and rejected by the candidate."
        : "A certified witness is produced under the candidate output schema and rejected by the baseline reader schema.",
    );
    return;
  }
}

function annotateFindings(findings: Finding[], start: number, ctx: Ctx): void {
  for (let index = start; index < findings.length; index += 1) {
    const finding = findings[index];
    if (!finding) continue;
    finding.dialect = ctx.dialect;
    if (finding.severity === "review") {
      finding.proof = "unproven";
      continue;
    }
    if (finding.severity === "compatible") {
      finding.proof = "proven";
      continue;
    }

    if (patternWitnesses.has(finding)) {
      finding.witness = patternWitnesses.get(finding);
      finding.witnessDirection = witnessDirection(ctx, finding);
      finding.witnessCertified = true;
      finding.proof = "witness";
      continue;
    }

    const local =
      targetedWitnessFor(finding, ctx) ??
      generateCounterexample(ctx.rawBaseline, ctx.rawCandidate, {
        direction: ctx.direction,
        dialect: ctx.baselineDialect,
        findingCode: finding.code,
        path: finding.path,
      }) ??
      generateCounterexample(ctx.baselineRoot, ctx.candidateRoot, {
        direction: ctx.direction,
        dialect: ctx.baselineDialect,
        findingCode: finding.code,
        path: finding.path,
      });
    const lifted =
      local === undefined
        ? undefined
        : liftWitness(
            ctx.rawBaseline,
            ctx.rawCandidate,
            relativePath(finding.path, ctx.rootPath),
            local,
            ctx.baselineDialect,
            finding.code,
            ctx.direction,
          );
    let witness = pickCertifiedWitness(ctx, local, lifted);
    if (ctx.direction === "output" && (witness === undefined || !certifyRoot(ctx, witness, "output"))) {
      const violated = outputViolatedWitness(ctx, witness);
      if (violated !== undefined) witness = violated;
    }
    if (witness !== undefined) finding.witness = witness;

    const direction = witnessDirection(ctx, finding);
    finding.witnessDirection = direction;
    let certified =
      witness !== undefined &&
      (direction === "input-rejected"
        ? certifyRoot(ctx, witness, "input")
        : direction === "output-rejected"
          ? certifyRoot(ctx, witness, "output", "output-rejected")
          : certifyRoot(ctx, witness, "output"));
    if (!certified && finding.severity === "breaking" && direction !== "output-rejected") {
      const found = searchCertifiedWitness(ctx) ?? nestedCertifiedWitness(ctx, finding);
      if (found !== undefined) {
        finding.witness = found;
        certified = true;
      }
    }
    finding.witnessCertified = certified;
    finding.proof = certified
      ? "witness"
      : validatorsAvailable(ctx.rawBaseline, ctx.rawCandidate, ctx.baselineDialect, ctx.candidateDialect)
        ? "heuristic"
        : "unproven";
    if (finding.severity === "breaking" && !certified && claimsRejectedValue(finding, ctx)) {
      downgradeUnproven(finding, ctx);
    }
  }
}

/**
 * What a `false` output subschema does to the old reader. It breaks only when every result has to pass through it;
 * under an optional property or array items the producer simply sends less.
 */
function outputNothingEffect(ctx: Ctx, path: string): Finding["severity"] {
  const tokens = relativePath(path, ctx.rootPath).split("/").filter(Boolean);
  let node: unknown = ctx.rawCandidate;
  let forced = true;
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index]!;
    if (!isRecord(node)) return "review";
    if (token === "properties") {
      const name = (tokens[++index] ?? "").replaceAll("~1", "/").replaceAll("~0", "~");
      forced &&= Array.isArray(node.required) && node.required.includes(name);
      node = isRecord(node.properties) ? node.properties[name] : undefined;
    } else if (token === "items" || token === "prefixItems") {
      const position = /^\d+$/.test(tokens[index + 1] ?? "") ? Number(tokens[++index]) : undefined;
      forced &&= typeof node.minItems === "number" && node.minItems > (position ?? 0);
      node = position === undefined ? node.items : (node[token] as unknown[] | undefined)?.[position];
    } else {
      return "review";
    }
  }
  return forced ? "breaking" : "compatible";
}

/** Whether the finding asserts that some value is accepted on one side and not the other. */
function claimsRejectedValue(finding: Finding, ctx: Ctx): boolean {
  // A moved x-mcp-header breaks the transport mapping, which no schema instance can show.
  if (finding.code === "MCP_HEADER_CHANGED") return false;
  // A producer that can emit nothing valid has no output to show.
  if (finding.code === "SCHEMA_NOW_REJECTS_ALL" && ctx.direction === "output") return false;
  if (schemaHasDynamicRef(ctx.rawBaseline) || schemaHasDynamicRef(ctx.rawCandidate)) return true;
  // Without both validators nothing can be searched, so the keyword verdict stands.
  return validatorsAvailable(ctx.rawBaseline, ctx.rawCandidate, ctx.baselineDialect, ctx.candidateDialect);
}

function downgradeUnproven(finding: Finding, ctx: Ctx): void {
  finding.severity = "review";
  finding.proof = "unproven";
  delete finding.witness;
  delete finding.witnessDirection;
  delete finding.witnessCertified;
  finding.message +=
    ctx.direction === "input"
      ? " No value the old schema accepts and the new one rejects was found, so this is not reported as breaking."
      : " No value the new schema allows and the old one rejects was found, so this is not reported as breaking.";
}

/** Generic search over edits of sampled values, shared by every finding of one schema pair. */
function searchCertifiedWitness(ctx: Ctx): unknown | undefined {
  if (ctx.searched) return ctx.searched.witness;
  const found = searchPair(ctx, ctx.rawBaseline, ctx.rawCandidate);
  const witness = found !== undefined && certifyRoot(ctx, found, ctx.direction) ? found : undefined;
  ctx.searched = { witness };
  return witness;
}

/** A value the baseline and candidate disagree on in the direction being checked. Not yet certified. */
function searchPair(ctx: Ctx, baseline: Schema, candidate: Schema): unknown | undefined {
  const input = ctx.direction === "input";
  const source = createValidator(input ? baseline : candidate, input ? ctx.baselineDialect : ctx.candidateDialect);
  const other = createValidator(input ? candidate : baseline, input ? ctx.candidateDialect : ctx.baselineDialect);
  if (!source.ok || !other.ok) return undefined;
  const seeds = [
    ...generateCandidatesFromSchema(baseline, { dialect: ctx.baselineDialect, rootSchema: baseline }),
    ...generateCandidatesFromSchema(candidate, { dialect: ctx.candidateDialect, rootSchema: candidate }),
  ];
  return searchWitness(
    seeds,
    (value) => source.validate(value) && !other.validate(value),
    (value) => source.validate(value),
    { vocabulary: searchVocabulary([baseline, candidate]) },
  );
}

/**
 * Search at the node the finding points into, where the sampler is not defeated by depth, then place the value
 * in a root instance. It only counts when the original schemas confirm it.
 */
function nestedCertifiedWitness(ctx: Ctx, finding: Finding): unknown | undefined {
  const input = ctx.direction === "input";
  const path = relativePath(finding.path, ctx.rootPath);
  for (const node of nodesAlong(ctx.rawBaseline, ctx.rawCandidate, path)) {
    const local = searchPair(ctx, node.baseline, node.candidate);
    if (local === undefined) continue;
    const witness = placeAt(
      input ? ctx.rawBaseline : ctx.rawCandidate,
      node.steps,
      local,
      input ? ctx.baselineDialect : ctx.candidateDialect,
    );
    if (certifyRoot(ctx, witness, ctx.direction)) return witness;
  }
  return undefined;
}

function certifyRoot(ctx: Ctx, witness: unknown, direction: Direction, mode?: OutputCertifyMode): boolean {
  return certifyWitness(
    ctx.rawBaseline,
    ctx.rawCandidate,
    witness,
    direction,
    ctx.baselineDialect,
    ctx.candidateDialect,
    mode,
  );
}

function schemaHasDynamicRef(schema: Schema): boolean {
  let found = false;
  visitSchema(schema, (node) => {
    if (typeof node.$dynamicRef === "string") found = true;
  });
  return found;
}

function baselineAllowsOmitting(ctx: Ctx, path: string, name: string): boolean {
  if (!validatorsAvailable(ctx.rawBaseline, ctx.rawCandidate, ctx.baselineDialect, ctx.candidateDialect)) {
    return true;
  }
  const omitted = omitFindingProperty(ctx.rawBaseline, path, ctx);
  if (omitted !== undefined && isValidAgainst(ctx.rawBaseline, omitted, ctx.baselineDialect) === true) {
    return true;
  }
  const samples = generateCandidatesFromSchema(ctx.rawBaseline, {
    dialect: ctx.baselineDialect,
    rootSchema: ctx.rawBaseline,
    maxSamples: 32,
  });
  for (const sample of samples) {
    if (!isRecord(sample)) continue;
    const next = { ...sample };
    delete next[name];
    if (isValidAgainst(ctx.rawBaseline, next, ctx.baselineDialect) === true) return true;
  }
  const minimal = generateMinimalValid(ctx.rawBaseline, { dialect: ctx.baselineDialect, rootSchema: ctx.rawBaseline });
  if (isRecord(minimal)) {
    const next = { ...minimal };
    delete next[name];
    if (isValidAgainst(ctx.rawBaseline, next, ctx.baselineDialect) === true) return true;
  }
  return false;
}

function patternRemovedWitness(ctx: Ctx, path: string): unknown | undefined {
  const pattern = path.split("/").slice(-1)[0]?.replaceAll("~1", "/").replaceAll("~0", "~");
  if (!pattern || !isRecord(ctx.rawBaseline)) return undefined;
  const oldPatterns = isRecord(ctx.rawBaseline.patternProperties) ? ctx.rawBaseline.patternProperties : {};
  const newPatterns =
    isRecord(ctx.rawCandidate) && isRecord(ctx.rawCandidate.patternProperties) ? ctx.rawCandidate.patternProperties : {};
  const remaining = Object.keys(newPatterns);
  const names = [
    ...Object.keys(isRecord(ctx.rawBaseline.properties) ? ctx.rawBaseline.properties : {}),
    ...(isRecord(ctx.rawCandidate) && isRecord(ctx.rawCandidate.properties)
      ? Object.keys(ctx.rawCandidate.properties)
      : []),
  ];
  const key = synthesizePatternKey(pattern, remaining, names);
  if (!key) return undefined;
  const child = isSchema(oldPatterns[pattern]) ? oldPatterns[pattern] : true;
  const value = generateMinimalValid(child, { dialect: ctx.baselineDialect, rootSchema: ctx.rawBaseline }) ?? "x";
  const minimal = generateMinimalValid(ctx.rawBaseline, { dialect: ctx.baselineDialect, rootSchema: ctx.rawBaseline });
  const witness = { ...(isRecord(minimal) ? minimal : {}), [key]: value };
  return witness;
}

function pickCertifiedWitness(ctx: Ctx, local: unknown, lifted: unknown): unknown | undefined {
  const candidates = [lifted, local].filter((value) => value !== undefined);
  for (const witness of candidates) {
    if (ctx.direction === "input" && certifyRoot(ctx, witness, "input")) {
      return witness;
    }
    if (ctx.direction === "output") {
      if (certifyRoot(ctx, witness, "output")) return witness;
      if (certifyRoot(ctx, witness, "output", "output-rejected")) return witness;
    }
  }
  return candidates[0];
}

function targetedWitnessFor(finding: Finding, ctx: Ctx): unknown | undefined {
  if (finding.code === "ADDITIONAL_PROPERTIES_NARROWED" || finding.code === "UNEVALUATED_PROPERTIES_NARROWED" || finding.code === "ADDITIONAL_PROPERTIES_CLOSED" || finding.code === "UNEVALUATED_PROPERTIES_CLOSED") {
    return extraPropertyWitness(ctx.rawBaseline, ctx.rawCandidate, ctx.baselineDialect);
  }
  if (finding.code === "OUTPUT_ADDITIONAL_PROPERTIES_OPENED" || finding.code === "UNEVALUATED_PROPERTIES_OPENED") {
    return extraPropertyWitness(ctx.rawCandidate, ctx.rawBaseline, ctx.candidateDialect);
  }
  if (finding.code === "REQUIRED_ADDED") {
    const omitted = omitFindingProperty(ctx.rawBaseline, finding.path, ctx);
    if (omitted !== undefined) return omitted;
    const samples = generateCandidatesFromSchema(ctx.rawBaseline, {
      dialect: ctx.baselineDialect,
      rootSchema: ctx.rawBaseline,
      maxSamples: 32,
    });
    for (const sample of samples) {
      if (certifyRoot(ctx, sample, "input")) return sample;
    }
  }
  if (finding.code === "OUTPUT_REQUIRED_REMOVED" || finding.code === "OUTPUT_REQUIRED_WEAKENED") {
    const omittedName = outputRequiredFieldName(finding);
    const omitted = omitFindingProperty(ctx.rawCandidate, finding.path, ctx, omittedName);
    if (omitted !== undefined && certifyRoot(ctx, omitted, "output")) return omitted;
    const samples = generateCandidatesFromSchema(ctx.rawCandidate, {
      dialect: ctx.candidateDialect,
      rootSchema: ctx.rawCandidate,
      maxSamples: 32,
    });
    for (const sample of samples) {
      if (!isRecord(sample) || !omittedName) continue;
      const next = { ...sample };
      delete next[omittedName];
      if (certifyRoot(ctx, next, "output")) return next;
    }
    if (omitted !== undefined) return omitted;
  }
  if (finding.code === "PROPERTY_REMOVED") {
    const included = includeRemovedProperty(ctx.rawBaseline, finding.path, ctx);
    if (included !== undefined) return included;
  }
  if (finding.code === "PATTERN_PROPERTIES_REMOVED" || finding.code === "PROPERTY_NOW_REJECTED") {
    const patterned = patternRemovedWitness(ctx, finding.path);
    if (patterned !== undefined) return patterned;
  }
  if (finding.code === "TYPE_NARROWED" || finding.code === "NOT_ADDED" || finding.code === "ONE_OF_OVERLAP" || finding.code === "SCHEMA_CONTRAVENTION") {
    const generated = generateCounterexample(ctx.rawBaseline, ctx.rawCandidate, {
      direction: ctx.direction,
      dialect: ctx.baselineDialect,
      findingCode: finding.code,
    });
    if (generated !== undefined) return generated;
  }
  return undefined;
}

function outputRequiredFieldName(finding: Finding): string | undefined {
  const match = /field "([^"]+)"/.exec(finding.message);
  if (match?.[1]) return match[1];
  const last = finding.path.split("/").pop()?.replaceAll("~1", "/").replaceAll("~0", "~");
  return last && last !== "required" ? last : undefined;
}

function outputViolatedWitness(ctx: Ctx, hint?: unknown): unknown | undefined {
  if (hint !== undefined && certifyRoot(ctx, hint, "output")) return hint;
  const generated =
    generateCounterexample(ctx.rawBaseline, ctx.rawCandidate, {
      direction: "output",
      dialect: ctx.baselineDialect,
    }) ??
    findOutputViolatedWitness(ctx.rawBaseline, ctx.rawCandidate, ctx.candidateDialect, 64);
  if (generated !== undefined && certifyRoot(ctx, generated, "output")) return generated;
  return undefined;
}

function omitFindingProperty(schema: Schema, path: string, ctx: Ctx, omittedOverride?: string): unknown | undefined {
  const relative = relativePath(path, ctx.rootPath);
  const omittedName = omittedOverride ?? path.split("/").pop()?.replaceAll("~1", "/").replaceAll("~0", "~");
  const dialect = ctx.direction === "output" ? ctx.candidateDialect : ctx.baselineDialect;
  const lifted = liftWitness(schema, schema, relative, undefined, dialect, ctx.direction === "output" ? "OUTPUT_REQUIRED_WEAKENED" : "REQUIRED_ADDED", ctx.direction);
  const repaired = repairOmittedObject(schema, lifted, ctx, omittedName);
  if (repaired !== undefined) return repaired;
  const minimal = generateMinimalValid(schema, { dialect, rootSchema: schema });
  if (!isRecord(minimal) && !isRecord(lifted)) return undefined;
  if (!omittedName || !isRecord(minimal)) return isRecord(lifted) || Array.isArray(lifted) ? lifted : undefined;
  const next = { ...minimal };
  delete next[omittedName];
  return repairOmittedObject(schema, next, ctx, omittedName) ?? next;
}

function repairOmittedObject(schema: Schema, value: unknown, ctx: Ctx, omittedName?: string): unknown | undefined {
  if (!isRecord(schema) || !isRecord(value)) return isRecord(value) || Array.isArray(value) ? value : undefined;
  const dialect = ctx.direction === "output" ? ctx.candidateDialect : ctx.baselineDialect;
  if (isValidAgainst(schema, value, dialect) === true) return value;
  const next = { ...value };
  const properties = isRecord(schema.properties) ? schema.properties : {};
  const minProperties = typeof schema.minProperties === "number" ? schema.minProperties : 0;
  for (const [name, child] of Object.entries(properties)) {
    if (name === omittedName || name in next) continue;
    if (Object.keys(next).length >= Math.max(minProperties, 1) && isValidAgainst(schema, next, dialect) === true) break;
    const filled = generateMinimalValid(isSchema(child) ? child : true, { dialect, rootSchema: schema });
    next[name] = filled ?? "a";
    if (isValidAgainst(schema, next, dialect) === true) return next;
  }
  return isValidAgainst(schema, next, dialect) === true ? next : value;
}

function includeRemovedProperty(schema: Schema, path: string, ctx: Ctx): unknown | undefined {
  const minimal = generateMinimalValid(schema, { dialect: ctx.baselineDialect, rootSchema: schema });
  const relative = relativePath(path, ctx.rootPath);
  const name = path.split("/").slice(-1)[0]?.replaceAll("~1", "/").replaceAll("~0", "~");
  if (!name) return minimal;
  const nested = nestedPropertySchema(schema, relative);
  const candidates: unknown[] = [];
  const synthesized = generateMinimalValid(nested ?? true, { dialect: ctx.baselineDialect, rootSchema: schema });
  if (synthesized !== undefined) candidates.push(synthesized);
  candidates.push("a", "", 1, 0, true, false, null, [], {}, { id: "a" });
  for (const value of candidates) {
    const lifted = liftWitness(schema, schema, relative, value, ctx.baselineDialect);
    if (lifted !== undefined && certifyRoot(ctx, lifted, "input")) {
      return lifted;
    }
    if (isRecord(minimal)) {
      const next = { ...minimal, [name]: value };
      if (certifyRoot(ctx, next, "input")) return next;
    }
  }
  const value = synthesized ?? "";
  const lifted = liftWitness(schema, schema, relative, value, ctx.baselineDialect);
  if (lifted !== undefined) return lifted;
  if (!isRecord(minimal)) return undefined;
  return { ...minimal, [name]: value };
}

function nestedPropertySchema(schema: Schema, relativePathValue: string): Schema | undefined {
  const parts = relativePathValue.split("/").filter((part) => part.length > 0);
  const propIndex = parts.lastIndexOf("properties");
  if (propIndex < 0 || !parts[propIndex + 1] || !isRecord(schema)) return undefined;
  let current: unknown = schema;
  for (let index = 0; index < parts.length; index += 1) {
    const part = parts[index];
    if (part === "properties") {
      const name = parts[index + 1];
      if (!name || !isRecord(current) || !isRecord(current.properties)) return undefined;
      current = current.properties[name];
      index += 1;
      continue;
    }
    if (!isRecord(current) || part === undefined || !(part in current)) return isSchema(current) ? current : undefined;
    current = current[part];
  }
  return isSchema(current) ? current : undefined;
}

function witnessDirection(ctx: Ctx, finding: Finding): NonNullable<Finding["witnessDirection"]> {
  if (ctx.direction === "input") return "input-rejected";
  if (finding.code === "OUTPUT_SCHEMA_REMOVED") {
    return "output-rejected";
  }
  return "output-violated";
}

function relativePath(path: string, rootPath: string): string {
  return path.startsWith(rootPath) ? path.slice(rootPath.length) : path;
}

function prepareSchema(schema: Schema, path: string): PreparedSchema {
  const issues: RefIssue[] = [];
  return { schema: flattenSchema(inlineSchema(schema, schema, [], path, issues, 0)), issues };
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
  if ((oldPrepared.issues.length > 0 || newPrepared.issues.length > 0) && defsChanged(oldRoot, newRoot)) {
    const witness = generateCounterexample(ctx.rawBaseline, ctx.rawCandidate, {
      direction: ctx.direction,
      dialect: ctx.baselineDialect,
    });
    if (witness !== undefined && ctx.direction === "input" && certifyRoot(ctx, witness, "input")) {
      push(ctx, "breaking", "SCHEMA_CONTRAVENTION", `${path}/$defs`, "A referenced definition changed and a certified witness distinguishes the schemas.");
      return;
    }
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
  if (!isObjectSchema(baseline) || !isObjectSchema(candidate)) return !sameJson(baseline, candidate);
  return (
    !sameJson(baseline.$defs, candidate.$defs) ||
    !sameJson(baseline.definitions, candidate.definitions) ||
    dynamicAnchorsChanged(baseline, candidate)
  );
}

function inlineSchema(
  schema: Schema,
  root: Schema,
  stack: string[],
  path: string,
  issues: RefIssue[],
  depth: number,
): Schema {
  if (depth > MAX_DEPTH) {
    issues.push({ path, message: "Schema nesting exceeded the depth limit while inlining refs." });
    return schema;
  }
  if (typeof schema === "boolean") return schema;
  if (!isObjectSchema(schema)) return schema;

  let current: Record<string, unknown> = { ...schema };
  if (typeof current.$dynamicRef === "string") {
    issues.push({
      path: `${path}/$dynamicRef`,
      message: `$dynamicRef ${current.$dynamicRef} is not inlined as a static $ref. Compatibility is certified only when the original schemas distinguish a witness.`,
    });
  }
  if (typeof current.$ref === "string") {
    const ref = current.$ref;
    const resolved = resolveLocalRef(ref, root, stack, false);
    if (!resolved.ok) {
      issues.push({ path: `${path}/$ref`, message: resolved.message });
    } else {
      const siblings = { ...current };
      delete siblings.$ref;
      const inlinedTarget = inlineSchema(resolved.schema, root, [...stack, ref], path, issues, depth + 1);
      const merged = mergeResolved(inlinedTarget, siblings);
      if (typeof merged === "boolean") return merged;
      current = merged;
    }
  } else if ("$ref" in current) {
    issues.push({ path: `${path}/$ref`, message: "$ref is not a string. Compatibility for composition is not proven automatically." });
  }

  return inlineChildren(current, root, stack, path, issues, depth);
}

function mergeResolved(target: Schema, siblings: Record<string, unknown>): Schema {
  const siblingKeys = Object.keys(siblings);
  if (siblingKeys.length === 0) return target;
  const assertionKeys = siblingKeys.filter((key) => !ANNOTATIONS.has(key) && key !== "$defs" && key !== "definitions");
  if (target === true) return { ...siblings };
  if (target === false) return false;
  if (!isRecord(target)) return { allOf: [target, siblings] };

  if (assertionKeys.length === 0) return { ...target, ...siblings };

  const merged: Record<string, unknown> = { ...target };
  let conflict = false;
  for (const key of siblingKeys) {
    if (key === "$defs" || key === "definitions") {
      merged[key] = siblings[key];
      continue;
    }
    if (!(key in merged) || ANNOTATIONS.has(key) || sameJson(merged[key], siblings[key])) {
      merged[key] = siblings[key];
      continue;
    }
    conflict = true;
  }
  if (!conflict) return merged;
  return { allOf: [target, siblings] };
}

function inlineChildren(
  schema: Record<string, unknown>,
  root: Schema,
  stack: string[],
  path: string,
  issues: RefIssue[],
  depth: number,
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...schema };

  for (const key of ["properties", "patternProperties", "dependentSchemas"] as const) {
    if (!isRecord(next[key])) continue;
    const group = asRecord(next[key]);
    const inlined: Record<string, unknown> = {};
    for (const [name, value] of Object.entries(group)) {
      inlined[name] = isSchema(value) ? inlineSchema(value, root, stack, `${path}/${key}/${escapePointer(name)}`, issues, depth + 1) : value;
    }
    next[key] = inlined;
  }

  for (const key of ["$defs", "definitions"] as const) {
    if (!isRecord(next[key])) continue;
    const defs = asRecord(next[key]);
    const inlinedDefs: Record<string, unknown> = {};
    for (const [name, value] of Object.entries(defs)) {
      inlinedDefs[name] = isSchema(value) ? inlineSchema(value, root, stack, `${path}/${key}/${escapePointer(name)}`, issues, depth + 1) : value;
    }
    next[key] = inlinedDefs;
  }

  for (const key of ["items", "prefixItems", "propertyNames", "contains", "unevaluatedItems", "additionalItems"] as const) {
    if (key in next) next[key] = inlineMaybeSchema(next[key], root, stack, `${path}/${key}`, issues, depth + 1);
  }
  if ("unevaluatedProperties" in next && next.unevaluatedProperties !== false) {
    next.unevaluatedProperties = inlineMaybeSchema(next.unevaluatedProperties, root, stack, `${path}/unevaluatedProperties`, issues, depth + 1);
  }
  if ("additionalProperties" in next && next.additionalProperties !== false) {
    next.additionalProperties = inlineMaybeSchema(next.additionalProperties, root, stack, `${path}/additionalProperties`, issues, depth + 1);
  }
  for (const key of ["not", "if", "then", "else"] as const) {
    if (key in next) next[key] = inlineMaybeSchema(next[key], root, stack, `${path}/${key}`, issues, depth + 1);
  }
  for (const key of ["anyOf", "oneOf", "allOf"] as const) {
    const branches = asArray(next[key]);
    if (!branches) continue;
    next[key] = branches.map((branch, index) => inlineMaybeSchema(branch, root, stack, `${path}/${key}/${index}`, issues, depth + 1));
  }
  return next;
}

function inlineMaybeSchema(
  value: unknown,
  root: Schema,
  stack: string[],
  path: string,
  issues: RefIssue[],
  depth: number,
): unknown {
  if (Array.isArray(value)) {
    return value.map((item, index) => inlineMaybeSchema(item, root, stack, `${path}/${index}`, issues, depth));
  }
  if (isSchema(value)) return inlineSchema(value, root, stack, path, issues, depth);
  return value;
}

function resolveLocalRef(
  ref: string,
  root: Schema,
  stack: string[],
  dynamic: boolean,
): { ok: true; schema: Schema } | { ok: false; message: string } {
  if (!ref.startsWith("#")) {
    return { ok: false, message: `$ref ${ref} is remote. Compatibility for composition is not proven automatically.` };
  }
  if (stack.includes(ref)) {
    return { ok: false, message: `$ref ${ref} is recursive. Compatibility for composition is not proven automatically.` };
  }
  const pointed = resolvePointer(root, ref) ?? resolveAnchor(root, ref);
  if (pointed !== undefined) {
    if (containsRef(pointed, ref) || refCycleFrom(pointed, root, [ref])) {
      return { ok: false, message: `$ref ${ref} is recursive. Compatibility for composition is not proven automatically.` };
    }
    return { ok: true, schema: pointed };
  }
  if (dynamic) {
    return {
      ok: false,
      message: `$dynamicRef ${ref} is not resolved as a static $ref. Compatibility for composition is not proven automatically.`,
    };
  }
  return { ok: false, message: `$ref ${ref} could not be resolved in this document.` };
}

function resolveAnchor(root: Schema, ref: string): Schema | undefined {
  if (!ref.startsWith("#") || ref === "#" || ref.startsWith("#/")) return undefined;
  return findAnchor(root, ref.slice(1));
}

function resolvePointer(root: Schema, ref: string): Schema | undefined {
  if (ref === "#" || ref === "#/") return root;
  if (!ref.startsWith("#/")) return undefined;
  const tokens = ref
    .slice(2)
    .split("/")
    .map((token) => decodePointer(token));
  let current: unknown = root;
  for (const token of tokens) {
    if (Array.isArray(current)) {
      const index = Number(token);
      if (!Number.isInteger(index) || index < 0 || index >= current.length) return undefined;
      current = current[index];
      continue;
    }
    if (!isRecord(current) || !(token in current)) return undefined;
    current = current[token];
  }
  return isSchema(current) ? current : undefined;
}

function findAnchor(schema: Schema, anchor: string, seen: WeakSet<object> = new WeakSet()): Schema | undefined {
  if (!isRecord(schema) || seen.has(schema)) return undefined;
  seen.add(schema);
  if (schema.$anchor === anchor || schema.$dynamicAnchor === anchor) return schema;
  for (const key of ["$defs", "definitions", "properties", "patternProperties", "dependentSchemas"] as const) {
    const group = schema[key];
    if (!isRecord(group)) continue;
    for (const child of Object.values(group)) {
      if (!isSchema(child)) continue;
      const found = findAnchor(child, anchor, seen);
      if (found) return found;
    }
  }
  if (isSchema(schema.items)) {
    const found = findAnchor(schema.items, anchor, seen);
    if (found) return found;
  }
  if (Array.isArray(schema.items)) {
    for (const item of schema.items) {
      if (!isSchema(item)) continue;
      const found = findAnchor(item, anchor, seen);
      if (found) return found;
    }
  }
  if (Array.isArray(schema.prefixItems)) {
    for (const item of schema.prefixItems) {
      if (!isSchema(item)) continue;
      const found = findAnchor(item, anchor, seen);
      if (found) return found;
    }
  }
  for (const key of [
    "additionalProperties",
    "unevaluatedProperties",
    "unevaluatedItems",
    "additionalItems",
    "contains",
    "propertyNames",
    "not",
    "if",
    "then",
    "else",
  ] as const) {
    if (!isSchema(schema[key])) continue;
    const found = findAnchor(schema[key], anchor, seen);
    if (found) return found;
  }
  for (const key of ["anyOf", "oneOf", "allOf"] as const) {
    const branches = asArray(schema[key]);
    if (!branches) continue;
    for (const branch of branches) {
      if (!isSchema(branch)) continue;
      const found = findAnchor(branch, anchor, seen);
      if (found) return found;
    }
  }
  return undefined;
}

function refCycleFrom(schema: Schema, root: Schema, stack: string[]): boolean {
  if (!isObjectSchema(schema) && typeof schema !== "boolean") return false;
  for (const ref of collectRefs(schema)) {
    if (stack.includes(ref)) return true;
    const target = resolvePointer(root, ref);
    if (target === undefined) continue;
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
    if (typeof node.$dynamicRef === "string") refs.push(node.$dynamicRef);
  });
  return refs;
}

function visitSchema(schema: Schema, visit: (node: Record<string, unknown>) => void): void {
  if (!isObjectSchema(schema)) return;
  visit(schema);
  for (const key of ["properties", "patternProperties", "$defs", "definitions", "dependentSchemas"] as const) {
    const group = asRecord(schema[key]);
    for (const value of Object.values(group)) {
      if (isSchema(value)) visitSchema(value, visit);
    }
  }
  if (isSchema(schema.items)) visitSchema(schema.items, visit);
  if (Array.isArray(schema.items)) {
    for (const item of schema.items) if (isSchema(item)) visitSchema(item, visit);
  }
  if (Array.isArray(schema.prefixItems)) {
    for (const item of schema.prefixItems) if (isSchema(item)) visitSchema(item, visit);
  }
  for (const key of ["propertyNames", "additionalProperties", "unevaluatedProperties", "unevaluatedItems", "contains", "additionalItems", "not", "if", "then", "else"] as const) {
    if (isSchema(schema[key])) visitSchema(schema[key], visit);
  }
  for (const key of ["anyOf", "oneOf", "allOf"] as const) {
    const branches = asArray(schema[key]);
    if (!branches) continue;
    for (const branch of branches) if (isSchema(branch)) visitSchema(branch, visit);
  }
}

function flattenSchema(schema: Schema): Schema {
  if (!isRecord(schema)) return schema;
  let current: Record<string, unknown> = { ...schema };
  current = normalizeConstEnum(current);
  if (Array.isArray(current.allOf) && current.allOf.length > 0) {
    const merged = mergeAllOfBranches(current);
    if (merged) current = normalizeConstEnum(merged);
  }
  return current;
}

function mergeAllOfBranches(schema: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!Array.isArray(schema.allOf)) return undefined;
  const merged: Record<string, unknown> = { ...schema };
  delete merged.allOf;
  const leftover: unknown[] = [];
  for (const branch of schema.allOf) {
    if (branch === true) continue;
    if (branch === false) return { not: true };
    if (!isRecord(branch)) return undefined;
    const flat = flattenSchema(branch);
    if (!isRecord(flat)) return undefined;
    for (const [key, value] of Object.entries(flat)) {
      if (ANNOTATIONS.has(key) || key === "$defs" || key === "definitions") {
        merged[key] = value;
        continue;
      }
      if (!(key in merged)) {
        merged[key] = value;
        continue;
      }
      const combined = mergeKeyword(key, merged[key], value);
      if (combined.ok) {
        merged[key] = combined.value;
        continue;
      }
      leftover.push({ [key]: merged[key] }, { [key]: value });
    }
  }
  if (leftover.length > 0) merged.allOf = leftover;
  return merged;
}

function mergeKeyword(
  key: string,
  existing: unknown,
  incoming: unknown,
): { ok: true; value: unknown } | { ok: false } {
  if (sameJson(existing, incoming)) return { ok: true, value: existing };
  if (key === "required" && Array.isArray(existing) && Array.isArray(incoming)) {
    return { ok: true, value: [...new Set([...asStringArray(existing), ...asStringArray(incoming)])] };
  }
  if ((key === "properties" || key === "patternProperties") && isRecord(existing) && isRecord(incoming)) {
    return { ok: true, value: mergeSchemaMaps(existing, incoming) };
  }
  if (key === "dependentRequired" && isRecord(existing) && isRecord(incoming)) {
    const merged: Record<string, string[]> = {};
    for (const name of new Set([...Object.keys(existing), ...Object.keys(incoming)])) {
      merged[name] = [...new Set([...asStringArray(existing[name]), ...asStringArray(incoming[name])])];
    }
    return { ok: true, value: merged };
  }
  if (key === "dependentSchemas" && isRecord(existing) && isRecord(incoming)) {
    const merged: Record<string, unknown> = { ...existing };
    for (const [name, value] of Object.entries(incoming)) {
      merged[name] = name in merged ? { allOf: [merged[name], value] } : value;
    }
    return { ok: true, value: merged };
  }
  if (
    (key === "minimum" ||
      key === "exclusiveMinimum" ||
      key === "minLength" ||
      key === "minItems" ||
      key === "minProperties" ||
      key === "minContains") &&
    typeof existing === "number" &&
    typeof incoming === "number"
  ) {
    return { ok: true, value: Math.max(existing, incoming) };
  }
  if (
    (key === "maximum" ||
      key === "exclusiveMaximum" ||
      key === "maxLength" ||
      key === "maxItems" ||
      key === "maxProperties" ||
      key === "maxContains") &&
    typeof existing === "number" &&
    typeof incoming === "number"
  ) {
    return { ok: true, value: Math.min(existing, incoming) };
  }
  if (key === "type") {
    const mergedType = intersectTypes(existing, incoming);
    if (mergedType !== undefined) return { ok: true, value: mergedType };
  }
  if (key === "enum" && Array.isArray(existing) && Array.isArray(incoming)) {
    return {
      ok: true,
      value: existing.filter((value) => incoming.some((item) => sameJson(item, value))),
    };
  }
  if (key === "uniqueItems") return { ok: true, value: existing === true || incoming === true };
  if (key === "additionalProperties" || key === "unevaluatedProperties" || key === "items" || key === "unevaluatedItems") {
    if (existing === false || incoming === false) return { ok: true, value: false };
    if (existing === true) return { ok: true, value: incoming };
    if (incoming === true) return { ok: true, value: existing };
    if (isSchema(existing) && isSchema(incoming)) return { ok: true, value: { allOf: [existing, incoming] } };
  }
  if (isSchema(existing) && isSchema(incoming)) {
    return { ok: true, value: flattenSchema({ allOf: [existing, incoming] }) };
  }
  return { ok: false };
}

function mergeSchemaMaps(existing: Record<string, unknown>, incoming: Record<string, unknown>): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...existing };
  for (const [name, value] of Object.entries(incoming)) {
    if (!(name in merged)) {
      merged[name] = value;
      continue;
    }
    merged[name] = flattenSchema({ allOf: [merged[name], value] });
  }
  return merged;
}

function intersectTypes(left: unknown, right: unknown): unknown | undefined {
  const leftSet = typeSet(left);
  const rightSet = typeSet(right);
  if (!leftSet || !rightSet) return undefined;
  const values = [...new Set([...leftSet, ...rightSet])].filter((type) => covers(leftSet, type) && covers(rightSet, type));
  if (leftSet.has("number") && rightSet.has("integer") && !values.includes("integer")) values.push("integer");
  if (leftSet.has("integer") && rightSet.has("number") && !values.includes("integer")) values.push("integer");
  if (values.length === 0) return undefined;
  return values.length === 1 ? values[0] : values;
}

function normalizeConstEnum(schema: Record<string, unknown>): Record<string, unknown> {
  const next = { ...schema };
  if (Array.isArray(next.enum) && next.enum.length === 1 && !("const" in next)) {
    next.const = next.enum[0];
  }
  if ("const" in next && !Array.isArray(next.enum)) {
    next.enum = [next.const];
  }
  return next;
}

function compositionEquivalent(baseline: Record<string, unknown>, candidate: Record<string, unknown>, ctx: Ctx): boolean {
  if (!validatorsAvailable(ctx.rawBaseline, ctx.rawCandidate, ctx.baselineDialect, ctx.candidateDialect)) return false;
  const left = generateSamples(baseline, ctx.baselineDialect);
  const right = generateSamples(candidate, ctx.candidateDialect);
  for (const key of ["anyOf", "oneOf", "allOf"] as const) {
    left.push(...branchPatternSamples(baseline, candidate, key));
    right.push(...branchPatternSamples(candidate, baseline, key));
  }
  left.push(...oneOfPatternIntersections(baseline, candidate));
  if (ctx.direction === "input") {
    return left.every(
      (sample) =>
        isValidAgainst(baseline, sample, ctx.baselineDialect) !== true ||
        isValidAgainst(candidate, sample, ctx.candidateDialect) === true,
    );
  }
  const oldStillGuaranteed = left.every(
    (sample) =>
      isValidAgainst(baseline, sample, ctx.baselineDialect) !== true ||
      isValidAgainst(candidate, sample, ctx.candidateDialect) === true,
  );
  const newStillReadable = right.every(
    (sample) =>
      isValidAgainst(candidate, sample, ctx.candidateDialect) !== true ||
      isValidAgainst(baseline, sample, ctx.baselineDialect) === true,
  );
  return oldStillGuaranteed && newStillReadable;
}

function generateSamples(schema: Schema, dialect: SchemaDialect): unknown[] {
  return [
    ...((schema && typeof schema === "object" ? generateCounterexamplePool(schema, dialect) : []) as unknown[]),
  ];
}

function generateCounterexamplePool(schema: Schema, dialect: SchemaDialect): unknown[] {
  const samples: unknown[] = [];
  const push = (value: unknown) => samples.push(value);
  const minimal = generateMinimalValid(schema, { dialect, rootSchema: schema, maxSamples: 16 });
  if (minimal !== undefined) push(minimal);
  const counter = generateCounterexample(schema, schema, { dialect, maxSamples: 24 });
  if (counter !== undefined) push(counter);
  if (isRecord(schema) && Array.isArray(schema.enum)) {
    for (const value of schema.enum) push(value);
  }
  if (isRecord(schema) && Array.isArray(schema.anyOf)) {
    for (const branch of schema.anyOf) {
      if (isSchema(branch)) samples.push(...generateCounterexamplePool(branch, dialect));
    }
  }
  if (isRecord(schema) && Array.isArray(schema.oneOf)) {
    for (const branch of schema.oneOf) {
      if (isSchema(branch)) samples.push(...generateCounterexamplePool(branch, dialect));
    }
  }
  return samples;
}

function suppressUncertifiedCompositionBreaks(
  ctx: Ctx,
  mark: number,
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
): void {
  if (!compositionEquivalent(baseline, candidate, ctx)) return;
  for (let index = ctx.findings.length - 1; index >= mark; index -= 1) {
    const finding = ctx.findings[index];
    if (finding?.severity === "breaking" && !patternWitnesses.has(finding)) ctx.findings.splice(index, 1);
  }
}

function oneOfOverlapWitness(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  ctx: Ctx,
): unknown | undefined {
  if (!Array.isArray(candidate.oneOf)) return undefined;
  const samples = [
    ...generateCounterexamplePool(baseline, ctx.baselineDialect),
    ...generateCounterexamplePool(candidate, ctx.candidateDialect),
    ...generateCandidatesFromSchema(baseline, { dialect: ctx.baselineDialect, rootSchema: baseline, maxSamples: 48 }),
    "abc",
    "ab",
    "abcd",
    "a",
    ...branchPatternSamples(baseline, candidate, "oneOf"),
    ...branchPatternSamples(candidate, baseline, "oneOf"),
    ...oneOfPatternIntersections(baseline, candidate),
  ];
  for (const sample of samples) {
    if (isValidAgainst(baseline, sample, ctx.baselineDialect) !== true) continue;
    const matches = candidate.oneOf.filter(
      (branch) => isSchema(branch) && isValidAgainst(branch, sample, ctx.candidateDialect) === true,
    ).length;
    if (matches !== 1) return sample;
  }
  return undefined;
}

function branchPatternSamples(
  from: Record<string, unknown>,
  to: Record<string, unknown>,
  key: "anyOf" | "oneOf" | "allOf",
): string[] {
  const patterns = (schema: Record<string, unknown>) =>
    (asArray(schema[key]) ?? []).flatMap((branch) =>
      isRecord(branch) && typeof branch.pattern === "string" ? [branch.pattern] : [],
    );
  const before = patterns(from);
  const after = patterns(to);
  const samples: string[] = [];
  for (const left of before.filter((pattern) => !after.includes(pattern)).slice(0, 4)) {
    for (const right of after.filter((pattern) => !before.includes(pattern)).slice(0, 4)) {
      const result = patternContainment(left, right);
      if (result.status === "not-subset") samples.push(result.witness);
    }
  }
  return samples;
}

function oneOfPatternIntersections(baseline: Record<string, unknown>, candidate: Record<string, unknown>): string[] {
  const patterns = (schema: Record<string, unknown>) =>
    (asArray(schema.oneOf) ?? []).map((branch) =>
      isRecord(branch) && typeof branch.pattern === "string" ? branch.pattern : undefined,
    );
  const before = new Set(patterns(baseline));
  const after = patterns(candidate);
  const samples: string[] = [];
  for (const changed of after.filter((pattern): pattern is string => pattern !== undefined && !before.has(pattern)).slice(0, 4)) {
    for (const sibling of after.filter((pattern): pattern is string => pattern !== undefined && pattern !== changed).slice(0, 8)) {
      const common = patternIntersection(changed, sibling);
      if (typeof common === "string") samples.push(common);
    }
  }
  return samples;
}

function extraSchema(schema: Record<string, unknown>): Schema {
  if (schema.additionalProperties === false) return false;
  if (isSchema(schema.additionalProperties) && schema.additionalProperties !== true) return schema.additionalProperties;
  // additionalProperties: true evaluates extra keys, so unevaluatedProperties: false
  // does not close them. Omitted additionalProperties leaves extras unevaluated, and
  // unevaluatedProperties: false still closes a flat object.
  if (schema.additionalProperties !== true && schema.unevaluatedProperties === false && isFlatObject(schema)) {
    return false;
  }
  if (isSchema(schema.unevaluatedProperties) && schema.unevaluatedProperties !== true && schema.unevaluatedProperties !== false) {
    return schema.unevaluatedProperties;
  }
  return true;
}

function extraClosed(schema: Record<string, unknown>): boolean {
  return extraSchema(schema) === false;
}

function flatClosedEquivalent(baseline: Record<string, unknown>, candidate: Record<string, unknown>): boolean {
  if (!isFlatObject(baseline) || !isFlatObject(candidate)) return false;
  return extraClosed(baseline) && extraClosed(candidate);
}

function isFlatObject(schema: Record<string, unknown>): boolean {
  return !("allOf" in schema) && !("anyOf" in schema) && !("oneOf" in schema) && !("if" in schema) && !("$ref" in schema);
}

function hasObjectKeywords(schema: Record<string, unknown>): boolean {
  return (
    "properties" in schema ||
    "required" in schema ||
    "additionalProperties" in schema ||
    "unevaluatedProperties" in schema ||
    "patternProperties" in schema ||
    "minProperties" in schema ||
    "maxProperties" in schema
  );
}

function draft04DependentRequired(schema: Record<string, unknown>): Record<string, string[]> | undefined {
  if (!isRecord(schema.dependencies)) return undefined;
  const mapped: Record<string, string[]> = {};
  for (const [key, value] of Object.entries(schema.dependencies)) {
    if (Array.isArray(value)) mapped[key] = asStringArray(value);
  }
  return Object.keys(mapped).length > 0 ? mapped : undefined;
}

function dynamicAnchorsChanged(baseline: Record<string, unknown>, candidate: Record<string, unknown>): boolean {
  return !sameJson(collectAnchors(baseline), collectAnchors(candidate));
}

function collectAnchors(schema: Schema): string[] {
  const anchors: string[] = [];
  visitSchema(schema, (node) => {
    if (typeof node.$dynamicAnchor === "string") anchors.push(node.$dynamicAnchor);
    if (typeof node.$anchor === "string") anchors.push(node.$anchor);
  });
  return anchors.sort();
}

function sortBranches(branches: unknown[]): unknown[] {
  return [...branches].sort((left, right) => canonicalKey(left).localeCompare(canonicalKey(right)));
}

function canonicalKey(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

function narrowingSeverity(ctx: Ctx): Severity {
  return ctx.direction === "input" ? "breaking" : "compatible";
}

function push(ctx: Ctx, severity: Severity, code: string, path: string, message: string, fix?: string): void {
  const finding: Finding = { severity, code, tool: ctx.tool, path, message };
  if (fix) finding.fix = fix;
  ctx.findings.push(finding);
}

function valuesAlreadyMatchTypes(schema: Record<string, unknown>, types: Set<string>): boolean {
  const values = valueSet(schema);
  if (!values || values.length === 0) return false;
  return values.every((value) => valueMatchesTypes(value, types));
}

function valueMatchesTypes(value: unknown, types: Set<string>): boolean {
  const actual = jsonTypeOf(value);
  if (types.has(actual)) return true;
  return actual === "integer" && types.has("number");
}

function jsonTypeOf(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number") return Number.isInteger(value) ? "integer" : "number";
  return typeof value;
}

function integerAwareBound(
  schema: Record<string, unknown>,
  dialect: SchemaDialect,
  kind: "min" | "max",
): ReturnType<typeof effectiveMinimum> {
  const bound = kind === "min" ? effectiveMinimum(schema, dialect) : effectiveMaximum(schema, dialect);
  if (!bound || !schemaIntegerValued(schema)) return bound;
  if (kind === "min") {
    const value = bound.inclusive ? Math.ceil(bound.value) : Math.floor(bound.value) + 1;
    return { value, inclusive: true, label: `>= ${value}` };
  }
  const value = bound.inclusive ? Math.floor(bound.value) : Math.ceil(bound.value) - 1;
  return { value, inclusive: true, label: `<= ${value}` };
}

function schemaIntegerValued(schema: Record<string, unknown>): boolean {
  if (schema.type === "integer") return true;
  if (Array.isArray(schema.type) && schema.type.includes("integer") && !schema.type.includes("number")) return true;
  return typeof schema.multipleOf === "number" && Number.isInteger(schema.multipleOf) && schema.multipleOf !== 0;
}

function arrayContainsDisjointFromItems(schema: Record<string, unknown>): boolean {
  if (!("contains" in schema)) return false;
  const minContains = typeof schema.minContains === "number" ? schema.minContains : 1;
  if (minContains <= 0) return false;
  const items = (schema.items ?? true) as Schema;
  const contains = schema.contains as Schema;
  if (isRecord(contains) && "const" in contains) {
    return isValidAgainst(items, contains.const, detectDialect(schema)) === false;
  }
  const itemTypes = typeSet(isRecord(items) ? items.type : undefined);
  const containsTypes = typeSet(isRecord(contains) ? contains.type : undefined);
  if (!itemTypes || !containsTypes) return false;
  return [...containsTypes].every((type) => !covers(itemTypes, type) && !(type === "number" && itemTypes.has("integer")));
}

function typeSet(value: unknown): Set<string> | null {
  if (typeof value === "string") return new Set([value]);
  if (Array.isArray(value) && value.every((item) => typeof item === "string")) return new Set(value);
  return null;
}

function covers(types: Set<string>, type: string): boolean {
  if (types.has(type)) return true;
  return type === "integer" && types.has("number");
}

function formatTypes(types: Set<string>): string {
  return [...types].sort().join(" | ");
}

function valueSet(schema: Record<string, unknown>): unknown[] | null {
  if ("const" in schema) return [schema.const];
  if (Array.isArray(schema.enum)) return schema.enum;
  return null;
}

function asArray(value: unknown): unknown[] | null {
  return Array.isArray(value) ? value : null;
}

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  return {};
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function asStringListMap(value: unknown): Record<string, string[]> | undefined {
  if (!isRecord(value)) return undefined;
  const mapped: Record<string, string[]> = {};
  for (const [key, entry] of Object.entries(value)) mapped[key] = asStringArray(entry);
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

function isUsableSchema(value: unknown): value is Schema {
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
