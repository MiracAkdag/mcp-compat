import { sortKeys } from "../canonical.js";
import { detectDialect, effectiveMaximum, effectiveMinimum, schemaAcceptsArrays, tupleView } from "./dialect.js";
import { isValidAgainst } from "./certify.js";
import type { Schema, SchemaDialect } from "../types.js";

export interface WitnessOptions {
  direction?: "input" | "output";
  dialect?: SchemaDialect;
  maxSamples?: number;
  rootSchema?: Schema;
  findingCode?: string;
  path?: string;
}

export interface SamplerOptions {
  maxSamples?: number;
  rootSchema?: Schema;
  dialect?: SchemaDialect;
}

const DEFAULT_SAMPLES = 48;
const EXTRA_KEY = "__mcp_compat_extra__";
const PATH_KEYWORDS = [
  "properties",
  "items",
  "prefixItems",
  "additionalProperties",
  "unevaluatedProperties",
  "anyOf",
  "oneOf",
  "allOf",
  "not",
  "then",
  "else",
  "if",
  "contains",
  "patternProperties",
  "dependentSchemas",
  "dependentRequired",
];

export function generateCounterexample(
  baseline: Schema,
  candidate: Schema,
  options: WitnessOptions = {},
): unknown | undefined {
  const direction = options.direction ?? "input";
  const dialect = options.dialect ?? detectDialect(baseline);
  const maxSamples = options.maxSamples ?? DEFAULT_SAMPLES;

  if (options.path) {
    const tokens = pointerTokens(options.path);
    if (tokens.length > 0) {
      const nested = nestedCounterexample(baseline, candidate, tokens, direction, dialect, options.findingCode);
      if (nested !== undefined) {
        const lifted = liftWitness(baseline, candidate, options.path, nested, dialect, options.findingCode, direction);
        if (distinguishes(baseline, candidate, lifted, direction, dialect, options.findingCode)) {
          return lifted;
        }
        if (distinguishes(baseline, candidate, nested, direction, dialect, options.findingCode)) {
          return nested;
        }
      }
    }
  }

  const targeted = targetedCounterexample(baseline, candidate, direction, dialect, options.findingCode);
  if (targeted !== undefined && distinguishes(baseline, candidate, targeted, direction, dialect, options.findingCode)) {
    return targeted;
  }

  const pool =
    direction === "input"
      ? generateCandidatesFromSchema(baseline, { maxSamples, rootSchema: baseline, dialect })
      : generateCandidatesFromSchema(candidate, { maxSamples, rootSchema: candidate, dialect });

  for (const sample of [...pool, ...UNIVERSAL_SAMPLES]) {
    if (distinguishes(baseline, candidate, sample, direction, dialect, options.findingCode)) return sample;
  }

  if (direction === "output" && outputRejectedFinding(options.findingCode)) {
    const oldPool = generateCandidatesFromSchema(baseline, { maxSamples, rootSchema: baseline, dialect });
    for (const sample of oldPool) {
      if (distinguishes(baseline, candidate, sample, direction, dialect, options.findingCode)) return sample;
    }
  }

  const synthesized =
    direction === "input" ? generateMinimalValid(baseline, { dialect, rootSchema: baseline }) : generateMinimalValid(candidate, { dialect, rootSchema: candidate });
  if (synthesized !== undefined && distinguishes(baseline, candidate, synthesized, direction, dialect, options.findingCode)) {
    return synthesized;
  }

  if (direction === "output" && !outputRejectedFinding(options.findingCode)) {
    return findOutputViolatedWitness(baseline, candidate, dialect, maxSamples);
  }

  return targeted;
}

export function generateCandidatesFromSchema(schema: Schema, options: SamplerOptions = {}): unknown[] {
  const maxSamples = options.maxSamples ?? DEFAULT_SAMPLES;
  const root = options.rootSchema ?? schema;
  const dialect = options.dialect ?? detectDialect(root);
  const out: unknown[] = [];
  const seen = new Set<string>();

  const push = (value: unknown): void => {
    if (out.length >= maxSamples) return;
    const key = stableKey(value);
    if (seen.has(key)) return;
    seen.add(key);
    out.push(value);
  };

  const synthesized = synthesizeValid(schema, root, dialect, 0, new Set());
  if (synthesized !== undefined) push(synthesized);
  collectSamples(schema, root, dialect, 0, new Set<string>(), push, maxSamples);
  return out;
}

export function generateMinimalValid(schema: Schema, options: SamplerOptions = {}): unknown | undefined {
  const dialect = options.dialect ?? detectDialect(options.rootSchema ?? schema);
  const root = options.rootSchema ?? schema;
  const synthesized = synthesizeValid(schema, root, dialect, 0, new Set());
  if (synthesized !== undefined && isValidAgainstDoc(schema, synthesized, dialect, root) === true) return synthesized;

  const samples = generateCandidatesFromSchema(schema, { ...options, dialect, maxSamples: options.maxSamples ?? 24 });
  for (const sample of samples) {
    if (isValidAgainstDoc(schema, sample, dialect, root) === true) return sample;
  }
  if (synthesized !== undefined && isValidAgainstDoc(schema, synthesized, dialect, root) !== false) return synthesized;
  return samples.find((sample) => isValidAgainstDoc(schema, sample, dialect, root) !== false);
}

export function liftWitness(
  baseline: Schema,
  candidate: Schema,
  path: string,
  localWitness: unknown,
  dialect?: SchemaDialect,
  findingCode?: string,
  direction?: "input" | "output",
): unknown {
  const resolved = dialect ?? detectDialect(baseline);
  const tokens = pointerTokens(path);
  if (tokens.length === 0) return localWitness;
  const output = direction === "output" || outputFindingCode(findingCode);

  if (findingCode === "REQUIRED_ADDED" || findingCode === "OUTPUT_REQUIRED_REMOVED" || findingCode === "OUTPUT_REQUIRED_WEAKENED") {
    const source = findingCode === "REQUIRED_ADDED" ? baseline : candidate;
    const skeleton = generateMinimalValid(source, { dialect: resolved, rootSchema: source }) ?? {};
    return omitAtPath(clone(skeleton), tokens, source, resolved);
  }

  if (isRecord(localWitness) && EXTRA_KEY in localWitness) return localWitness;
  if (isRootInstance(baseline, candidate, localWitness, resolved, output)) return localWitness;

  const primary = output ? candidate : baseline;
  const skeleton = generateMinimalValid(primary, { dialect: resolved, rootSchema: primary }) ?? {};
  const lifted = setAtPath(clone(skeleton), tokens, localWitness, primary, resolved, findingCode);
  const cleaned = stripClosedExtras(lifted, primary);
  if (output) {
    if (isValidAgainst(candidate, cleaned, resolved) === true && isValidAgainst(baseline, cleaned, resolved) === false) {
      return cleaned;
    }
    if (isValidAgainst(candidate, lifted, resolved) === true) return lifted;
  } else {
    if (isValidAgainst(baseline, cleaned, resolved) !== false) return cleaned;
    if (isValidAgainst(baseline, lifted, resolved) !== false) return lifted;
  }

  const fallback = output ? baseline : candidate;
  const fallbackSkeleton = generateMinimalValid(fallback, { dialect: resolved, rootSchema: fallback }) ?? skeleton;
  const fromFallback = stripClosedExtras(
    setAtPath(clone(fallbackSkeleton), tokens, localWitness, fallback, resolved, findingCode),
    fallback,
  );
  return fromFallback;
}

export function extraPropertyWitness(
  baseline: Schema,
  candidate: Schema,
  dialect?: SchemaDialect,
): Record<string, unknown> {
  const resolved = dialect ?? detectDialect(baseline);
  const base = generateMinimalValid(baseline, { dialect: resolved, rootSchema: baseline });
  const object = isRecord(base) ? { ...base } : {};
  const violating = extraValueDistinguishing(baseline, candidate, resolved);
  object[EXTRA_KEY] = violating;
  if (!("a" in object) && schemaHasProperty(baseline, "a")) object.a = "ok";
  if (!("a" in object) && looksLikeNamedObject(baseline)) object.a = "ok";
  return object;
}

function nestedCounterexample(
  baseline: Schema,
  candidate: Schema,
  tokens: string[],
  direction: "input" | "output",
  dialect: SchemaDialect,
  findingCode?: string,
): unknown | undefined {
  const oldNested = schemaAtTokens(baseline, tokens, dialect);
  const newNested = schemaAtTokens(candidate, tokens, dialect);
  if (oldNested === undefined && newNested === undefined) return undefined;
  const left = oldNested ?? true;
  const right = newNested ?? true;
  const targeted = targetedCounterexample(
    isRecord(left) || typeof left === "boolean" ? left : true,
    isRecord(right) || typeof right === "boolean" ? right : true,
    direction,
    dialect,
    findingCode,
  );
  if (targeted !== undefined) return targeted;
  const nestedOptions: WitnessOptions = { direction, dialect };
  if (findingCode !== undefined) nestedOptions.findingCode = findingCode;
  return generateCounterexample(left, right, nestedOptions);
}

function targetedCounterexample(
  baseline: Schema,
  candidate: Schema,
  direction: "input" | "output",
  dialect: SchemaDialect,
  findingCode?: string,
): unknown | undefined {
  if (baseline === true && candidate !== true) {
    return canonicalForRejected(candidate, dialect);
  }
  if (!isRecord(baseline) || !isRecord(candidate)) {
    if (candidate === false) return generateMinimalValid(baseline, { dialect, rootSchema: baseline });
    return undefined;
  }

  if (findingCode === "REQUIRED_ADDED" || newlyRequired(baseline, candidate).length > 0) {
    const missing = newlyRequired(baseline, candidate)[0];
    const minimal = generateMinimalValid(baseline, { dialect, rootSchema: baseline });
    if (isRecord(minimal) && missing) {
      const next = { ...minimal };
      delete next[missing];
      return next;
    }
  }

  if (findingCode === "OUTPUT_REQUIRED_REMOVED" || findingCode === "OUTPUT_REQUIRED_WEAKENED") {
    const dropped = droppedRequired(baseline, candidate)[0];
    const produced = generateMinimalValid(candidate, { dialect, rootSchema: candidate });
    if (isRecord(produced) && dropped) {
      const next = { ...produced };
      delete next[dropped];
      if (distinguishes(baseline, candidate, next, "output", dialect, findingCode)) return next;
      const repaired = repairOutputOmitted(candidate, next, dropped, dialect);
      if (repaired !== undefined) return repaired;
      return next;
    }
  }

  if (direction === "output" && !outputRejectedFinding(findingCode)) {
    const outputTargeted = outputTargetedCounterexample(baseline, candidate, dialect, findingCode);
    if (outputTargeted !== undefined) return outputTargeted;
  }

  const droppedEnum = droppedEnumValue(baseline, candidate);
  if (droppedEnum !== undefined) return droppedEnum;

  const typeWitness = removedTypeValue(baseline, candidate);
  if (typeWitness !== undefined) return typeWitness;

  const boundWitness = numericBoundaryWitness(baseline, candidate, dialect);
  if (boundWitness !== undefined) return boundWitness;

  const lengthWitness = stringLengthWitness(baseline, candidate);
  if (lengthWitness !== undefined) return lengthWitness;

  const extra = additionalPropertiesWitness(baseline, candidate, dialect);
  if (extra !== undefined && direction === "input") return extra;
  if (extra !== undefined && direction === "output") return extra;

  const patterned = patternPropertiesWitness(baseline, candidate, dialect);
  if (patterned !== undefined) return patterned;

  const names = propertyNamesWitness(baseline, candidate, dialect);
  if (names !== undefined) return names;

  const oneOfWitness = oneOfOverlapWitness(baseline, candidate, dialect);
  if (oneOfWitness !== undefined) return oneOfWitness;

  const unique = uniqueItemsWitness(baseline, candidate, dialect);
  if (unique !== undefined) return unique;

  const multiple = multipleOfWitness(baseline, candidate, dialect);
  if (multiple !== undefined) return multiple;

  const props = propertyCountWitness(baseline, candidate, dialect);
  if (props !== undefined) return props;

  const contains = containsWitness(baseline, candidate, dialect);
  if (contains !== undefined) return contains;

  const conditional = conditionalWitness(baseline, candidate, dialect);
  if (conditional !== undefined) return conditional;

  const tuple = tupleWitness(baseline, candidate, dialect);
  if (tuple !== undefined) return tuple;

  return undefined;
}

function collectSamples(
  schema: Schema,
  root: Schema,
  dialect: SchemaDialect,
  depth: number,
  seenRefs: Set<string>,
  push: (value: unknown) => void,
  maxSamples: number,
): void {
  if (depth > 12) return;
  if (schema === true) {
    for (const value of UNIVERSAL_SAMPLES) push(value);
    return;
  }
  if (schema === false) return;
  if (!isRecord(schema)) return;

  if (typeof schema.$ref === "string") {
    const resolved = resolveLocal(schema.$ref, root, seenRefs);
    if (resolved !== undefined) {
      const siblings = { ...schema };
      delete siblings.$ref;
      collectSamples(resolved, root, dialect, depth + 1, seenRefs, push, maxSamples);
      if (Object.keys(siblings).some((key) => !ANNOTATION_KEYS.has(key))) {
        collectSamples({ allOf: [resolved, siblings] }, root, dialect, depth + 1, seenRefs, push, maxSamples);
      }
      return;
    }
  }
  if (typeof schema.$dynamicRef === "string") {
    // Do not treat $dynamicRef as a static $ref while sampling; certification uses the original schema.
  }

  if ("const" in schema) {
    push(clone(schema.const));
    return;
  }
  if (Array.isArray(schema.enum)) {
    for (const value of schema.enum) push(clone(value));
    return;
  }

  if (Array.isArray(schema.allOf) && schema.allOf.length > 0) {
    const merged = mergeAllOf(schema);
    if (merged) collectSamples(merged, root, dialect, depth + 1, seenRefs, push, maxSamples);
    for (const branch of schema.allOf) {
      if (isSchema(branch)) collectSamples(branch, root, dialect, depth + 1, seenRefs, push, maxSamples);
    }
  }

  if (Array.isArray(schema.anyOf)) {
    for (const branch of schema.anyOf) {
      if (isSchema(branch)) collectSamples(branch, root, dialect, depth + 1, seenRefs, push, maxSamples);
    }
  }
  if (Array.isArray(schema.oneOf)) {
    for (const branch of schema.oneOf) {
      if (isSchema(branch)) collectSamples(branch, root, dialect, depth + 1, seenRefs, push, maxSamples);
    }
  }

  if (isSchema(schema.if) || isSchema(schema.then) || isSchema(schema.else)) {
    if (isSchema(schema.then)) collectSamples(intersect(schema, schema.then), root, dialect, depth + 1, seenRefs, push, maxSamples);
    if (isSchema(schema.else)) collectSamples(intersect(schema, schema.else), root, dialect, depth + 1, seenRefs, push, maxSamples);
    if (isSchema(schema.if)) collectSamples(schema.if, root, dialect, depth + 1, seenRefs, push, maxSamples);
  }

  const types = typeList(schema);
  const wanted = types.length > 0 ? types : inferTypes(schema);

  if (wanted.includes("object") || wanted.length === 0 || "not" in schema) {
    for (const object of objectSamples(schema, root, dialect, depth, seenRefs, maxSamples)) push(object);
  }
  if ((wanted.includes("array") || schemaAcceptsArrays(schema)) && (wanted.includes("array") || wanted.length === 0 || "items" in schema || "prefixItems" in schema)) {
    for (const array of arraySamples(schema, root, dialect, depth, seenRefs)) push(array);
  }
  if (wanted.includes("string") || wanted.length === 0) {
    for (const value of stringSamples(schema)) push(value);
  }
  if (wanted.includes("integer") || wanted.includes("number") || wanted.length === 0) {
    for (const value of numberSamples(schema, dialect, wanted.includes("integer") && !wanted.includes("number"))) {
      push(value);
    }
  }
  if (wanted.includes("boolean") || wanted.length === 0) {
    push(true);
    push(false);
  }
  if (wanted.includes("null")) push(null);

  if ("not" in schema && isSchema(schema.not)) {
    for (const value of [...UNIVERSAL_SAMPLES, "ok", 2, { id: "a" }, ["a"]]) {
      if (isValidAgainst(schema.not, value, dialect) === false) push(value);
    }
  }
}

function objectSamples(
  schema: Record<string, unknown>,
  root: Schema,
  dialect: SchemaDialect,
  depth: number,
  seenRefs: Set<string>,
  maxSamples: number,
): Record<string, unknown>[] {
  const properties = isRecord(schema.properties) ? schema.properties : {};
  const required = Array.isArray(schema.required) ? schema.required.filter((item): item is string => typeof item === "string") : [];
  const names = [...new Set([...required, ...Object.keys(properties)])];
  const synthesized = synthesizeObject(schema, root, dialect, depth, seenRefs);
  const base: Record<string, unknown> = synthesized ? { ...synthesized } : {};

  if (!synthesized) {
    for (const name of required) {
      const child = isSchema(properties[name]) ? properties[name] : true;
      base[name] = validChildValue(child, root, dialect, depth + 1, seenRefs);
    }
    applyObjectDependencies(base, schema, root, dialect, depth, seenRefs);
  }

  const objects: Record<string, unknown>[] = [{ ...base }];

  const optional = names.filter((name) => !required.includes(name));
  for (const name of optional) {
    const child = isSchema(properties[name]) ? properties[name] : true;
    for (const variant of childVariants(child, root, dialect, depth + 1, seenRefs)) {
      const next = { ...base, [name]: variant };
      applyObjectDependencies(next, schema, root, dialect, depth, seenRefs);
      objects.push(next);
    }
  }
  if (optional.length > 1) {
    const allOptional: Record<string, unknown> = { ...base };
    for (const name of optional) {
      const child = isSchema(properties[name]) ? properties[name] : true;
      allOptional[name] = validChildValue(child, root, dialect, depth + 1, seenRefs);
    }
    applyObjectDependencies(allOptional, schema, root, dialect, depth, seenRefs);
    objects.push(allOptional);
  }
  for (const name of names) {
    const isolated: Record<string, unknown> = {};
    for (const requiredName of required) {
      if (requiredName === name) continue;
      isolated[requiredName] = validChildValue(isSchema(properties[requiredName]) ? properties[requiredName] : true, root, dialect, depth + 1, seenRefs);
    }
    isolated[name] = validChildValue(isSchema(properties[name]) ? properties[name] : true, root, dialect, depth + 1, seenRefs);
    applyObjectDependencies(isolated, schema, root, dialect, depth, seenRefs);
    objects.push(isolated);
  }
  for (const name of required) {
    const child = isSchema(properties[name]) ? properties[name] : true;
    for (const variant of childVariants(child, root, dialect, depth + 1, seenRefs)) {
      const next = { ...base, [name]: variant };
      applyObjectDependencies(next, schema, root, dialect, depth, seenRefs);
      objects.push(next);
    }
  }
  for (const branch of [...(Array.isArray(schema.oneOf) ? schema.oneOf : []), ...(Array.isArray(schema.anyOf) ? schema.anyOf : [])]) {
    if (!isRecord(branch)) continue;
    const branchRequired = Array.isArray(branch.required)
      ? branch.required.filter((item): item is string => typeof item === "string")
      : [];
    if (branchRequired.length === 0) continue;
    const next = { ...base };
    for (const name of branchRequired) {
      const child = isSchema(properties[name]) ? properties[name] : true;
      next[name] = validChildValue(child, root, dialect, depth + 1, seenRefs);
    }
    applyObjectDependencies(next, schema, root, dialect, depth, seenRefs);
    objects.push(next);
  }

  if (schema.additionalProperties !== false && schema.unevaluatedProperties !== false) {
    objects.push({ ...base, [EXTRA_KEY]: extraValueRejectedBy(schema) === 1 ? "x" : 1 });
    objects.push({ ...base, [EXTRA_KEY]: 1 });
  }

  for (const object of patternPropertySamples(schema, root, dialect, depth, seenRefs, base)) {
    objects.push(object);
  }
  for (const object of propertyNameSamples(schema, root, dialect, depth, seenRefs, base)) {
    objects.push(object);
  }

  if (typeof schema.minProperties === "number" && schema.minProperties > Object.keys(base).length) {
    const filled = { ...base };
    for (let i = Object.keys(filled).length; i < schema.minProperties; i += 1) {
      filled[`p${i}`] = 1;
    }
    objects.push(filled);
  }

  return objects.slice(0, maxSamples);
}

function arraySamples(
  schema: Record<string, unknown>,
  root: Schema,
  dialect: SchemaDialect,
  depth: number,
  seenRefs: Set<string>,
): unknown[][] {
  const view = tupleView(schema, dialect);
  const arrays: unknown[][] = [];
  const minItems = typeof schema.minItems === "number" ? schema.minItems : 0;
  const maxItems = typeof schema.maxItems === "number" ? schema.maxItems : Math.max(minItems, view.prefix.length, 2);
  const unique = schema.uniqueItems === true;

  const item = validChildValue(view.rest, root, dialect, depth + 1, seenRefs);
  const alt = alternateChildValue(view.rest, root, dialect, depth + 1, seenRefs, item);

  const synthesized = synthesizeArray(schema, root, dialect, depth, seenRefs);
  if (synthesized) arrays.push(synthesized);

  if (minItems === 0) arrays.push([]);

  if (view.tuple) {
    const tuple: unknown[] = [];
    for (const slot of view.prefix) {
      tuple.push(validChildValue(slot, root, dialect, depth + 1, seenRefs));
    }
    arrays.push(tuple);
    arrays.push([...tuple, item]);
  } else {
    arrays.push([item]);
    arrays.push(unique ? [item, alt] : [item, item]);
    if (stableKey(alt) !== stableKey(item)) arrays.push([item, alt]);
  }

  if (minItems > 0) {
    arrays.push(fillArray(minItems, view, root, dialect, depth, seenRefs, unique));
  }
  if (maxItems >= 0) {
    arrays.push(fillArray(maxItems + 1, view, root, dialect, depth, seenRefs, false));
  }
  if (unique) {
    arrays.push([item, item]);
  }
  if (isSchema(schema.contains)) {
    const containsValue = validChildValue(schema.contains, root, dialect, depth + 1, seenRefs);
    arrays.push(minItems > 1 ? [...fillArray(minItems - 1, view, root, dialect, depth, seenRefs, unique), containsValue] : [containsValue]);
    arrays.push([item]);
  }
  return arrays;
}

function fillArray(
  length: number,
  view: ReturnType<typeof tupleView>,
  root: Schema,
  dialect: SchemaDialect,
  depth: number,
  seenRefs: Set<string>,
  unique: boolean,
): unknown[] {
  const filled: unknown[] = [];
  for (let index = 0; index < length; index += 1) {
    const slot = index < view.prefix.length ? view.prefix[index] ?? view.rest : view.rest;
    let value = validChildValue(slot, root, dialect, depth + 1, seenRefs);
    if (value === "" && isValidAgainst(slot, "a", dialect) === true) value = "a";
    if (unique) {
      let bump = 0;
      while (filled.some((item) => stableKey(item) === stableKey(value)) && bump < 8) {
        value = alternateChildValue(slot, root, dialect, depth + 1, seenRefs, value, bump + 1);
        bump += 1;
      }
    }
    filled.push(value);
  }
  return filled;
}

function stringSamples(schema: Record<string, unknown>): string[] {
  const min = typeof schema.minLength === "number" ? schema.minLength : 0;
  const max = typeof schema.maxLength === "number" ? schema.maxLength : Math.max(min, 3);
  const values = new Set<string>();
  const preferred = synthesizeString(schema);
  if (preferred !== undefined) values.add(preferred);
  values.add("a".repeat(Math.max(min, 0)));
  values.add("a".repeat(Math.max(min + 1, 1)));
  values.add("a".repeat(Math.max(max, 0)));
  values.add("a".repeat(Math.max(max + 1, 0)));
  for (const extra of ["", "a", "ab", "abc", "ok", "markdown", "plain", "aaa"]) values.add(extra);
  if (typeof schema.format === "string") {
    values.add(formatExample(schema.format));
    values.add("not-a-format");
  }
  if (typeof schema.pattern === "string") {
    values.add("x");
    values.add("abc");
    const patterned = stringMatchingPattern(schema.pattern, min, max);
    if (patterned !== undefined) values.add(patterned);
  }
  return [...values];
}

function numberSamples(schema: Record<string, unknown>, dialect: SchemaDialect, integersOnly: boolean): number[] {
  const values = new Set<number>(integersOnly ? [0, 1, -1, 2, 5, 10, 50] : [0, 1, -1, 0.5, 1.5, 5, 10, 50]);
  const synthesized = synthesizeNumber(schema, dialect, integersOnly);
  if (synthesized !== undefined) values.add(synthesized);
  const min = effectiveMinimum(schema, dialect);
  const max = effectiveMaximum(schema, dialect);
  if (min) {
    values.add(min.value);
    values.add(min.inclusive ? min.value : min.value + (integersOnly ? 1 : 0.5));
    values.add(min.value - (integersOnly ? 1 : 0.5));
    if (!min.inclusive) values.add(min.value + 1);
  }
  if (max) {
    values.add(max.value);
    values.add(max.inclusive ? max.value : max.value - (integersOnly ? 1 : 0.5));
    values.add(max.value + (integersOnly ? 1 : 0.5));
  }
  if (min && max) {
    values.add((min.value + max.value) / 2);
  }
  if (typeof schema.multipleOf === "number" && schema.multipleOf !== 0) {
    values.add(schema.multipleOf);
    values.add(schema.multipleOf * 2);
    values.add(schema.multipleOf + 1);
    values.add(0);
  }
  return [...values];
}

function synthesizeValid(
  schema: Schema,
  root: Schema,
  dialect: SchemaDialect,
  depth: number,
  seenRefs: Set<string>,
): unknown | undefined {
  if (depth > 12) return undefined;
  if (schema === true) return "a";
  if (schema === false) return undefined;
  if (!isRecord(schema)) return undefined;

  if (typeof schema.$ref === "string") {
    const resolved = resolveLocal(schema.$ref, root, seenRefs);
    if (resolved !== undefined) return synthesizeValid(resolved, root, dialect, depth + 1, seenRefs);
  }
  if (typeof schema.$dynamicRef === "string") {
    // Leave $dynamicRef unresolved here so synthesized values are checked against the original schema.
  }

  if ("const" in schema) return clone(schema.const);
  if (Array.isArray(schema.enum) && schema.enum.length > 0) return clone(schema.enum[0]);

  if (Array.isArray(schema.allOf) && schema.allOf.length > 0) {
    const merged = mergeAllOf(schema);
    if (merged) {
      const value = synthesizeValid(merged, root, dialect, depth + 1, seenRefs);
      if (value !== undefined && isValidAgainstDoc(schema, value, dialect, root) === true) return value;
    }
  }

  for (const key of ["oneOf", "anyOf"] as const) {
    const branches = schema[key];
    if (!Array.isArray(branches)) continue;
    for (const branch of branches) {
      if (!isSchema(branch)) continue;
      const value = synthesizeValid(intersect(schemaWithout(schema, key), branch), root, dialect, depth + 1, seenRefs);
      if (value !== undefined && isValidAgainstDoc(schema, value, dialect, root) === true) return value;
    }
  }

  const types = typeList(schema);
  const wanted = types.length > 0 ? types : inferTypes(schema);

  if (wanted.includes("object") || (wanted.length === 0 && looksLikeObjectSchema(schema))) {
    const object = synthesizeObject(schema, root, dialect, depth, seenRefs);
    if (object && isValidAgainstDoc(schema, object, dialect, root) !== false) return object;
  }
  if (wanted.includes("array") || schema.items !== undefined || schema.prefixItems !== undefined || schema.minItems !== undefined) {
    const array = synthesizeArray(schema, root, dialect, depth, seenRefs);
    if (array && isValidAgainstDoc(schema, array, dialect, root) !== false) return array;
  }
  if (wanted.includes("string") || schema.minLength !== undefined || schema.pattern !== undefined || schema.format !== undefined) {
    const text = synthesizeString(schema);
    if (text !== undefined && isValidAgainstDoc(schema, text, dialect, root) !== false) return text;
  }
  if (wanted.includes("integer") || wanted.includes("number") || schema.minimum !== undefined || schema.multipleOf !== undefined) {
    const numeric = synthesizeNumber(schema, dialect, wanted.includes("integer") && !wanted.includes("number"));
    if (numeric !== undefined && isValidAgainstDoc(schema, numeric, dialect, root) !== false) return numeric;
  }
  if (wanted.includes("boolean")) return true;
  if (wanted.includes("null")) return null;

  if (isSchema(schema.if) || isSchema(schema.then) || isSchema(schema.else)) {
    const probe = looksLikeObjectSchema(schema) ? synthesizeObject(schema, root, dialect, depth, seenRefs) ?? {} : true;
    const ifSchema: Schema = isSchema(schema.if) ? schema.if : true;
    const branch = isValidAgainstDoc(ifSchema, probe, dialect, root) === true ? schema.then : schema.else;
    if (isSchema(branch)) {
      const value = synthesizeValid(intersect(schemaWithout(schema, "if"), branch), root, dialect, depth + 1, seenRefs);
      if (value !== undefined) return value;
    }
  }

  if ("not" in schema) {
    for (const value of ["a", "ok", 1, 0, true, false, {}, { id: "a" }, [], ["a"], ...UNIVERSAL_SAMPLES]) {
      if (isValidAgainstDoc(schema, value, dialect, root) === true) return value;
    }
  }

  return undefined;
}

function synthesizeObject(
  schema: Record<string, unknown>,
  root: Schema,
  dialect: SchemaDialect,
  depth: number,
  seenRefs: Set<string>,
): Record<string, unknown> | undefined {
  const properties = isRecord(schema.properties) ? schema.properties : {};
  const required = stringList(schema.required);
  const object: Record<string, unknown> = {};
  for (const name of required) {
    const child = isSchema(properties[name]) ? properties[name] : true;
    object[name] = validChildValue(child, root, dialect, depth + 1, seenRefs);
  }
  applyObjectDependencies(object, schema, root, dialect, depth, seenRefs);
  if (typeof schema.minProperties === "number") {
    const optional = Object.keys(properties).filter((name) => !(name in object));
    for (const name of optional) {
      if (Object.keys(object).length >= schema.minProperties) break;
      object[name] = validChildValue(isSchema(properties[name]) ? properties[name] : true, root, dialect, depth + 1, seenRefs);
    }
    for (let i = Object.keys(object).length; i < schema.minProperties; i += 1) {
      if (schema.additionalProperties === false || schema.unevaluatedProperties === false) break;
      object[`p${i}`] = schema.additionalProperties && isRecord(schema.additionalProperties) ? validChildValue(schema.additionalProperties, root, dialect, depth + 1, seenRefs) : 1;
    }
  }
  applyConditionals(object, schema, root, dialect, depth, seenRefs);
  return object;
}

function synthesizeArray(
  schema: Record<string, unknown>,
  root: Schema,
  dialect: SchemaDialect,
  depth: number,
  seenRefs: Set<string>,
): unknown[] | undefined {
  const view = tupleView(schema, dialect);
  const minItems = typeof schema.minItems === "number" ? schema.minItems : 0;
  const length = Math.max(minItems, view.tuple ? view.prefix.length : 0);
  const unique = schema.uniqueItems === true;
  const array = fillArray(length, view, root, dialect, depth, seenRefs, unique);
  if (isSchema(schema.contains)) {
    const containsValue = validChildValue(schema.contains, root, dialect, depth + 1, seenRefs);
    const minContains = typeof schema.minContains === "number" ? schema.minContains : 1;
    let matched = array.filter((item) => isValidAgainstDoc(schema.contains as Schema, item, dialect, root) === true).length;
    while (matched < minContains) {
      array.push(containsValue);
      matched += 1;
    }
  }
  return array;
}

function synthesizeString(schema: Record<string, unknown>): string | undefined {
  const min = typeof schema.minLength === "number" ? schema.minLength : 0;
  const max = typeof schema.maxLength === "number" ? schema.maxLength : undefined;
  if (typeof schema.format === "string") {
    const formatted = formatExample(schema.format);
    if (formatted.length >= min && (max === undefined || formatted.length <= max) && matchesPattern(schema, formatted)) {
      return formatted;
    }
  }
  if (typeof schema.pattern === "string") {
    const patterned = stringMatchingPattern(schema.pattern, min, max ?? Math.max(min, 8));
    if (patterned !== undefined) return patterned;
  }
  let value = "a".repeat(Math.max(min, 0));
  if (max !== undefined && value.length > max) value = value.slice(0, max);
  if (value.length < min) value = "a".repeat(min);
  return value;
}

function synthesizeNumber(schema: Record<string, unknown>, dialect: SchemaDialect, integersOnly: boolean): number | undefined {
  const min = effectiveMinimum(schema, dialect);
  const max = effectiveMaximum(schema, dialect);
  let value = 0;
  if (min) value = min.inclusive ? min.value : min.value + (integersOnly ? 1 : 0.5);
  if (max && (min ? value > max.value || (!max.inclusive && value >= max.value) : false)) {
    value = max.inclusive ? max.value : max.value - (integersOnly ? 1 : 0.5);
  }
  if (!min && max && value > max.value) value = max.inclusive ? max.value : max.value - (integersOnly ? 1 : 0.5);
  if (typeof schema.multipleOf === "number" && schema.multipleOf !== 0) {
    const step = schema.multipleOf;
    value = Math.ceil(value / step) * step;
    if (integersOnly) value = Math.round(value);
    if (min && (min.inclusive ? value < min.value : value <= min.value)) value += step;
    if (max && (max.inclusive ? value > max.value : value >= max.value)) value -= step;
  } else if (integersOnly) {
    value = Math.ceil(value);
    if (min && !min.inclusive && value <= min.value) value = Math.floor(min.value) + 1;
  }
  return value;
}

function applyObjectDependencies(
  object: Record<string, unknown>,
  schema: Record<string, unknown>,
  root: Schema,
  dialect: SchemaDialect,
  depth: number,
  seenRefs: Set<string>,
): void {
  const properties = isRecord(schema.properties) ? schema.properties : {};
  for (let pass = 0; pass < 6; pass += 1) {
    let changed = false;
    const dependentRequired = isRecord(schema.dependentRequired) ? schema.dependentRequired : draft04DependentRequired(schema);
    if (dependentRequired) {
      for (const [trigger, names] of Object.entries(dependentRequired)) {
        if (!(trigger in object)) continue;
        for (const name of stringList(names)) {
          if (name in object) continue;
          object[name] = validChildValue(isSchema(properties[name]) ? properties[name] : true, root, dialect, depth + 1, seenRefs);
          changed = true;
        }
      }
    }
    if (isRecord(schema.dependentSchemas)) {
      for (const [trigger, dep] of Object.entries(schema.dependentSchemas)) {
        if (!(trigger in object) || !isSchema(dep)) continue;
        const resolved = isRecord(dep) && typeof dep.$ref === "string" ? resolveLocal(dep.$ref, root, new Set(seenRefs)) ?? dep : dep;
        if (!isRecord(resolved)) continue;
        for (const name of stringList(resolved.required)) {
          if (name in object) continue;
          const child = isRecord(resolved.properties) && isSchema(resolved.properties[name])
            ? resolved.properties[name]
            : isSchema(properties[name])
              ? properties[name]
              : true;
          object[name] = validChildValue(child, root, dialect, depth + 1, seenRefs);
          changed = true;
        }
        if (isRecord(resolved.properties)) {
          for (const [name, child] of Object.entries(resolved.properties)) {
            if (!(name in object) || !isSchema(child)) continue;
            if (isValidAgainstDoc(child, object[name], dialect, root) === true) continue;
            object[name] = validChildValue(child, root, dialect, depth + 1, seenRefs);
            changed = true;
          }
        }
        if (isValidAgainstDoc(resolved, object, dialect, root) === false) {
          const filled = synthesizeValid(resolved, root, dialect, depth + 1, new Set(seenRefs));
          if (isRecord(filled)) {
            for (const [name, value] of Object.entries(filled)) {
              if (!(name in object)) {
                object[name] = value;
                changed = true;
              }
            }
          }
        }
      }
    }
    if (!changed) break;
  }
}

function applyConditionals(
  object: Record<string, unknown>,
  schema: Record<string, unknown>,
  root: Schema,
  dialect: SchemaDialect,
  depth: number,
  seenRefs: Set<string>,
): void {
  if (!isSchema(schema.if)) return;
    const matched = isValidAgainstDoc(schema.if, object, dialect, root) === true;
  const branch = matched ? schema.then : schema.else;
  if (!isRecord(branch)) return;
  for (const name of stringList(branch.required)) {
    if (name in object) continue;
    const properties = isRecord(schema.properties) ? schema.properties : {};
    const child = isRecord(branch.properties) && isSchema(branch.properties[name])
      ? branch.properties[name]
      : isSchema(properties[name])
        ? properties[name]
        : true;
    object[name] = validChildValue(child, root, dialect, depth + 1, seenRefs);
  }
}

function validChildValue(schema: Schema, root: Schema, dialect: SchemaDialect, depth: number, seenRefs: Set<string>): unknown {
  const synthesized = synthesizeValid(schema, root, dialect, depth, new Set(seenRefs));
  if (synthesized !== undefined && isValidAgainstDoc(schema, synthesized, dialect, root) === true) return synthesized;
  const samples: unknown[] = [];
  collectSamples(schema, root, dialect, depth, new Set(seenRefs), (value) => samples.push(value), 8);
  for (const sample of samples) {
    if (isValidAgainstDoc(schema, sample, dialect, root) === true) return sample;
  }
  return synthesized ?? fallbackValue(schema);
}

function childVariants(
  schema: Schema,
  root: Schema,
  dialect: SchemaDialect,
  depth: number,
  seenRefs: Set<string>,
): unknown[] {
  const out: unknown[] = [];
  const seen = new Set<string>();
  const push = (value: unknown): void => {
    const key = stableKey(value);
    if (seen.has(key)) return;
    if (isValidAgainstDoc(schema, value, dialect, root) !== true) return;
    seen.add(key);
    out.push(value);
  };
  const synthesized = synthesizeValid(schema, root, dialect, depth, new Set(seenRefs));
  if (synthesized !== undefined) push(synthesized);
  if (isRecord(schema) && typeof schema.$ref === "string") {
    const resolved = resolveLocal(schema.$ref, root, new Set(seenRefs));
    if (resolved !== undefined) {
      for (const value of childVariants(resolved, root, dialect, depth + 1, seenRefs)) push(value);
    }
  }
  if (isRecord(schema) && Array.isArray(schema.enum)) {
    for (const value of schema.enum) push(clone(value));
  }
  if (isRecord(schema) && "const" in schema) push(clone(schema.const));
  if (isRecord(schema) && Array.isArray(schema.oneOf)) {
    for (const branch of schema.oneOf) {
      if (!isSchema(branch)) continue;
      const value = synthesizeValid(branch, root, dialect, depth + 1, new Set(seenRefs));
      if (value !== undefined) push(value);
      for (const variant of childVariants(branch, root, dialect, depth + 1, seenRefs)) push(variant);
    }
  }
  if (isRecord(schema) && Array.isArray(schema.anyOf)) {
    for (const branch of schema.anyOf) {
      if (!isSchema(branch)) continue;
      const value = synthesizeValid(branch, root, dialect, depth + 1, new Set(seenRefs));
      if (value !== undefined) push(value);
      for (const variant of childVariants(branch, root, dialect, depth + 1, seenRefs)) push(variant);
    }
  }
  if (isRecord(schema) && isRecord(schema.properties)) {
    const base = isRecord(synthesized) ? synthesized : {};
    for (const [name, child] of Object.entries(schema.properties)) {
      if (!isRecord(child) || !Array.isArray(child.enum)) continue;
      for (const value of child.enum) push({ ...base, [name]: clone(value) });
    }
  }
  for (const value of ["a", "ok", 1, true, false, { id: "a" }, { id: "a", name: "b" }, ["a"]]) push(value);
  return out.slice(0, 16);
}

function alternateChildValue(
  schema: Schema,
  root: Schema,
  dialect: SchemaDialect,
  depth: number,
  seenRefs: Set<string>,
  current: unknown,
  salt = 1,
): unknown {
  const samples: unknown[] = [];
  collectSamples(schema, root, dialect, depth, new Set(seenRefs), (value) => samples.push(value), 12);
  for (const sample of samples) {
    if (stableKey(sample) !== stableKey(current) && isValidAgainstDoc(schema, sample, dialect, root) === true) return sample;
  }
  if (typeof current === "string") return `${current}${"x".repeat(salt)}`;
  if (typeof current === "number") return current + salt;
  if (typeof current === "boolean") return !current;
  if (Array.isArray(current)) return [...current, salt];
  if (isRecord(current)) return { ...current, [`alt${salt}`]: salt };
  return salt;
}

function distinguishes(
  baseline: Schema,
  candidate: Schema,
  witness: unknown,
  direction: "input" | "output",
  dialect: SchemaDialect,
  findingCode?: string,
): boolean {
  const oldValid = isValidAgainst(baseline, witness, schemaDialect(baseline, dialect));
  const newValid = isValidAgainst(candidate, witness, schemaDialect(candidate, dialect));
  if (oldValid === undefined || newValid === undefined) return false;
  if (direction === "input") return oldValid && !newValid;
  if (outputRejectedFinding(findingCode)) return oldValid && !newValid;
  return newValid && !oldValid;
}

function schemaDialect(schema: Schema, fallback: SchemaDialect): SchemaDialect {
  if (isRecord(schema) && schema.$schema !== undefined) return detectDialect(schema);
  return fallback;
}

function outputRejectedFinding(findingCode?: string): boolean {
  return findingCode === "OUTPUT_SCHEMA_REMOVED" || findingCode === "SCHEMA_NOW_ACCEPTS_VALUES";
}

function outputFindingCode(findingCode?: string): boolean {
  return typeof findingCode === "string" && (findingCode.startsWith("OUTPUT_") || findingCode === "UNEVALUATED_PROPERTIES_OPENED");
}

export function findOutputViolatedWitness(
  baseline: Schema,
  candidate: Schema,
  dialect?: SchemaDialect,
  maxSamples = DEFAULT_SAMPLES,
): unknown | undefined {
  const resolved = dialect ?? detectDialect(candidate);
  const pool = [
    ...generateCandidatesFromSchema(candidate, { maxSamples, rootSchema: candidate, dialect: schemaDialect(candidate, resolved) }),
    ...UNIVERSAL_SAMPLES,
    null,
    true,
    false,
    0,
    1,
    "",
    "a",
    {},
    [],
  ];
  const minimal = generateMinimalValid(candidate, { dialect: schemaDialect(candidate, resolved), rootSchema: candidate });
  if (minimal !== undefined) pool.unshift(minimal);
  for (const sample of pool) {
    if (distinguishes(baseline, candidate, sample, "output", resolved)) return sample;
  }
  return undefined;
}

function outputTargetedCounterexample(
  baseline: Schema,
  candidate: Schema,
  dialect: SchemaDialect,
  findingCode?: string,
): unknown | undefined {
  if (!isRecord(baseline) || !isRecord(candidate)) {
    return findOutputViolatedWitness(baseline, candidate, dialect);
  }

  const addedEnum = addedEnumValue(baseline, candidate);
  if (addedEnum !== undefined && distinguishes(baseline, candidate, addedEnum, "output", dialect, findingCode)) {
    return addedEnum;
  }

  const addedType = addedTypeValue(baseline, candidate);
  if (addedType !== undefined && distinguishes(baseline, candidate, addedType, "output", dialect, findingCode)) {
    return addedType;
  }

  const boundWitness = numericBoundaryWitness(candidate, baseline, dialect);
  if (boundWitness !== undefined && distinguishes(baseline, candidate, boundWitness, "output", dialect, findingCode)) {
    return boundWitness;
  }

  const lengthWitness = stringLengthWitness(candidate, baseline);
  if (lengthWitness !== undefined && distinguishes(baseline, candidate, lengthWitness, "output", dialect, findingCode)) {
    return lengthWitness;
  }

  const extra = outputExtraPropertyWitness(baseline, candidate, dialect);
  if (extra !== undefined) return extra;

  const unique = uniqueItemsRemovedWitness(baseline, candidate, dialect);
  if (unique !== undefined) return unique;

  const multiple = multipleOfWitness(candidate, baseline, dialect);
  if (multiple !== undefined && distinguishes(baseline, candidate, multiple, "output", dialect, findingCode)) {
    return multiple;
  }

  const oneOfWitness = outputOneOfWitness(baseline, candidate, dialect);
  if (oneOfWitness !== undefined) return oneOfWitness;

  if ("not" in baseline || "not" in candidate) {
    const notWitness = findOutputViolatedWitness(baseline, candidate, dialect);
    if (notWitness !== undefined) return notWitness;
  }

  return findOutputViolatedWitness(baseline, candidate, dialect);
}

function addedEnumValue(baseline: Record<string, unknown>, candidate: Record<string, unknown>): unknown | undefined {
  const oldValues = enumOrConst(baseline);
  const newValues = enumOrConst(candidate);
  if (!newValues) return undefined;
  if (!oldValues) return newValues[0];
  return newValues.find((value) => !oldValues.some((item) => stableKey(item) === stableKey(value)));
}

function addedTypeValue(baseline: Record<string, unknown>, candidate: Record<string, unknown>): unknown | undefined {
  const oldTypes = typeList(baseline);
  const newTypes = typeList(candidate);
  if (newTypes.length === 0) return undefined;
  if (oldTypes.length === 0) return canonicalOfType(newTypes[0] ?? "string");
  const added = newTypes.filter((type) => !typeCovered(oldTypes, type));
  if (added.length === 0) return undefined;
  return canonicalOfType(added[0] ?? "string");
}

function outputExtraPropertyWitness(
  baseline: Schema,
  candidate: Schema,
  dialect: SchemaDialect,
): Record<string, unknown> | undefined {
  if (!isRecord(baseline) || !isRecord(candidate)) return undefined;
  const oldOpen = extraPropertySchema(baseline);
  const newOpen = extraPropertySchema(candidate);
  if (oldOpen !== false || newOpen === false) return undefined;
  const witness = extraPropertyWitness(candidate, baseline, dialect);
  if (distinguishes(baseline, candidate, witness, "output", dialect)) return witness;
  return undefined;
}

function uniqueItemsRemovedWitness(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  dialect: SchemaDialect,
): unknown[] | undefined {
  if (baseline.uniqueItems !== true || candidate.uniqueItems === true) return undefined;
  const swapped = uniqueItemsWitness({ ...candidate, uniqueItems: false }, { ...baseline, uniqueItems: true }, dialect);
  if (swapped !== undefined && distinguishes(baseline, candidate, swapped, "output", dialect)) return swapped;
  const relaxed = { ...candidate };
  delete relaxed.uniqueItems;
  const view = tupleView(candidate, dialect);
  const item = validChildValue(view.rest, candidate, dialect, 0, new Set());
  const duplicate = [item, item];
  if (distinguishes(baseline, candidate, duplicate, "output", dialect)) return duplicate;
  return undefined;
}

function outputOneOfWitness(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  dialect: SchemaDialect,
): unknown | undefined {
  const samples = [
    ...generateCandidatesFromSchema(candidate, { dialect, rootSchema: candidate, maxSamples: 32 }),
    ...UNIVERSAL_SAMPLES,
    true,
    false,
    null,
    0,
    "a",
  ];
  for (const sample of samples) {
    if (distinguishes(baseline, candidate, sample, "output", dialect)) return sample;
  }
  return undefined;
}

function repairOutputOmitted(
  schema: Schema,
  value: Record<string, unknown>,
  omittedName: string,
  dialect: SchemaDialect,
): Record<string, unknown> | undefined {
  if (!isRecord(schema)) return undefined;
  if (isValidAgainst(schema, value, dialect) === true) return value;
  const next = { ...value };
  const properties = isRecord(schema.properties) ? schema.properties : {};
  const minProperties = typeof schema.minProperties === "number" ? schema.minProperties : 0;
  for (const [name, child] of Object.entries(properties)) {
    if (name === omittedName || name in next) continue;
    next[name] = validChildValue(isSchema(child) ? child : true, schema, dialect, 0, new Set());
    if (Object.keys(next).length >= Math.max(minProperties, 1) && isValidAgainst(schema, next, dialect) === true) {
      return next;
    }
  }
  return isValidAgainst(schema, next, dialect) === true ? next : undefined;
}

function newlyRequired(baseline: Record<string, unknown>, candidate: Record<string, unknown>): string[] {
  const oldRequired = new Set(stringList(baseline.required));
  return stringList(candidate.required).filter((name) => !oldRequired.has(name));
}

function droppedRequired(baseline: Record<string, unknown>, candidate: Record<string, unknown>): string[] {
  const newRequired = new Set(stringList(candidate.required));
  return stringList(baseline.required).filter((name) => !newRequired.has(name));
}

function droppedEnumValue(baseline: Record<string, unknown>, candidate: Record<string, unknown>): unknown | undefined {
  const oldValues = enumOrConst(baseline);
  const newValues = enumOrConst(candidate);
  if (!oldValues || !newValues) return undefined;
  return oldValues.find((value) => !newValues.some((item) => stableKey(item) === stableKey(value)));
}

function removedTypeValue(baseline: Record<string, unknown>, candidate: Record<string, unknown>): unknown | undefined {
  const oldTypes = typeList(baseline);
  const newTypes = typeList(candidate);
  if (oldTypes.length === 0 || newTypes.length === 0) return undefined;
  const missing = oldTypes.filter((type) => !typeCovered(newTypes, type));
  if (missing.length === 0) return undefined;
  return canonicalOfType(missing[0] ?? "string");
}

function numericBoundaryWitness(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  dialect: SchemaDialect,
): number | undefined {
  const samples = numberSamples(
    { ...baseline, ...candidate, minimum: undefined, maximum: undefined, exclusiveMinimum: undefined, exclusiveMaximum: undefined },
    dialect,
    typeList(baseline).includes("integer") || typeList(candidate).includes("integer"),
  );
  const oldMin = effectiveMinimum(baseline, dialect);
  const newMin = effectiveMinimum(candidate, dialect);
  const oldMax = effectiveMaximum(baseline, dialect);
  const newMax = effectiveMaximum(candidate, dialect);

  if (oldMin && newMin) {
    const mid = midpointLower(oldMin, newMin);
    if (mid !== undefined) samples.unshift(mid);
  } else if (!oldMin && newMin) {
    samples.unshift(newMin.inclusive ? newMin.value - 1 : newMin.value);
  }
  if (oldMax && newMax) {
    const mid = midpointUpper(oldMax, newMax);
    if (mid !== undefined) samples.unshift(mid);
    const lo = Math.floor(Math.min(oldMax.value, newMax.value));
    const hi = Math.ceil(Math.max(oldMax.value, newMax.value));
    for (let value = lo; value <= hi; value += 1) samples.unshift(value);
  }

  for (const sample of samples) {
    if (satisfiesNumber(sample, baseline, dialect) && !satisfiesNumber(sample, candidate, dialect)) return sample;
  }
  return undefined;
}

function stringLengthWitness(baseline: Record<string, unknown>, candidate: Record<string, unknown>): string | undefined {
  const oldMax = typeof baseline.maxLength === "number" ? baseline.maxLength : undefined;
  const newMax = typeof candidate.maxLength === "number" ? candidate.maxLength : undefined;
  const oldMin = typeof baseline.minLength === "number" ? baseline.minLength : 0;
  if (newMax !== undefined && (oldMax === undefined || newMax < oldMax)) {
    const length = newMax + 1;
    if (length >= oldMin && (oldMax === undefined || length <= oldMax)) return "a".repeat(Math.max(length, 1));
  }
  const newMin = typeof candidate.minLength === "number" ? candidate.minLength : undefined;
  if (newMin !== undefined && newMin > oldMin) {
    const length = Math.max(newMin - 1, 1);
    if (length >= 0 && (oldMax === undefined || length <= oldMax) && length < newMin) return "a".repeat(length);
    if (newMin - 1 >= 0 && (oldMax === undefined || newMin - 1 <= oldMax)) return "a".repeat(newMin - 1);
  }
  return undefined;
}

function matchesRegex(pattern: string, value: string): boolean {
  try {
    return new RegExp(pattern).test(value);
  } catch {
    return false;
  }
}

export function synthesizePatternKey(
  pattern: string,
  forbiddenPatterns: string[] = [],
  forbiddenNames: string[] = [],
): string | undefined {
  const forbidden = new Set(forbiddenNames);
  const candidates = [
    "a",
    "ab",
    "abc",
    "abcd",
    "a1",
    "x",
    "x-a",
    "id",
    "aa",
    "b",
    "key",
    "n1",
    "foo",
    ...Array.from({ length: 8 }, (_, index) => "a".repeat(index + 1)),
    ...Array.from({ length: 6 }, (_, index) => `x${index}`),
  ];
  for (const candidate of candidates) {
    if (forbidden.has(candidate)) continue;
    if (!matchesRegex(pattern, candidate)) continue;
    if (forbiddenPatterns.some((other) => matchesRegex(other, candidate))) continue;
    return candidate;
  }
  for (let length = 1; length <= 8; length += 1) {
    const candidate = "a".repeat(length);
    if (forbidden.has(candidate)) continue;
    if (!matchesRegex(pattern, candidate)) continue;
    if (forbiddenPatterns.some((other) => matchesRegex(other, candidate))) continue;
    return candidate;
  }
  return undefined;
}

function patternKeysFor(schema: Record<string, unknown>): string[] {
  const patterns = isRecord(schema.patternProperties) ? Object.keys(schema.patternProperties) : [];
  const names = [
    ...Object.keys(isRecord(schema.properties) ? schema.properties : {}),
    ...stringList(schema.required),
  ];
  const keys: string[] = [];
  if (isRecord(schema.propertyNames) && typeof schema.propertyNames.pattern === "string") {
    for (const key of propertyNameCandidates(schema.propertyNames.pattern)) keys.push(key);
  }
  for (const pattern of patterns) {
    const key = synthesizePatternKey(pattern, [], names);
    if (key) keys.push(key);
  }
  return [...new Set(keys)];
}

function propertyNameCandidates(pattern: string): string[] {
  const seeds = ["a", "ab", "abc", "abcd", "a1", "x", "x-a", "b", "aa", "id"];
  return seeds.filter((key) => matchesRegex(pattern, key));
}

function patternPropertySamples(
  schema: Record<string, unknown>,
  root: Schema,
  dialect: SchemaDialect,
  depth: number,
  seenRefs: Set<string>,
  base: Record<string, unknown>,
): Record<string, unknown>[] {
  if (!isRecord(schema.patternProperties)) return [];
  const objects: Record<string, unknown>[] = [];
  const names = Object.keys(isRecord(schema.properties) ? schema.properties : {});
  for (const [pattern, child] of Object.entries(schema.patternProperties)) {
    const key = synthesizePatternKey(pattern, [], names);
    if (!key) continue;
    const value = validChildValue(isSchema(child) ? child : true, root, dialect, depth + 1, seenRefs);
    objects.push({ ...base, [key]: value });
  }
  return objects;
}

function propertyNameSamples(
  schema: Record<string, unknown>,
  root: Schema,
  dialect: SchemaDialect,
  depth: number,
  seenRefs: Set<string>,
  base: Record<string, unknown>,
): Record<string, unknown>[] {
  const pattern =
    isRecord(schema.propertyNames) && typeof schema.propertyNames.pattern === "string"
      ? schema.propertyNames.pattern
      : undefined;
  const keys = pattern ? propertyNameCandidates(pattern) : patternKeysFor(schema);
  const objects: Record<string, unknown>[] = [];
  for (const key of keys) {
    if (key in base) continue;
    const value =
      schema.additionalProperties && isRecord(schema.additionalProperties)
        ? validChildValue(schema.additionalProperties, root, dialect, depth + 1, seenRefs)
        : "a";
    objects.push({ ...base, [key]: value });
  }
  return objects;
}

function patternPropertiesWitness(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  dialect: SchemaDialect,
): Record<string, unknown> | undefined {
  const oldPatterns = isRecord(baseline.patternProperties) ? baseline.patternProperties : {};
  const newPatterns = isRecord(candidate.patternProperties) ? candidate.patternProperties : {};
  const removed = Object.keys(oldPatterns).filter((pattern) => !(pattern in newPatterns));
  if (removed.length === 0) return undefined;
  const remaining = Object.keys(newPatterns);
  const names = [
    ...Object.keys(isRecord(candidate.properties) ? candidate.properties : {}),
    ...Object.keys(isRecord(baseline.properties) ? baseline.properties : {}),
  ];
  const minimal = generateMinimalValid(baseline, { dialect, rootSchema: baseline });
  const base = isRecord(minimal) ? { ...minimal } : {};
  for (const pattern of removed) {
    const key = synthesizePatternKey(pattern, remaining, names);
    if (!key) continue;
    const child = isSchema(oldPatterns[pattern]) ? oldPatterns[pattern] : true;
    const witness = { ...base, [key]: validChildValue(child, baseline, dialect, 0, new Set()) };
    if (isValidAgainst(baseline, witness, dialect) === true && isValidAgainst(candidate, witness, dialect) === false) {
      return witness;
    }
  }
  return undefined;
}

function propertyNamesWitness(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  dialect: SchemaDialect,
): Record<string, unknown> | undefined {
  const oldPattern =
    isRecord(baseline.propertyNames) && typeof baseline.propertyNames.pattern === "string"
      ? baseline.propertyNames.pattern
      : undefined;
  if (!oldPattern) return undefined;
  const minimal = generateMinimalValid(baseline, { dialect, rootSchema: baseline });
  const base = isRecord(minimal) ? { ...minimal } : {};
  for (const key of propertyNameCandidates(oldPattern)) {
    const witness = { ...base, [key]: "a" };
    if (isValidAgainst(baseline, witness, dialect) === true && isValidAgainst(candidate, witness, dialect) === false) {
      return witness;
    }
    const again = { ...base, [key]: 1 };
    if (isValidAgainst(baseline, again, dialect) === true && isValidAgainst(candidate, again, dialect) === false) {
      return again;
    }
  }
  return undefined;
}

function additionalPropertiesWitness(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  dialect: SchemaDialect,
): Record<string, unknown> | undefined {
  const oldOpen = extraPropertySchema(baseline);
  const newOpen = extraPropertySchema(candidate);
  if (oldOpen === false) return undefined;
  if (newOpen === true) return undefined;
  return extraPropertyWitness(baseline, candidate, dialect);
}

function extraPropertySchema(schema: Record<string, unknown>): Schema {
  if (schema.additionalProperties === false || schema.unevaluatedProperties === false) return false;
  if (isSchema(schema.additionalProperties) && schema.additionalProperties !== true) return schema.additionalProperties;
  if (isSchema(schema.unevaluatedProperties) && schema.unevaluatedProperties !== true) return schema.unevaluatedProperties;
  return true;
}

function oneOfOverlapWitness(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  dialect: SchemaDialect,
): unknown | undefined {
  if (!Array.isArray(baseline.oneOf) || !Array.isArray(candidate.oneOf)) return undefined;
  const samples = [
    ...generateCandidatesFromSchema(baseline, { dialect, rootSchema: baseline, maxSamples: 32 }),
    "abc",
    "ab",
    "a",
    "abcd",
  ];
  for (const sample of samples) {
    const oldMatches = matchCount(baseline.oneOf, sample, dialect, baseline);
    const newMatches = matchCount(candidate.oneOf, sample, dialect, candidate);
    if (oldMatches === 1 && newMatches !== 1 && isValidAgainst(baseline, sample, dialect) === true) {
      return sample;
    }
  }
  return undefined;
}

function uniqueItemsWitness(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  dialect: SchemaDialect,
): unknown[] | undefined {
  if (candidate.uniqueItems !== true || baseline.uniqueItems === true) return undefined;
  const relaxed = { ...baseline };
  delete relaxed.uniqueItems;
  const view = tupleView(baseline, dialect);
  const maxItems = typeof baseline.maxItems === "number" ? baseline.maxItems : 4;
  const minItems = typeof baseline.minItems === "number" ? baseline.minItems : 0;
  const seeds: unknown[][] = [];
  const minimal = generateMinimalValid(relaxed, { dialect, rootSchema: relaxed });
  if (Array.isArray(minimal)) seeds.push([...minimal]);
  const prefix = view.prefix.map((slot) => validChildValue(slot, baseline, dialect, 0, new Set()));
  if (prefix.length > 0) seeds.push(prefix);
  const restValue = validChildValue(view.rest, baseline, dialect, 0, new Set());
  const duplicate = [restValue, restValue];
  while (duplicate.length < minItems && duplicate.length < maxItems) {
    duplicate.push(restValue);
  }
  if (duplicate.length >= 2 && duplicate.length <= maxItems) seeds.unshift(duplicate);
  seeds.push([restValue, restValue]);

  const slotSchema = (index: number): Schema => (index < view.prefix.length ? view.prefix[index] ?? view.rest : view.rest);

  for (const seed of seeds) {
    const grown = [...seed];
    while (grown.length < Math.max(2, typeof baseline.minItems === "number" ? baseline.minItems : 0) && grown.length < maxItems) {
      grown.push(validChildValue(slotSchema(grown.length), baseline, dialect, 0, new Set()));
    }
    const candidates: unknown[][] = [grown];
    const pool = [restValue, ...grown, true, 1, 0, "a", 3];
    for (const value of pool) {
      for (let target = 0; target < Math.max(grown.length, 1); target += 1) {
        if (isValidAgainst(slotSchema(target), value, dialect) !== true) continue;
        const replaced = grown.length === 0 ? [value] : [...grown];
        if (grown.length > 0) replaced[Math.min(target, replaced.length - 1)] = value;
        candidates.push(replaced);
        if (replaced.length < maxItems && isValidAgainst(slotSchema(replaced.length), value, dialect) === true) {
          candidates.push([...replaced, value]);
        }
      }
      if (grown.length < maxItems && isValidAgainst(slotSchema(grown.length), value, dialect) === true) {
        const appended = [...grown, value];
        candidates.push(appended);
        if (appended.length < maxItems && isValidAgainst(slotSchema(appended.length), value, dialect) === true) {
          candidates.push([...appended, value]);
        }
      }
    }
    for (let source = 0; source < grown.length; source += 1) {
      if (grown.length < maxItems) candidates.push([...grown, grown[source]]);
      for (let target = 0; target < grown.length; target += 1) {
        if (source === target) continue;
        if (isValidAgainst(slotSchema(target), grown[source], dialect) !== true) continue;
        const replaced = [...grown];
        replaced[target] = grown[source];
        candidates.push(replaced);
        if (replaced.length < maxItems) candidates.push([...replaced, grown[source]]);
      }
    }
    for (const witness of candidates) {
      if (isValidAgainst(baseline, witness, dialect) === true && isValidAgainst(candidate, witness, dialect) === false) {
        return witness;
      }
    }
  }
  return undefined;
}

function multipleOfWitness(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  dialect: SchemaDialect,
): number | undefined {
  if (typeof candidate.multipleOf !== "number") return undefined;
  if (baseline.multipleOf === candidate.multipleOf) return undefined;
  const samples = numberSamples(baseline, dialect, typeList(baseline).includes("integer") || typeList(candidate).includes("integer"));
  for (const sample of samples) {
    if (satisfiesNumber(sample, baseline, dialect) && !satisfiesNumber(sample, candidate, dialect)) return sample;
  }
  const fallback = candidate.multipleOf + 1;
  if (satisfiesNumber(fallback, baseline, dialect) && !satisfiesNumber(fallback, candidate, dialect)) return fallback;
  return undefined;
}

function propertyCountWitness(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  dialect: SchemaDialect,
): Record<string, unknown> | undefined {
  if (typeof candidate.minProperties === "number") {
    const oldMin = typeof baseline.minProperties === "number" ? baseline.minProperties : 0;
    if (candidate.minProperties > oldMin) {
      const minimal = generateMinimalValid(baseline, { dialect, rootSchema: baseline });
      if (isRecord(minimal) && Object.keys(minimal).length < candidate.minProperties) return minimal;
      return {};
    }
  }
  if (typeof candidate.maxProperties === "number") {
    const oldMax = typeof baseline.maxProperties === "number" ? baseline.maxProperties : undefined;
    if (oldMax === undefined || candidate.maxProperties < oldMax) {
      const witness: Record<string, unknown> = {};
      for (let i = 0; i <= candidate.maxProperties; i += 1) witness[`k${i}`] = 1;
      return witness;
    }
  }
  return undefined;
}

function containsWitness(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  dialect: SchemaDialect,
): unknown[] | undefined {
  if (!isSchema(candidate.contains)) return undefined;
  if (stableKey(baseline.contains) === stableKey(candidate.contains) && baseline.minContains === candidate.minContains) {
    return undefined;
  }
  const samples = generateCandidatesFromSchema(baseline, { dialect, rootSchema: baseline, maxSamples: 8 });
  const arrays = samples.filter((sample): sample is unknown[] => Array.isArray(sample));
  if (arrays[0]) return arrays[0];
  return [validChildValue(isSchema(baseline.items) ? baseline.items : true, baseline, dialect, 0, new Set())];
}

function conditionalWitness(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  dialect: SchemaDialect,
): unknown | undefined {
  if (!("if" in baseline) && !("if" in candidate) && !("then" in candidate) && !("else" in candidate)) return undefined;
  const samples = generateCandidatesFromSchema(baseline, { dialect, rootSchema: baseline, maxSamples: 24 });
  for (const sample of samples) {
    if (isValidAgainst(baseline, sample, dialect) === true && isValidAgainst(candidate, sample, dialect) === false) {
      return sample;
    }
  }
  return undefined;
}

function tupleWitness(
  baseline: Record<string, unknown>,
  candidate: Record<string, unknown>,
  dialect: SchemaDialect,
): unknown[] | undefined {
  const oldView = tupleView(baseline, dialect);
  const newView = tupleView(candidate, dialect);
  if (!oldView.tuple && !newView.tuple) return undefined;
  const slot = oldView.prefix[0] ?? oldView.rest;
  return [validChildValue(slot, baseline, dialect, 0, new Set())];
}

function extraValueRejectedBy(schema: Schema): unknown {
  if (!isRecord(schema)) return 1;
  const extra = extraPropertySchema(schema);
  if (extra === false) return 1;
  if (isRecord(extra) && extra.type === "string") return 1;
  if (isRecord(extra) && extra.type === "number") return "nope";
  if (isRecord(extra) && extra.type === "integer") return "nope";
  return 1;
}

function extraValueDistinguishing(baseline: Schema, candidate: Schema, dialect: SchemaDialect): unknown {
  const oldExtra = isRecord(baseline) ? extraPropertySchema(baseline) : true;
  const newExtra = isRecord(candidate) ? extraPropertySchema(candidate) : true;
  const candidates: unknown[] = [];
  if (oldExtra === true || oldExtra === undefined) {
    candidates.push("x", 1, true, { a: "ok" });
  } else if (oldExtra !== false) {
    const synthesized = generateMinimalValid(oldExtra, { dialect, rootSchema: isRecord(baseline) ? baseline : oldExtra });
    if (synthesized !== undefined) candidates.push(synthesized);
    candidates.push("x", "", 1, true);
  } else {
    candidates.push("x", 1);
  }
  for (const value of candidates) {
    const oldOk = oldExtra === true || oldExtra === undefined || isValidAgainst(oldExtra, value, dialect) === true;
    const newOk = newExtra === true || newExtra === undefined ? true : newExtra === false ? false : isValidAgainst(newExtra, value, dialect) === true;
    if (oldOk && !newOk) return value;
  }
  return extraValueRejectedBy(candidate);
}

function canonicalForRejected(schema: Schema, dialect: SchemaDialect): unknown {
  if (schema === false) return {};
  const samples = generateCandidatesFromSchema(true, { dialect, maxSamples: 8 });
  for (const sample of samples) {
    if (isValidAgainst(schema, sample, dialect) === false) return sample;
  }
  return 1;
}

function matchCount(branches: unknown[], value: unknown, dialect: SchemaDialect, root: Schema): number {
  let count = 0;
  for (const branch of branches) {
    if (!isSchema(branch)) continue;
    const resolved = typeof (branch as Record<string, unknown>).$ref === "string" && isRecord(branch)
      ? resolveLocal(String((branch as Record<string, unknown>).$ref), root, new Set()) ?? branch
      : branch;
    if (isValidAgainst(resolved, value, dialect) === true) count += 1;
  }
  return count;
}

function mergeAllOf(schema: Record<string, unknown>): Schema | undefined {
  if (!Array.isArray(schema.allOf)) return undefined;
  const merged: Record<string, unknown> = { ...schema };
  delete merged.allOf;
  for (const branch of schema.allOf) {
    if (branch === true) continue;
    if (branch === false) return false;
    if (!isRecord(branch)) return undefined;
    for (const [key, value] of Object.entries(branch)) {
      if (ANNOTATION_KEYS.has(key)) {
        merged[key] = value;
        continue;
      }
      if (!(key in merged)) {
        merged[key] = value;
        continue;
      }
      if (stableKey(merged[key]) !== stableKey(value)) return undefined;
    }
  }
  return merged;
}

function intersect(left: Schema, right: Schema): Schema {
  if (left === true) return right;
  if (right === true) return left;
  if (left === false || right === false) return false;
  if (!isRecord(left) || !isRecord(right)) return { allOf: [left, right] };
  return { allOf: [left, right] };
}

function schemaWithout(schema: Record<string, unknown>, key: string): Schema {
  const next = { ...schema };
  delete next[key];
  return next;
}

const MAX_REF_DEPTH = 3;

function resolveLocal(ref: string, root: Schema, seen: Set<string>): Schema | undefined {
  if (!ref.startsWith("#")) return undefined;
  let depth = 0;
  while (seen.has(`${ref}\0${depth}`)) depth += 1;
  if (depth >= MAX_REF_DEPTH) return undefined;
  seen.add(`${ref}\0${depth}`);
  if (ref === "#" || ref === "#/") return root;
  if (ref.startsWith("#/")) {
    const tokens = ref
      .slice(2)
      .split("/")
      .map((token) => token.replaceAll("~1", "/").replaceAll("~0", "~"));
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
  return findAnchor(root, ref.slice(1));
}

function findAnchor(schema: Schema, anchor: string, seen: WeakSet<object> = new WeakSet()): Schema | undefined {
  if (!isRecord(schema) || seen.has(schema)) return undefined;
  seen.add(schema);
  if (schema.$anchor === anchor || schema.$dynamicAnchor === anchor) return schema;
  for (const key of ["$defs", "definitions", "properties", "patternProperties", "dependentSchemas"] as const) {
    const group = schema[key];
    if (!isRecord(group)) continue;
    for (const child of Object.values(group)) {
      const found = isSchema(child) ? findAnchor(child, anchor, seen) : undefined;
      if (found) return found;
    }
  }
  if (isSchema(schema.items)) {
    const found = findAnchor(schema.items, anchor, seen);
    if (found) return found;
  }
  if (Array.isArray(schema.items)) {
    for (const item of schema.items) {
      const found = isSchema(item) ? findAnchor(item, anchor, seen) : undefined;
      if (found) return found;
    }
  }
  if (Array.isArray(schema.prefixItems)) {
    for (const item of schema.prefixItems) {
      const found = isSchema(item) ? findAnchor(item, anchor, seen) : undefined;
      if (found) return found;
    }
  }
  for (const key of ["additionalProperties", "unevaluatedProperties", "contains", "propertyNames", "not", "if", "then", "else"] as const) {
    if (!isSchema(schema[key])) continue;
    const found = findAnchor(schema[key], anchor, seen);
    if (found) return found;
  }
  for (const key of ["anyOf", "oneOf", "allOf"] as const) {
    if (!Array.isArray(schema[key])) continue;
    for (const branch of schema[key]) {
      const found = isSchema(branch) ? findAnchor(branch, anchor, seen) : undefined;
      if (found) return found;
    }
  }
  return undefined;
}

function pointerTokens(path: string): string[] {
  const parts = path.split("/").filter((part) => part.length > 0).map((part) => part.replaceAll("~1", "/").replaceAll("~0", "~"));
  const start = parts.findIndex((part) => PATH_KEYWORDS.includes(part));
  if (start < 0) return [];
  return parts.slice(start);
}

function schemaAtTokens(schema: Schema, tokens: string[], dialect: SchemaDialect): Schema | undefined {
  let current: unknown = schema;
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (token === undefined) return undefined;
    if (current === true) return true;
    if (!isRecord(current) && !Array.isArray(current)) return undefined;
    if (token === "properties" || token === "patternProperties" || token === "dependentSchemas" || token === "$defs" || token === "definitions") {
      const name = tokens[index + 1];
      if (name === undefined || !isRecord(current) || !isRecord(current[token])) return undefined;
      current = current[token][name];
      index += 1;
      continue;
    }
    if (token === "items") {
      if (!isRecord(current)) return undefined;
      if (Array.isArray(current.items)) {
        const maybeIndex = tokens[index + 1];
        if (maybeIndex !== undefined && /^\d+$/.test(maybeIndex)) {
          current = current.items[Number(maybeIndex)];
          index += 1;
          continue;
        }
      }
      current = isRecord(current) ? current.items ?? true : true;
      continue;
    }
    if (token === "prefixItems") {
      const maybeIndex = tokens[index + 1];
      if (!isRecord(current) || !Array.isArray(current.prefixItems) || maybeIndex === undefined) return undefined;
      current = current.prefixItems[Number(maybeIndex)];
      index += 1;
      continue;
    }
    if (token === "anyOf" || token === "oneOf" || token === "allOf") {
      const maybeIndex = tokens[index + 1];
      if (!isRecord(current) || !Array.isArray(current[token]) || maybeIndex === undefined) return undefined;
      current = current[token][Number(maybeIndex)];
      index += 1;
      continue;
    }
    if (!isRecord(current) || !(token in current)) {
      if (token === "additionalProperties" || token === "unevaluatedProperties" || token === "contains") return true;
      return undefined;
    }
    current = current[token];
  }
  return isSchema(current) ? current : undefined;
}

function setAtPath(
  rootValue: unknown,
  tokens: string[],
  localWitness: unknown,
  schema: Schema,
  dialect: SchemaDialect,
  findingCode?: string,
): unknown {
  if (tokens.length === 0) return localWitness;
  const [head, ...rest] = tokens;
  if (head === undefined) return localWitness;

  if (head === "properties" && rest[0]) {
    const object = isRecord(rootValue) ? { ...rootValue } : {};
    const childTokens = rest.slice(1);
    if (findingCode === "REQUIRED_ADDED" && childTokens.length === 0) {
      delete object[rest[0]];
      return object;
    }
    const child = object[rest[0]] ?? generateMinimalValid(childSchema(schema, "properties", rest[0]), { dialect, rootSchema: schema });
    object[rest[0]] = setAtPath(child, childTokens, localWitness, childSchema(schema, "properties", rest[0]), dialect, findingCode);
    return object;
  }
  if (head === "items" || head === "prefixItems") {
    const view = isRecord(schema) ? tupleView(schema, dialect) : { prefix: [] as Schema[], rest: true as Schema, tuple: false };
    const array = Array.isArray(rootValue) ? [...rootValue] : [];
    const indexed = rest[0] !== undefined && /^\d+$/.test(rest[0]);
    const index = indexed ? Number(rest[0]) : head === "items" ? view.prefix.length : 0;
    while (array.length <= index) {
      const slot = array.length < view.prefix.length ? view.prefix[array.length] ?? view.rest : view.rest;
      array.push(generateMinimalValid(slot, { dialect, rootSchema: schema }) ?? validChildValue(slot, schema, dialect, 0, new Set()));
    }
    array[index] = setAtPath(array[index], indexed ? rest.slice(1) : rest, localWitness, childSchema(schema, head, indexed ? rest[0] : undefined), dialect, findingCode);
    return array;
  }
  if (head === "additionalProperties" || head === "unevaluatedProperties") {
    const object = isRecord(rootValue) ? { ...rootValue } : {};
    object[EXTRA_KEY] = localWitness;
    return object;
  }
  if (head === "anyOf" || head === "oneOf" || head === "allOf" || head === "not" || head === "then" || head === "else" || head === "if") {
    const nextSchema = rest[0] !== undefined && /^\d+$/.test(rest[0]) ? schemaAtTokens(schema, [head, rest[0]], dialect) ?? schema : schema;
    return setAtPath(rootValue, rest[0] !== undefined && /^\d+$/.test(rest[0]) ? rest.slice(1) : rest, localWitness, nextSchema, dialect, findingCode);
  }
  if (head === "dependentSchemas" && rest[0]) {
    return setAtPath(rootValue, rest.slice(1), localWitness, schema, dialect, findingCode);
  }
  if (head === "contains") {
    const array = Array.isArray(rootValue) ? [...rootValue] : [];
    if (array.length === 0) array.push(localWitness);
    else array[0] = setAtPath(array[0], rest, localWitness, childSchema(schema, "contains", undefined), dialect, findingCode);
    return array;
  }
  return localWitness;
}

function omitAtPath(rootValue: unknown, tokens: string[], schema: Schema, dialect: SchemaDialect): unknown {
  if (tokens.length === 0) return rootValue;
  const [head, ...rest] = tokens;
  if (head === "properties" && rest[0]) {
    const object = isRecord(rootValue) ? { ...rootValue } : {};
    if (rest.length === 1) {
      delete object[rest[0]];
      return object;
    }
    object[rest[0]] = omitAtPath(object[rest[0]], rest.slice(1), childSchema(schema, "properties", rest[0]), dialect);
    return object;
  }
  if (head === "items" || head === "prefixItems") {
    const array = Array.isArray(rootValue) ? [...rootValue] : [];
    const indexed = rest[0] !== undefined && /^\d+$/.test(rest[0]);
    const index = indexed ? Number(rest[0]) : 0;
    if (array[index] !== undefined) {
      array[index] = omitAtPath(array[index], indexed ? rest.slice(1) : rest, childSchema(schema, head, indexed ? rest[0] : undefined), dialect);
    }
    return array;
  }
  if (head === "anyOf" || head === "oneOf" || head === "allOf" || head === "not" || head === "then" || head === "else") {
    return omitAtPath(rootValue, rest[0] !== undefined && /^\d+$/.test(rest[0]) ? rest.slice(1) : rest, schema, dialect);
  }
  if (head === "required" && rest[0] && isRecord(rootValue)) {
    const object = { ...rootValue };
    delete object[rest[0]];
    return object;
  }
  return rootValue;
}

function childSchema(schema: Schema, key: string, name: string | undefined): Schema {
  if (!isRecord(schema)) return true;
  if (key === "properties" && name && isRecord(schema.properties) && isSchema(schema.properties[name])) {
    return schema.properties[name];
  }
  if ((key === "items" || key === "prefixItems") && Array.isArray(schema[key]) && name && /^\d+$/.test(name)) {
    const slot = schema[key][Number(name)];
    return isSchema(slot) ? slot : true;
  }
  if (key === "items" && isSchema(schema.items)) return schema.items;
  if (key === "contains" && isSchema(schema.contains)) return schema.contains;
  return true;
}

function isRootInstance(
  baseline: Schema,
  candidate: Schema,
  value: unknown,
  dialect: SchemaDialect,
  output = false,
): boolean {
  const oldValid = isValidAgainst(baseline, value, schemaDialect(baseline, dialect));
  const newValid = isValidAgainst(candidate, value, schemaDialect(candidate, dialect));
  if (output) return newValid === true && oldValid === false;
  if (oldValid === true || newValid === true) return true;
  return false;
}

function stripClosedExtras(value: unknown, schema: Schema): unknown {
  if (!isRecord(schema) || !isRecord(value)) return value;
  if (schema.additionalProperties !== false && schema.unevaluatedProperties !== false) return value;
  const allowed = new Set([
    ...Object.keys(isRecord(schema.properties) ? schema.properties : {}),
    ...stringList(schema.required),
  ]);
  const patterns = isRecord(schema.patternProperties) ? Object.keys(schema.patternProperties) : [];
  const next: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value)) {
    if (allowed.has(key) || key === EXTRA_KEY || patterns.some((pattern) => matchesRegex(pattern, key))) {
      next[key] = child;
    }
  }
  return next;
}

function satisfiesNumber(value: number, schema: Record<string, unknown>, dialect: SchemaDialect): boolean {
  const types = typeList(schema);
  if (types.includes("integer") && !types.includes("number") && !Number.isInteger(value)) return false;
  const min = effectiveMinimum(schema, dialect);
  const max = effectiveMaximum(schema, dialect);
  if (min) {
    if (min.inclusive ? value < min.value : value <= min.value) return false;
  }
  if (max) {
    if (max.inclusive ? value > max.value : value >= max.value) return false;
  }
  if (typeof schema.multipleOf === "number" && schema.multipleOf !== 0) {
    const ratio = value / schema.multipleOf;
    if (Math.abs(ratio - Math.round(ratio)) > 1e-10) return false;
  }
  return true;
}

function midpointLower(
  oldBound: { value: number; inclusive: boolean },
  newBound: { value: number; inclusive: boolean },
): number | undefined {
  if (newBound.value > oldBound.value) return (oldBound.value + newBound.value) / 2;
  if (newBound.value === oldBound.value && !newBound.inclusive && oldBound.inclusive) return oldBound.value;
  return undefined;
}

function midpointUpper(
  oldBound: { value: number; inclusive: boolean },
  newBound: { value: number; inclusive: boolean },
): number | undefined {
  if (newBound.value < oldBound.value) return (oldBound.value + newBound.value) / 2;
  if (newBound.value === oldBound.value && !newBound.inclusive && oldBound.inclusive) return oldBound.value;
  return undefined;
}

function enumOrConst(schema: Record<string, unknown>): unknown[] | undefined {
  if ("const" in schema) return [schema.const];
  if (Array.isArray(schema.enum)) return schema.enum;
  return undefined;
}

function typeList(schema: Record<string, unknown>): string[] {
  if (typeof schema.type === "string") return [schema.type];
  if (Array.isArray(schema.type)) return schema.type.filter((item): item is string => typeof item === "string");
  return [];
}

function inferTypes(schema: Record<string, unknown>): string[] {
  const types: string[] = [];
  if (
    schema.properties ||
    schema.required ||
    schema.additionalProperties !== undefined ||
    schema.minProperties !== undefined ||
    schema.dependentRequired ||
    schema.dependentSchemas
  ) {
    types.push("object");
  }
  if (schema.items || schema.prefixItems || schema.minItems !== undefined || schema.contains) types.push("array");
  if (schema.minLength !== undefined || schema.maxLength !== undefined || schema.pattern || schema.format) types.push("string");
  if (schema.minimum !== undefined || schema.maximum !== undefined || schema.exclusiveMinimum !== undefined || schema.multipleOf !== undefined) {
    types.push("number");
  }
  return types;
}

function typeCovered(types: string[], type: string): boolean {
  if (types.includes(type)) return true;
  return type === "integer" && types.includes("number");
}

function canonicalOfType(type: string): unknown {
  switch (type) {
    case "string":
      return "x";
    case "number":
      return 0.5;
    case "integer":
      return 1;
    case "boolean":
      return true;
    case "null":
      return null;
    case "array":
      return [];
    case "object":
      return {};
    default:
      return "x";
  }
}

function fallbackValue(schema: Schema): unknown {
  if (schema === true || schema === false) return null;
  if (!isRecord(schema)) return null;
  if ("const" in schema) return clone(schema.const);
  if (Array.isArray(schema.enum) && schema.enum[0] !== undefined) return clone(schema.enum[0]);
  const types = typeList(schema);
  const inferred = types[0] ?? inferTypes(schema)[0] ?? "string";
  if (inferred === "string") return synthesizeString(schema) ?? "a";
  if (inferred === "array") return [];
  if (inferred === "object") return {};
  if (inferred === "integer") return 1;
  if (inferred === "number") return 0;
  return canonicalOfType(inferred);
}

function formatExample(format: string): string {
  switch (format) {
    case "email":
    case "idn-email":
      return "user@example.com";
    case "uri":
    case "uri-reference":
      return "https://example.com";
    case "uuid":
      return "123e4567-e89b-12d3-a456-426614174000";
    case "date-time":
      return "2020-01-01T00:00:00Z";
    case "date":
      return "2020-01-01";
    case "ipv4":
      return "127.0.0.1";
    case "hostname":
      return "example.com";
    default:
      return "formatted";
  }
}

function matchesPattern(schema: Record<string, unknown>, value: string): boolean {
  if (typeof schema.pattern !== "string") return true;
  try {
    return new RegExp(schema.pattern).test(value);
  } catch {
    return true;
  }
}

function stringMatchingPattern(pattern: string, min: number, max: number): string | undefined {
  const candidates = ["", "a", "aa", "aaa", "abc", "id", "red", "ok", "0", "A", "markdown", "plain", "a".repeat(Math.max(min, 1))];
  try {
    const regex = new RegExp(pattern);
    for (const candidate of candidates) {
      if (candidate.length >= min && candidate.length <= Math.max(max, min) && regex.test(candidate)) return candidate;
    }
    for (let length = min; length <= Math.max(max, min); length += 1) {
      const value = "a".repeat(length);
      if (regex.test(value)) return value;
    }
  } catch {
    return undefined;
  }
  return undefined;
}

function schemaHasProperty(schema: Schema, name: string): boolean {
  return isRecord(schema) && isRecord(schema.properties) && name in schema.properties;
}

function looksLikeNamedObject(schema: Schema): boolean {
  return isRecord(schema) && (schema.type === "object" || isRecord(schema.properties));
}

function looksLikeObjectSchema(schema: Record<string, unknown>): boolean {
  return (
    schema.type === "object" ||
    isRecord(schema.properties) ||
    Array.isArray(schema.required) ||
    schema.additionalProperties !== undefined ||
    schema.dependentSchemas !== undefined ||
    schema.dependentRequired !== undefined
  );
}

function draft04DependentRequired(schema: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!isRecord(schema.dependencies)) return undefined;
  const mapped: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(schema.dependencies)) {
    if (Array.isArray(value)) mapped[key] = value;
  }
  return Object.keys(mapped).length > 0 ? mapped : undefined;
}

function stringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function stableKey(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

function withDocumentContext(schema: Schema, root: Schema): Schema {
  if (schema === root || !isRecord(root)) return schema;
  const wrapped: Record<string, unknown> = isRecord(schema) ? { ...schema } : { allOf: [schema] };
  if (root.$defs !== undefined && wrapped.$defs === undefined) wrapped.$defs = root.$defs;
  if (root.definitions !== undefined && wrapped.definitions === undefined) wrapped.definitions = root.definitions;
  if (root.$schema !== undefined && wrapped.$schema === undefined) wrapped.$schema = root.$schema;
  if (root.$id !== undefined && wrapped.$id === undefined) wrapped.$id = root.$id;
  return wrapped;
}

function isValidAgainstDoc(
  schema: Schema,
  value: unknown,
  dialect: SchemaDialect,
  root?: Schema,
): boolean | undefined {
  if (root !== undefined && root !== schema) {
    const wrapped = isValidAgainst(withDocumentContext(schema, root), value, dialect);
    if (wrapped !== undefined) return wrapped;
  }
  return isValidAgainst(schema, value, dialect);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function isSchema(value: unknown): value is Schema {
  return typeof value === "boolean" || isRecord(value);
}

const ANNOTATION_KEYS = new Set([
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

const UNIVERSAL_SAMPLES: unknown[] = [null, true, false, 0, 1, 0.5, "", "a", "abc", [], [1], {}, { a: "ok" }];
