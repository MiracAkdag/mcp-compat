/**
 * Deterministic seeded differential fuzzer for compareSchema.
 * Pair verdicts come from dist/index.js after `npm run build`. The Vitest suite
 * imports the generator and runs the same oracle against src/.
 *
 * Independent Ajv compiles each schema under its own `$schema` dialect.
 */
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import Ajv from "ajv";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

export const FUZZ_SEED = 0x5eed2026;
export const INPUT_PAIR_COUNT = 320;
export const OUTPUT_PAIR_COUNT = 220;
export const MIXED_INPUT_PAIRS = 8;
export const MIXED_OUTPUT_PAIRS = 8;
export const PAIR_COUNT = INPUT_PAIR_COUNT + OUTPUT_PAIR_COUNT;
export const SAMPLES_PER_PAIR = 80;

const DRAFT_07 = "http://json-schema.org/draft-07/schema#";
const DRAFT_2020 = "https://json-schema.org/draft/2020-12/schema";

export function mulberry32(seed) {
  let state = seed >>> 0;
  return function rng() {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

function chance(rng, p) {
  return rng() < p;
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function dialectUri(dialect) {
  return dialect === "draft-07" ? DRAFT_07 : DRAFT_2020;
}

function withDialect(schema, dialect) {
  if (schema && typeof schema === "object" && !Array.isArray(schema) && schema.$schema === undefined) {
    return { $schema: dialectUri(dialect), ...schema };
  }
  if (schema && typeof schema === "object" && !Array.isArray(schema)) {
    return { ...schema, $schema: dialectUri(dialect) };
  }
  return schema;
}

/** Dialect from the original schema's `$schema`. Missing `$schema` is Draft 2020-12. */
export function dialectFromSchema(schema) {
  if (schema === undefined || typeof schema === "boolean") return "draft-2020-12";
  if (!schema || typeof schema !== "object" || Array.isArray(schema)) return "draft-2020-12";
  const raw = schema.$schema;
  if (typeof raw !== "string" || raw.length === 0) return "draft-2020-12";
  const lowered = raw.toLowerCase();
  if (lowered.includes("draft-07") || lowered.includes("draft-7") || lowered.includes("draft07")) return "draft-07";
  if (lowered.includes("draft-04") || lowered.includes("draft-4") || lowered.includes("draft04")) return "draft-04";
  return "draft-2020-12";
}

function generatePrimitive(rng, dialect) {
  const kind = pick(rng, ["string", "number", "integer", "boolean", "enum", "const"]);
  if (kind === "string") {
    const schema = { type: "string" };
    if (chance(rng, 0.5)) schema.minLength = 1 + Math.floor(rng() * 3);
    if (chance(rng, 0.4)) schema.maxLength = (schema.minLength ?? 0) + 2 + Math.floor(rng() * 6);
    return schema;
  }
  if (kind === "number" || kind === "integer") {
    const schema = { type: kind };
    if (chance(rng, 0.6)) schema.minimum = Math.floor(rng() * 5);
    if (chance(rng, 0.4)) schema.exclusiveMinimum = (schema.minimum ?? 0) + (chance(rng, 0.5) ? 0 : 1);
    if (chance(rng, 0.5)) schema.maximum = (schema.minimum ?? 0) + 8 + Math.floor(rng() * 10);
    if (chance(rng, 0.3) && schema.maximum !== undefined) schema.exclusiveMaximum = schema.maximum;
    if (chance(rng, 0.25)) schema.multipleOf = pick(rng, [1, 2, 5]);
    return schema;
  }
  if (kind === "boolean") return { type: "boolean" };
  if (kind === "enum") return { enum: pick(rng, [["a", "b", "c"], [1, 2, 3], ["red", "blue"]]) };
  return { const: pick(rng, ["ok", 1, true]) };
}

function generatePortablePrimitive(rng) {
  const kind = pick(rng, ["string", "integer", "boolean", "enum"]);
  if (kind === "string") return { type: "string", minLength: 1, maxLength: 8 };
  if (kind === "integer") return { type: "integer", minimum: 0, maximum: 10 };
  if (kind === "boolean") return { type: "boolean" };
  return { enum: ["a", "b", "c"] };
}

function generateObject(rng, dialect, depth) {
  const names = ["id", "name", "count", "flag", "mode"].slice(0, 2 + Math.floor(rng() * 3));
  const properties = {};
  for (const name of names) properties[name] = generateSchema(rng, dialect, depth + 1, false);
  const schema = {
    type: "object",
    properties,
  };
  if (chance(rng, 0.7)) schema.required = names.slice(0, 1 + Math.floor(rng() * names.length));
  schema.additionalProperties = pick(rng, [true, false, { type: "string" }]);
  if (dialect === "draft-2020-12" && chance(rng, 0.15)) schema.unevaluatedProperties = false;
  if (chance(rng, 0.25)) schema.minProperties = 1;
  if (chance(rng, 0.2)) schema.maxProperties = names.length + 1;
  if (chance(rng, 0.2) && names.length >= 2) {
    if (dialect === "draft-07") schema.dependencies = { [names[0]]: [names[1]] };
    else schema.dependentRequired = { [names[0]]: [names[1]] };
  }
  if (dialect !== "draft-07" && chance(rng, 0.15) && names.length >= 2) {
    schema.dependentSchemas = { [names[0]]: { required: [names[1]] } };
  }
  return schema;
}

function generatePortableObject(rng) {
  const names = ["id", "name", "count"].slice(0, 2 + Math.floor(rng() * 2));
  const properties = {};
  for (const name of names) properties[name] = generatePortablePrimitive(rng);
  const schema = {
    type: "object",
    properties,
    additionalProperties: pick(rng, [true, false]),
  };
  if (chance(rng, 0.7)) schema.required = names.slice(0, 1);
  return schema;
}

function generateArray(rng, dialect, depth) {
  const schema = { type: "array" };
  if (dialect === "draft-2020-12" && chance(rng, 0.3)) {
    schema.prefixItems = [generatePrimitive(rng, dialect), generatePrimitive(rng, dialect)];
    schema.items = generatePrimitive(rng, dialect);
  } else if (dialect === "draft-07" && chance(rng, 0.25)) {
    schema.items = [generatePrimitive(rng, dialect), generatePrimitive(rng, dialect)];
    schema.additionalItems = generatePrimitive(rng, dialect);
  } else {
    schema.items = depth < 2 ? generateSchema(rng, dialect, depth + 1, false) : generatePrimitive(rng, dialect);
  }
  if (chance(rng, 0.4)) schema.minItems = 1;
  if (chance(rng, 0.3)) schema.maxItems = 3 + Math.floor(rng() * 2);
  if (chance(rng, 0.2)) schema.uniqueItems = true;
  if (chance(rng, 0.15)) schema.contains = { type: "string" };
  return schema;
}

export function generateSchema(rng, dialect, depth = 0, stampDialect = true) {
  let schema;
  if (depth >= 2) {
    schema = generatePrimitive(rng, dialect);
  } else {
    const kind = pick(rng, [
      "primitive",
      "primitive",
      "object",
      "object",
      "array",
      "anyOf",
      "oneOf",
      "allOf",
      "not",
      "if",
      "ref",
      "typeArray",
    ]);
    if (kind === "primitive") schema = generatePrimitive(rng, dialect);
    else if (kind === "object") schema = generateObject(rng, dialect, depth);
    else if (kind === "array") schema = generateArray(rng, dialect, depth);
    else if (kind === "anyOf" || kind === "oneOf") {
      schema = {
        [kind]: [generatePrimitive(rng, dialect), generateObject(rng, dialect, depth)],
      };
    } else if (kind === "allOf") {
      schema = {
        allOf: [{ type: "object", properties: { id: { type: "string" } } }, { required: ["id"] }],
      };
    } else if (kind === "not") {
      schema = { not: { type: "null" } };
    } else if (kind === "if") {
      schema = {
        if: { type: "object", required: ["mode"] },
        then: { type: "object", properties: { mode: { const: "on" }, extra: { type: "string" } }, required: ["extra"] },
        else: { type: "object", properties: { mode: { type: "string" } } },
      };
    } else if (kind === "ref" && depth === 0) {
      const inner = generatePrimitive(rng, dialect);
      if (dialect === "draft-07") {
        schema = { definitions: { Node: inner }, $ref: "#/definitions/Node" };
      } else {
        schema = { $defs: { Node: inner }, $ref: "#/$defs/Node" };
      }
    } else if (kind === "ref") {
      schema = generatePrimitive(rng, dialect);
    } else {
      schema = { type: pick(rng, [["string", "null"], ["integer", "string"], ["number", "boolean"]]) };
    }
  }
  return stampDialect ? withDialect(schema, dialect) : schema;
}

function generatePortableSchema(rng, dialect) {
  const kind = pick(rng, ["primitive", "object", "object", "enum"]);
  const schema =
    kind === "object" ? generatePortableObject(rng) : kind === "enum" ? { enum: ["a", "b", "c"] } : generatePortablePrimitive(rng);
  return withDialect(schema, dialect);
}

function objectSchema(schema) {
  return schema && typeof schema === "object" && !Array.isArray(schema) ? schema : undefined;
}

function mutateRequired(schema) {
  const node = objectSchema(schema);
  if (!node || node.type !== "object" || !node.properties) return undefined;
  const names = Object.keys(node.properties);
  const required = new Set(node.required ?? []);
  const missing = names.find((name) => !required.has(name));
  if (!missing) return undefined;
  node.required = [...required, missing];
  return "add-required";
}

function mutateDropRequired(schema) {
  const node = objectSchema(schema);
  if (!node || !Array.isArray(node.required) || node.required.length === 0) return undefined;
  node.required = node.required.slice(0, node.required.length - 1);
  if (node.required.length === 0) delete node.required;
  return "drop-required";
}

function mutateDropProperty(schema) {
  const node = objectSchema(schema);
  if (!node?.properties) return undefined;
  const names = Object.keys(node.properties);
  if (names.length === 0) return undefined;
  const drop = names[0];
  delete node.properties[drop];
  if (Array.isArray(node.required)) node.required = node.required.filter((name) => name !== drop);
  return "drop-property";
}

function mutateEnum(schema, narrow) {
  const node = objectSchema(schema);
  if (!node) return undefined;
  if (Array.isArray(node.enum) && node.enum.length >= 2) {
    node.enum = narrow ? node.enum.slice(0, node.enum.length - 1) : [...node.enum, "fuzz-extra"];
    return narrow ? "narrow-enum" : "widen-enum";
  }
  if (node.properties) {
    for (const child of Object.values(node.properties)) {
      const result = mutateEnum(child, narrow);
      if (result) return result;
    }
  }
  return undefined;
}

function mutateBound(schema, tighten) {
  const node = objectSchema(schema);
  if (!node) return undefined;
  if (node.type === "number" || node.type === "integer") {
    if (tighten) {
      node.minimum = (typeof node.minimum === "number" ? node.minimum : 0) + 2;
      return "tighten-bound";
    }
    if (typeof node.minimum === "number") {
      node.minimum -= 2;
      return "loosen-bound";
    }
  }
  if (node.type === "string") {
    if (tighten) {
      node.minLength = (typeof node.minLength === "number" ? node.minLength : 0) + 2;
      return "tighten-bound";
    }
    if (typeof node.minLength === "number" && node.minLength > 0) {
      node.minLength -= 1;
      return "loosen-bound";
    }
  }
  if (node.properties) {
    for (const child of Object.values(node.properties)) {
      const result = mutateBound(child, tighten);
      if (result) return result;
    }
  }
  if (node.items && !Array.isArray(node.items)) return mutateBound(node.items, tighten);
  return undefined;
}

function mutateAdditional(schema, mode) {
  const node = objectSchema(schema);
  if (!node || (node.type !== "object" && !node.properties)) return undefined;
  if (mode === "close") {
    if (node.additionalProperties === false) return undefined;
    node.additionalProperties = false;
    return "close-additional";
  }
  if (mode === "open") {
    node.additionalProperties = true;
    return "open-additional";
  }
  node.additionalProperties = { type: "string" };
  return "additional-to-schema";
}

function mutateComposition(schema, rng, kind) {
  const node = objectSchema(schema);
  if (!node) return undefined;
  if (kind === "oneOf-drop" && Array.isArray(node.oneOf) && node.oneOf.length >= 2) {
    node.oneOf = node.oneOf.slice(0, node.oneOf.length - 1);
    return kind;
  }
  if (kind === "oneOf-add" && Array.isArray(node.oneOf)) {
    node.oneOf = [...node.oneOf, { type: "boolean" }];
    return kind;
  }
  if (kind === "oneOf-widen" && Array.isArray(node.oneOf) && node.oneOf.length > 0) {
    node.oneOf = node.oneOf.map((branch, index) => (index === 0 ? {} : branch));
    return kind;
  }
  if (kind === "anyOf-add" && Array.isArray(node.anyOf)) {
    node.anyOf = [...node.anyOf, { type: "boolean" }];
    return kind;
  }
  if (kind === "anyOf-drop" && Array.isArray(node.anyOf) && node.anyOf.length >= 2) {
    node.anyOf = node.anyOf.slice(0, node.anyOf.length - 1);
    return kind;
  }
  if (kind === "anyOf-redistribute" && Array.isArray(node.anyOf) && node.anyOf.length >= 2) {
    node.anyOf = [...node.anyOf].reverse();
    return kind;
  }
  if (kind === "const-to-enum" && "const" in node) {
    node.enum = [node.const];
    delete node.const;
    return kind;
  }
  if (kind === "enum-to-const" && Array.isArray(node.enum) && node.enum.length === 1) {
    node.const = node.enum[0];
    delete node.enum;
    return kind;
  }
  if (kind === "wrap-allOf") {
    const inner = clone(node);
    delete inner.$schema;
    delete inner.$defs;
    delete inner.definitions;
    const defs = node.$defs;
    const definitions = node.definitions;
    const schemaUri = node.$schema;
    for (const key of Object.keys(node)) delete node[key];
    if (schemaUri) node.$schema = schemaUri;
    if (defs) node.$defs = defs;
    if (definitions) node.definitions = definitions;
    node.allOf = [inner];
    return kind;
  }
  if (kind === "unwrap-allOf" && Array.isArray(node.allOf) && node.allOf.length === 1 && objectSchema(node.allOf[0])) {
    const inner = node.allOf[0];
    delete node.allOf;
    Object.assign(node, inner);
    return kind;
  }
  if (kind === "not-mutate" && node.not !== undefined) {
    node.not = { type: "string" };
    return kind;
  }
  if (kind === "ref-mutate") {
    if (node.$defs?.Node) {
      node.$defs.Node = { type: "integer" };
      return kind;
    }
    if (node.definitions?.Node) {
      node.definitions.Node = { type: "integer" };
      return kind;
    }
  }
  if (kind === "add-uniqueItems" && (node.type === "array" || node.items !== undefined)) {
    if (node.uniqueItems === true) return undefined;
    node.uniqueItems = true;
    return kind;
  }
  if (kind === "add-multipleOf" && (node.type === "number" || node.type === "integer")) {
    node.multipleOf = 2;
    return kind;
  }
  if (node.properties) {
    for (const child of Object.values(node.properties)) {
      const result = mutateComposition(child, rng, kind);
      if (result) return result;
    }
  }
  return undefined;
}

const MUTATIONS = [
  (schema) => mutateRequired(schema),
  (schema) => mutateDropRequired(schema),
  (schema) => mutateDropProperty(schema),
  (schema) => mutateEnum(schema, true),
  (schema) => mutateEnum(schema, false),
  (schema) => mutateBound(schema, true),
  (schema) => mutateBound(schema, false),
  (schema) => mutateAdditional(schema, "close"),
  (schema) => mutateAdditional(schema, "open"),
  (schema) => mutateAdditional(schema, "schema"),
  (schema, rng) => mutateComposition(schema, rng, "oneOf-drop"),
  (schema, rng) => mutateComposition(schema, rng, "oneOf-add"),
  (schema, rng) => mutateComposition(schema, rng, "oneOf-widen"),
  (schema, rng) => mutateComposition(schema, rng, "anyOf-add"),
  (schema, rng) => mutateComposition(schema, rng, "anyOf-drop"),
  (schema, rng) => mutateComposition(schema, rng, "anyOf-redistribute"),
  (schema, rng) => mutateComposition(schema, rng, "const-to-enum"),
  (schema, rng) => mutateComposition(schema, rng, "enum-to-const"),
  (schema, rng) => mutateComposition(schema, rng, "wrap-allOf"),
  (schema, rng) => mutateComposition(schema, rng, "unwrap-allOf"),
  (schema, rng) => mutateComposition(schema, rng, "not-mutate"),
  (schema, rng) => mutateComposition(schema, rng, "ref-mutate"),
  (schema, rng) => mutateComposition(schema, rng, "add-uniqueItems"),
  (schema, rng) => mutateComposition(schema, rng, "add-multipleOf"),
];

export function mutateSchema(rng, schema) {
  const candidate = clone(schema);
  const start = Math.floor(rng() * MUTATIONS.length);
  for (let offset = 0; offset < MUTATIONS.length; offset += 1) {
    const mutation = MUTATIONS[(start + offset) % MUTATIONS.length];
    const kind = mutation(candidate, rng);
    if (kind) return { schema: candidate, mutation: kind, decidable: true };
  }
  candidate.description = "fuzz-annotation";
  return { schema: candidate, mutation: "annotation", decidable: true };
}

function stampCandidateDialect(schema, dialect) {
  const cloned = clone(schema);
  if (cloned && typeof cloned === "object" && !Array.isArray(cloned)) cloned.$schema = dialectUri(dialect);
  return cloned;
}

function canonicalInputPairs() {
  return [
    {
      direction: "input",
      dialect: "draft-2020-12",
      candidateDialect: "draft-2020-12",
      mixed: false,
      baseline: { $schema: DRAFT_2020, type: "object", properties: { id: { type: "string" } } },
      candidate: { $schema: DRAFT_2020, type: "object", properties: { id: { type: "string" } }, required: ["id"] },
      mutation: "add-required",
      decidable: true,
    },
    {
      direction: "input",
      dialect: "draft-07",
      candidateDialect: "draft-07",
      mixed: false,
      baseline: { $schema: DRAFT_07, type: "string", enum: ["a", "b", "c"] },
      candidate: { $schema: DRAFT_07, type: "string", enum: ["a"] },
      mutation: "narrow-enum",
      decidable: true,
    },
    {
      direction: "input",
      dialect: "draft-2020-12",
      candidateDialect: "draft-2020-12",
      mixed: false,
      baseline: { $schema: DRAFT_2020, type: "object", properties: { id: { type: "string" } }, additionalProperties: true },
      candidate: { $schema: DRAFT_2020, type: "object", properties: { id: { type: "string" } }, additionalProperties: false },
      mutation: "close-additional",
      decidable: true,
    },
    {
      direction: "input",
      dialect: "draft-07",
      candidateDialect: "draft-07",
      mixed: false,
      baseline: { $schema: DRAFT_07, type: "integer", minimum: 0, exclusiveMinimum: 0 },
      candidate: { $schema: DRAFT_07, type: "integer", minimum: 10, exclusiveMinimum: 0 },
      mutation: "tighten-bound",
      decidable: true,
    },
    {
      direction: "input",
      dialect: "draft-2020-12",
      candidateDialect: "draft-2020-12",
      mixed: false,
      baseline: { $schema: DRAFT_2020, type: "object", properties: { name: { type: "string", minLength: 1 } } },
      candidate: { $schema: DRAFT_2020, type: "object", properties: { name: { type: "string", minLength: 1 } } },
      mutation: "identity",
      decidable: true,
    },
  ];
}

function canonicalOutputPairs() {
  return [
    {
      direction: "output",
      dialect: "draft-2020-12",
      candidateDialect: "draft-2020-12",
      mixed: false,
      baseline: {
        $schema: DRAFT_2020,
        type: "object",
        properties: { id: { type: "string" }, extra: { type: "string" } },
        required: ["id", "extra"],
      },
      candidate: {
        $schema: DRAFT_2020,
        type: "object",
        properties: { id: { type: "string" }, extra: { type: "string" } },
        required: ["id"],
      },
      mutation: "drop-required",
      decidable: true,
    },
    {
      direction: "output",
      dialect: "draft-07",
      candidateDialect: "draft-07",
      mixed: false,
      baseline: { $schema: DRAFT_07, type: "string", enum: ["a"] },
      candidate: { $schema: DRAFT_07, type: "string", enum: ["a", "b", "c"] },
      mutation: "widen-enum",
      decidable: true,
    },
    {
      direction: "output",
      dialect: "draft-2020-12",
      candidateDialect: "draft-2020-12",
      mixed: false,
      baseline: {
        $schema: DRAFT_2020,
        type: "object",
        properties: { id: { type: "string" } },
        additionalProperties: false,
      },
      candidate: {
        $schema: DRAFT_2020,
        type: "object",
        properties: { id: { type: "string" } },
        additionalProperties: true,
      },
      mutation: "open-additional",
      decidable: true,
    },
    {
      direction: "output",
      dialect: "draft-07",
      candidateDialect: "draft-07",
      mixed: false,
      baseline: { $schema: DRAFT_07, type: "integer", minimum: 10 },
      candidate: { $schema: DRAFT_07, type: "integer", minimum: 0 },
      mutation: "loosen-bound",
      decidable: true,
    },
    {
      direction: "output",
      dialect: "draft-2020-12",
      candidateDialect: "draft-2020-12",
      mixed: false,
      baseline: { $schema: DRAFT_2020, type: "object", properties: { name: { type: "string", minLength: 1 } } },
      candidate: { $schema: DRAFT_2020, type: "object", properties: { name: { type: "string", minLength: 1 } } },
      mutation: "identity",
      decidable: true,
    },
  ];
}

function canonicalMixedPairs(direction) {
  if (direction === "input") {
    return [
      {
        direction: "input",
        dialect: "draft-07",
        candidateDialect: "draft-2020-12",
        mixed: true,
        baseline: { $schema: DRAFT_07, type: "string", enum: ["a", "b", "c"] },
        candidate: { $schema: DRAFT_2020, type: "string", enum: ["a"] },
        mutation: "narrow-enum",
        decidable: true,
      },
      {
        direction: "input",
        dialect: "draft-2020-12",
        candidateDialect: "draft-07",
        mixed: true,
        baseline: { $schema: DRAFT_2020, type: "object", properties: { id: { type: "string" } } },
        candidate: { $schema: DRAFT_07, type: "object", properties: { id: { type: "string" } }, required: ["id"] },
        mutation: "add-required",
        decidable: true,
      },
    ];
  }
  return [
    {
      direction: "output",
      dialect: "draft-07",
      candidateDialect: "draft-2020-12",
      mixed: true,
      baseline: { $schema: DRAFT_07, type: "string", enum: ["a"] },
      candidate: { $schema: DRAFT_2020, type: "string", enum: ["a", "fuzz-extra"] },
      mutation: "widen-enum",
      decidable: true,
    },
    {
      direction: "output",
      dialect: "draft-2020-12",
      candidateDialect: "draft-07",
      mixed: true,
      baseline: {
        $schema: DRAFT_2020,
        type: "object",
        properties: { id: { type: "string" } },
        required: ["id"],
        additionalProperties: false,
      },
      candidate: {
        $schema: DRAFT_07,
        type: "object",
        properties: { id: { type: "string" } },
        additionalProperties: true,
      },
      mutation: "drop-required",
      decidable: true,
    },
  ];
}

function generateDirectionPairs(rng, direction, count, mixedCount) {
  const canonical = direction === "input" ? canonicalInputPairs() : canonicalOutputPairs();
  const mixedCanonical = canonicalMixedPairs(direction);
  const pairs = [...canonical, ...mixedCanonical].slice(0, count);
  const mixedTarget = Math.min(mixedCount, count);
  while (pairs.filter((pair) => pair.mixed).length < mixedTarget && pairs.length < count) {
    const baselineDialect = rng() < 0.5 ? "draft-2020-12" : "draft-07";
    const candidateDialect = baselineDialect === "draft-07" ? "draft-2020-12" : "draft-07";
    const baseline = generatePortableSchema(rng, baselineDialect);
    const mutated = mutateSchema(rng, baseline);
    pairs.push({
      direction,
      dialect: baselineDialect,
      candidateDialect,
      mixed: true,
      baseline,
      candidate: stampCandidateDialect(mutated.schema, candidateDialect),
      mutation: mutated.mutation,
      decidable: mutated.decidable,
    });
  }
  while (pairs.length < count) {
    const dialect = rng() < 0.5 ? "draft-2020-12" : "draft-07";
    const baseline = generateSchema(rng, dialect, 0, true);
    const mutated = mutateSchema(rng, baseline);
    pairs.push({
      direction,
      dialect,
      candidateDialect: dialect,
      mixed: false,
      baseline,
      candidate: mutated.schema,
      mutation: mutated.mutation,
      decidable: mutated.decidable,
    });
  }
  return pairs;
}

export function generateFuzzPairs(seed = FUZZ_SEED, count = INPUT_PAIR_COUNT) {
  const rng = mulberry32(seed);
  return generateDirectionPairs(rng, "input", count, Math.min(MIXED_INPUT_PAIRS, count));
}

export function generateFuzzCampaign(
  seed = FUZZ_SEED,
  inputCount = INPUT_PAIR_COUNT,
  outputCount = OUTPUT_PAIR_COUNT,
) {
  const rng = mulberry32(seed);
  return {
    input: generateDirectionPairs(rng, "input", inputCount, Math.min(MIXED_INPUT_PAIRS, inputCount)),
    output: generateDirectionPairs(rng, "output", outputCount, Math.min(MIXED_OUTPUT_PAIRS, outputCount)),
  };
}

function randomValue(rng, depth = 0) {
  const kind = Math.floor(rng() * (depth > 1 ? 5 : 8));
  if (kind === 0) return null;
  if (kind === 1) return chance(rng, 0.5);
  if (kind === 2) return Math.floor(rng() * 21) - 5;
  if (kind === 3) return pick(rng, ["", "a", "id", "fuzz", "red", "ok"]);
  if (kind === 4) return [];
  if (kind === 5) return [randomValue(rng, depth + 1), randomValue(rng, depth + 1)];
  if (kind === 6) return {};
  return {
    id: pick(rng, ["a", "id", ""]),
    name: "n",
    count: Math.floor(rng() * 8),
    flag: chance(rng, 0.5),
    mode: pick(rng, ["on", "off", "a"]),
    extra: "x",
    __fuzz_extra__: 1,
  };
}

function directedSamples(schema, rng, depth = 0) {
  const out = [];
  if (schema === true || schema === undefined) return [null, {}, "a", 1];
  if (schema === false) return [];
  const node = objectSchema(schema);
  if (!node) return [];
  if (node.$ref && (node.$defs?.Node || node.definitions?.Node)) {
    return directedSamples(node.$defs?.Node ?? node.definitions.Node, rng, depth + 1);
  }
  if ("const" in node) out.push(node.const);
  if (Array.isArray(node.enum)) out.push(...node.enum);
  const types = Array.isArray(node.type) ? node.type : node.type ? [node.type] : [];
  if (types.includes("string") || node.minLength !== undefined || node.maxLength !== undefined) {
    const min = typeof node.minLength === "number" ? node.minLength : 0;
    out.push("a".repeat(min), "a".repeat(min + 1), "");
  }
  if (types.includes("integer") || types.includes("number") || node.minimum !== undefined) {
    const min = typeof node.minimum === "number" ? node.minimum : 0;
    out.push(min, min + 1, min - 1, 0);
  }
  if (types.includes("boolean")) out.push(true, false);
  if (types.includes("null")) out.push(null);
  if (types.includes("object") || node.properties || node.required) {
    const base = {};
    for (const [key, child] of Object.entries(node.properties ?? {})) {
      const childSamples = directedSamples(child, rng, depth + 1);
      if (childSamples.length > 0) base[key] = childSamples[0];
    }
    out.push({ ...base }, { ...base, __fuzz_extra__: 1 }, {});
    if (Array.isArray(node.required)) {
      for (const key of node.required) {
        const missing = { ...base };
        delete missing[key];
        out.push(missing);
      }
    }
  }
  if (types.includes("array") || node.items !== undefined || node.prefixItems !== undefined) {
    const itemSchema = Array.isArray(node.items) ? node.items[0] : node.items ?? node.prefixItems?.[0] ?? true;
    const itemSamples = directedSamples(itemSchema, rng, depth + 1);
    const item = itemSamples[0] ?? "a";
    const min = typeof node.minItems === "number" ? node.minItems : 0;
    out.push([], [item], Array.from({ length: Math.max(min, 1) }, () => item), [item, item]);
  }
  if (Array.isArray(node.anyOf) || Array.isArray(node.oneOf) || Array.isArray(node.allOf)) {
    for (const branch of [...(node.anyOf ?? []), ...(node.oneOf ?? []), ...(node.allOf ?? [])]) {
      out.push(...directedSamples(branch, rng, depth + 1));
    }
  }
  if (depth < 2) out.push(randomValue(rng));
  return out;
}

export function sampleInstances(rng, count = SAMPLES_PER_PAIR, schema, extraSchema) {
  const samples = [
    null,
    true,
    false,
    0,
    1,
    -1,
    10,
    "",
    "a",
    "id",
    [],
    [1, 1],
    ["a"],
    {},
    { id: "a" },
    { id: "a", extra: 1 },
    { id: "a", name: "n", count: 2, flag: true, mode: "on" },
    { mode: "on", extra: "x" },
  ];
  if (schema !== undefined) samples.push(...directedSamples(schema, rng));
  if (extraSchema !== undefined) samples.push(...directedSamples(extraSchema, rng));
  while (samples.length < count) samples.push(randomValue(rng));
  return samples;
}

function createAjv(dialect) {
  const Ctor = dialect === "draft-2020-12" ? Ajv2020 : Ajv;
  const ajv = new Ctor({
    strict: false,
    allErrors: false,
    validateFormats: true,
    allowUnionTypes: true,
    validateSchema: false,
  });
  try {
    addFormats(ajv);
  } catch {
    // Formats stay optional.
  }
  return ajv;
}

export function compileAjv(schema, dialect = dialectFromSchema(schema)) {
  try {
    const ajv = createAjv(dialect === "draft-04" ? "draft-07" : dialect);
    const validate = ajv.compile(schema);
    return {
      ok: true,
      validate: (value) => {
        try {
          return validate(value) === true;
        } catch {
          return false;
        }
      },
    };
  } catch {
    return { ok: false, validate: () => false };
  }
}

export function worstSeverity(findings) {
  if (findings.some((finding) => finding.severity === "breaking")) return "breaking";
  if (findings.some((finding) => finding.severity === "review")) return "review";
  return "compatible";
}

function emptyDirectionStats() {
  return {
    pairs: 0,
    mixed: 0,
    draft07: 0,
    draft2020: 0,
    compiled: 0,
    skippedCompile: 0,
    ajvConfirmedBreaks: 0,
    falseNegatives: 0,
    decidableMisses: 0,
    reviewFallbacks: 0,
    breakingFindings: 0,
    certifiedFindings: 0,
    falseWitnesses: 0,
    counterexamples: [],
  };
}

function witnessHolds(finding, direction, oldAjv, newAjv) {
  const witness = finding.witness;
  if (witness === undefined) return false;
  const oldValid = oldAjv.validate(witness) === true;
  const newValid = newAjv.validate(witness) === true;
  const mode =
    finding.witnessDirection ??
    (direction === "input" ? "input-rejected" : "output-violated");
  if (mode === "output-violated") return newValid === true && oldValid === false;
  return oldValid === true && newValid === false;
}

function runDirectionOracle(pairs, direction, compareSchema, rng, samplesPerPair) {
  const summary = emptyDirectionStats();
  summary.pairs = pairs.length;

  for (const [index, pair] of pairs.entries()) {
    if (pair.mixed) summary.mixed += 1;
    if (pair.dialect === "draft-07" || pair.candidateDialect === "draft-07") summary.draft07 += 1;
    if (pair.dialect === "draft-2020-12" || pair.candidateDialect === "draft-2020-12") summary.draft2020 += 1;

    const baseline = clone(pair.baseline);
    const candidate = clone(pair.candidate);
    const oldDialect = dialectFromSchema(baseline);
    const newDialect = dialectFromSchema(candidate);
    const oldAjv = compileAjv(baseline, oldDialect);
    const newAjv = compileAjv(candidate, newDialect);
    if (!oldAjv.ok || !newAjv.ok) {
      summary.skippedCompile += 1;
      continue;
    }
    summary.compiled += 1;
    const samples = sampleInstances(rng, samplesPerPair, baseline, candidate);
    let distinguishing;
    for (const sample of samples) {
      const oldValid = oldAjv.validate(sample) === true;
      const newValid = newAjv.validate(sample) === true;
      const broken =
        direction === "input" ? oldValid && !newValid : newValid && !oldValid;
      if (broken) {
        distinguishing = sample;
        break;
      }
    }

    const findings = [];
    compareSchema(clone(baseline), clone(candidate), direction, "fuzz", "/schema", findings);
    const worst = worstSeverity(findings);
    if (distinguishing !== undefined) {
      summary.ajvConfirmedBreaks += 1;
      if (worst === "compatible") {
        summary.falseNegatives += 1;
        if (summary.counterexamples.length < 8) {
          summary.counterexamples.push({
            index,
            direction,
            mutation: pair.mutation,
            dialect: pair.dialect,
            candidateDialect: pair.candidateDialect,
            mixed: pair.mixed,
            baseline,
            candidate,
            witness: distinguishing,
            findings,
          });
        }
      } else if (pair.decidable && worst !== "breaking") {
        summary.decidableMisses += 1;
        if (summary.counterexamples.length < 8) {
          summary.counterexamples.push({
            index,
            direction,
            mutation: pair.mutation,
            dialect: pair.dialect,
            candidateDialect: pair.candidateDialect,
            mixed: pair.mixed,
            baseline,
            candidate,
            witness: distinguishing,
            worst,
            findings,
          });
        }
      } else if (worst === "review") {
        summary.reviewFallbacks += 1;
      }
    }

    for (const finding of findings) {
      if (finding.severity !== "breaking") continue;
      summary.breakingFindings += 1;
      if (finding.witnessCertified !== true) continue;
      summary.certifiedFindings += 1;
      if (!witnessHolds(finding, direction, oldAjv, newAjv)) {
        summary.falseWitnesses += 1;
        if (summary.counterexamples.length < 8) {
          summary.counterexamples.push({
            index,
            kind: "witness",
            direction,
            finding,
            oldDialect,
            newDialect,
            oldValid: oldAjv.validate(finding.witness),
            newValid: newAjv.validate(finding.witness),
          });
        }
      }
    }
  }

  return summary;
}

export function runDifferentialOracle(options) {
  const {
    compareSchema,
    seed = FUZZ_SEED,
    inputPairCount = INPUT_PAIR_COUNT,
    outputPairCount = OUTPUT_PAIR_COUNT,
    pairCount,
    samplesPerPair = SAMPLES_PER_PAIR,
  } = options;
  const campaign = generateFuzzCampaign(
    seed,
    pairCount !== undefined && options.inputPairCount === undefined ? Math.max(pairCount, INPUT_PAIR_COUNT) : inputPairCount,
    outputPairCount,
  );
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const input = runDirectionOracle(campaign.input, "input", compareSchema, rng, samplesPerPair);
  const output = runDirectionOracle(campaign.output, "output", compareSchema, rng, samplesPerPair);
  return {
    input,
    output,
    pairs: input.pairs + output.pairs,
    compiled: input.compiled + output.compiled,
    skippedCompile: input.skippedCompile + output.skippedCompile,
    ajvConfirmedBreaks: input.ajvConfirmedBreaks + output.ajvConfirmedBreaks,
    falseNegatives: input.falseNegatives + output.falseNegatives,
    decidableMisses: input.decidableMisses + output.decidableMisses,
    reviewFallbacks: input.reviewFallbacks + output.reviewFallbacks,
    breakingFindings: input.breakingFindings + output.breakingFindings,
    certifiedFindings: input.certifiedFindings + output.certifiedFindings,
    falseWitnesses: input.falseWitnesses + output.falseWitnesses,
    certifyFailures: input.falseWitnesses + output.falseWitnesses,
    counterexamples: [...input.counterexamples, ...output.counterexamples].slice(0, 12),
  };
}

function formatDirection(label, stats) {
  const rate =
    stats.breakingFindings === 0 ? "n/a" : `${((stats.certifiedFindings / stats.breakingFindings) * 100).toFixed(1)}%`;
  return [
    `${label} pairs: ${stats.pairs} (mixed-dialect ${stats.mixed}, draft-07 involved ${stats.draft07}, draft-2020-12 involved ${stats.draft2020})`,
    `${label} ajv-compiled pairs: ${stats.compiled}`,
    `${label} skipped uncompilable: ${stats.skippedCompile}`,
    `${label} ajv-confirmed breaks: ${stats.ajvConfirmedBreaks}`,
    `${label} false-negative count: ${stats.falseNegatives}`,
    `${label} false-witness count: ${stats.falseWitnesses}`,
    `${label} decidable misses: ${stats.decidableMisses}`,
    `${label} review fallbacks: ${stats.reviewFallbacks}`,
    `${label} breaking findings: ${stats.breakingFindings}`,
    `${label} witness certification rate: ${rate} (${stats.certifiedFindings}/${stats.breakingFindings})`,
  ].join("\n");
}

export function formatSummary(summary) {
  const input = summary.input ?? emptyDirectionStats();
  const output = summary.output ?? emptyDirectionStats();
  const rate =
    summary.breakingFindings === 0
      ? "n/a"
      : `${((summary.certifiedFindings / summary.breakingFindings) * 100).toFixed(1)}%`;
  return [
    formatDirection("input", input),
    formatDirection("output", output),
    `total pairs fuzzed: ${summary.pairs} (input ${input.pairs}, output ${output.pairs})`,
    `ajv-compiled pairs: ${summary.compiled}`,
    `skipped uncompilable: ${summary.skippedCompile}`,
    `ajv-confirmed breaks: ${summary.ajvConfirmedBreaks}`,
    `false-negative count: ${summary.falseNegatives}`,
    `false-witness count: ${summary.falseWitnesses ?? summary.certifyFailures ?? 0}`,
    `decidable misses: ${summary.decidableMisses}`,
    `review fallbacks: ${summary.reviewFallbacks}`,
    `breaking findings: ${summary.breakingFindings}`,
    `witness certification rate: ${rate} (${summary.certifiedFindings}/${summary.breakingFindings})`,
  ].join("\n");
}

async function loadBundledEngine() {
  const here = dirname(fileURLToPath(import.meta.url));
  const root = resolve(here, "..");
  const distIndex = join(root, "dist", "index.js");
  if (!existsSync(distIndex)) {
    throw new Error("dist/index.js is missing. Run `npm run build`, then `node scripts/fuzz-oracle.mjs`.");
  }
  const engine = await import(pathToFileURL(distIndex).href);
  for (const name of ["compareSchema", "certifyWitness", "createValidator", "detectDialect"]) {
    if (typeof engine[name] !== "function") {
      throw new Error(`dist/index.js does not export ${name}.`);
    }
  }
  return engine;
}

async function main() {
  const engine = await loadBundledEngine();
  const summary = runDifferentialOracle({
    compareSchema: engine.compareSchema,
    certifyWitness: engine.certifyWitness,
    createValidator: engine.createValidator,
    detectDialect: engine.detectDialect,
  });
  process.stdout.write(`${formatSummary(summary)}\n`);
  if (summary.falseNegatives > 0 || summary.falseWitnesses > 0) {
    process.stdout.write(`${JSON.stringify(summary.counterexamples, null, 2)}\n`);
    process.exitCode = 1;
  }
}

const invokedDirectly =
  process.env.VITEST !== "true" &&
  Boolean(process.argv[1]) &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  main().catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  });
}
