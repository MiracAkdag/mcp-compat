import AjvModule from "ajv";
import Ajv2020Module from "ajv/dist/2020.js";
import addFormatsModule from "ajv-formats";
import { detectDialect, dialectForAjv } from "./dialect.js";
import type { Schema, SchemaDialect } from "../types.js";

export type CertifyDirection = "input" | "output";
export type OutputCertifyMode = "output-violated" | "output-rejected";

export type ValidatorHandle =
  | { ok: true; validate: (value: unknown) => boolean }
  | { ok: false; reason: string };

type AjvLike = {
  compile: (schema: object | boolean) => ((value: unknown) => boolean) & { errors?: unknown };
  addMetaSchema?: (schema: object) => unknown;
  addSchema?: (schema: object, key?: string) => unknown;
};

type AjvConstructor = new (opts?: Record<string, unknown>) => AjvLike;

const compiled = new Map<string, ValidatorHandle>();

export function createValidator(schema: Schema, dialect?: SchemaDialect): ValidatorHandle {
  const resolved = dialect ?? detectDialect(schema);
  const cacheKey = `${resolved}\0${safeKey(schema)}`;
  const cached = compiled.get(cacheKey);
  if (cached) return cached;

  const built = compileValidator(schema, resolved);
  compiled.set(cacheKey, built);
  return built;
}

export function isValidAgainst(schema: Schema, value: unknown, dialect?: SchemaDialect): boolean | undefined {
  const validator = createValidator(schema, dialect ?? detectDialect(schema));
  if (!validator.ok) return undefined;
  try {
    return validator.validate(value);
  } catch {
    return undefined;
  }
}

/**
 * Independent Ajv oracle.
 * Input: witness is valid yesterday and rejected today.
 * Output default (`output-violated`): witness is valid today and rejected by yesterday's reader schema.
 * Output `output-rejected`: yesterday's guaranteed shape is no longer produced / no longer valid today.
 */
export function certifyWitness(
  baseline: Schema,
  candidate: Schema,
  witness: unknown,
  direction: CertifyDirection,
  baselineDialect?: SchemaDialect,
  candidateDialect?: SchemaDialect,
  mode?: OutputCertifyMode,
): boolean {
  const left = baselineDialect ?? detectDialect(baseline) ?? detectDialect(candidate);
  const right =
    candidateDialect ??
    (isRecord(candidate) && candidate.$schema !== undefined ? detectDialect(candidate) : left);
  const oldValid = isValidAgainst(baseline, witness, left);
  const newValid = isValidAgainst(candidate, witness, right);
  if (oldValid === undefined || newValid === undefined) return false;

  if (direction === "input") {
    return oldValid === true && newValid === false;
  }
  if (mode === "output-rejected") {
    return oldValid === true && newValid === false;
  }
  return newValid === true && oldValid === false;
}

export function validatorsAvailable(
  baseline: Schema,
  candidate: Schema,
  dialect?: SchemaDialect,
  candidateDialect?: SchemaDialect,
): boolean {
  const left = dialect ?? detectDialect(baseline);
  const right =
    candidateDialect ??
    (isRecord(candidate) && candidate.$schema !== undefined ? detectDialect(candidate) : left);
  return createValidator(baseline, left).ok && createValidator(candidate, right).ok;
}

function compileValidator(schema: Schema, dialect: SchemaDialect): ValidatorHandle {
  if (schema === true) return { ok: true, validate: () => true };
  if (schema === false) return { ok: true, validate: () => false };
  if (!isRecord(schema)) {
    return { ok: false, reason: "unavailable" };
  }

  try {
    const ajv = createAjv(dialect);
    if (!ajv) return { ok: false, reason: "unavailable" };
    const prepared = prepareForAjv(schema, dialect);
    const validate = ajv.compile(prepared as object);
    return {
      ok: true,
      validate: (value: unknown) => {
        try {
          return validate(value) === true;
        } catch {
          return false;
        }
      },
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (/no schema with key or ref|can't resolve reference|missing ref/i.test(message)) {
      return { ok: false, reason: "unavailable" };
    }
    return { ok: false, reason: "unavailable" };
  }
}

function createAjv(dialect: SchemaDialect): AjvLike | undefined {
  const AjvCtor = resolveCtor(dialectForAjv(dialect) === "draft-2020-12" ? Ajv2020Module : AjvModule);
  const addFormats = resolveFormats(addFormatsModule);
  if (!AjvCtor) return undefined;

  try {
    const ajv = new AjvCtor({
      strict: false,
      allErrors: false,
      validateFormats: true,
      allowUnionTypes: true,
      validateSchema: false,
    });
    if (addFormats) {
      try {
        addFormats(ajv);
      } catch {
        // Formats stay optional; compilation can still succeed for format-free schemas.
      }
    }
    return ajv;
  } catch {
    return undefined;
  }
}

function prepareForAjv(schema: Record<string, unknown>, dialect: SchemaDialect): Record<string, unknown> {
  const cloned = cloneJson(schema);
  if (!isRecord(cloned)) return schema;
  if (dialect === "draft-04") rewriteDraft04(cloned);
  return cloned;
}

function rewriteDraft04(node: Record<string, unknown>): void {
  if (node.exclusiveMinimum === true && typeof node.minimum === "number") {
    node.exclusiveMinimum = node.minimum;
    delete node.minimum;
  } else if (typeof node.exclusiveMinimum === "boolean") {
    delete node.exclusiveMinimum;
  }
  if (node.exclusiveMaximum === true && typeof node.maximum === "number") {
    node.exclusiveMaximum = node.maximum;
    delete node.maximum;
  } else if (typeof node.exclusiveMaximum === "boolean") {
    delete node.exclusiveMaximum;
  }

  visitChildSchemas(node, rewriteDraft04);
}

function visitChildSchemas(schema: Record<string, unknown>, visit: (node: Record<string, unknown>) => void): void {
  for (const key of ["properties", "patternProperties", "$defs", "definitions", "dependentSchemas"] as const) {
    const group = schema[key];
    if (!isRecord(group)) continue;
    for (const child of Object.values(group)) {
      if (isRecord(child)) visit(child);
    }
  }
  for (const key of [
    "additionalProperties",
    "unevaluatedProperties",
    "unevaluatedItems",
    "propertyNames",
    "contains",
    "not",
    "if",
    "then",
    "else",
    "additionalItems",
  ] as const) {
    const child = schema[key];
    if (isRecord(child)) visit(child);
  }
  if (isRecord(schema.items)) visit(schema.items);
  if (Array.isArray(schema.items)) {
    for (const child of schema.items) {
      if (isRecord(child)) visit(child);
    }
  }
  if (Array.isArray(schema.prefixItems)) {
    for (const child of schema.prefixItems) {
      if (isRecord(child)) visit(child);
    }
  }
  for (const key of ["anyOf", "oneOf", "allOf"] as const) {
    const branches = schema[key];
    if (!Array.isArray(branches)) continue;
    for (const child of branches) {
      if (isRecord(child)) visit(child);
    }
  }
}

function resolveCtor(mod: unknown): AjvConstructor | undefined {
  if (typeof mod === "function") return mod as AjvConstructor;
  if (isRecord(mod) && typeof mod.default === "function") return mod.default as AjvConstructor;
  if (isRecord(mod) && typeof mod.Ajv === "function") return mod.Ajv as AjvConstructor;
  return undefined;
}

function resolveFormats(mod: unknown): ((ajv: AjvLike) => unknown) | undefined {
  if (typeof mod === "function") return mod as (ajv: AjvLike) => unknown;
  if (isRecord(mod) && typeof mod.default === "function") return mod.default as (ajv: AjvLike) => unknown;
  return undefined;
}

function cloneJson(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value)) as unknown;
}

function safeKey(schema: Schema): string {
  try {
    return JSON.stringify(schema);
  } catch {
    return String(schema);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
