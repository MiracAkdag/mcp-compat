import type { Schema } from "../types.js";

const COMPOSITION = ["anyOf", "oneOf", "allOf", "not", "$ref", "if", "then", "else"] as const;
const OBJECT_KEYS = new Set([
  "type",
  "properties",
  "required",
  "additionalProperties",
  "title",
  "description",
  "$comment",
  "$schema",
  "$id",
]);
const PROPERTY_KEYS = new Set([
  "type",
  "enum",
  "const",
  "title",
  "description",
  "default",
  "examples",
  "$comment",
  "minLength",
  "minimum",
  "exclusiveMinimum",
  "format",
]);
const FORMAT_LITERALS: Record<string, string> = {
  email: "user@example.com",
  uri: "https://example.com/",
  date: "2020-01-01",
  "date-time": "2020-01-01T00:00:00Z",
  uuid: "00000000-0000-4000-8000-000000000000",
};

export type ArgGeneration =
  | { ok: true; value: Record<string, unknown> }
  | { ok: false; reason: string };

export function generateMinimalArgs(schema: Schema | undefined): ArgGeneration {
  if (schema === undefined) {
    return fail("Tool has no inputSchema, so a valid argument object cannot be proven.");
  }
  if (schema === true || schema === false) {
    return fail("Boolean schemas are not proven argument generators.");
  }
  if (hasComposition(schema)) {
    return fail("inputSchema uses anyOf, $ref, or other composition, so arguments are not generated.");
  }
  if (!isGeneratableObject(schema)) {
    return fail("Minimal arguments are generated only for an object inputSchema.");
  }

  const required = requiredNames(schema);
  if (!required.ok) return required;

  const properties = asRecord(schema.properties);
  const value: Record<string, unknown> = {};
  for (const name of required.names) {
    const property = properties[name];
    if (property === undefined) {
      return fail(`Required property "${name}" has no schema, so a value cannot be proven.`);
    }
    const generated = generateProperty(property, name);
    if (!generated.ok) return generated;
    value[name] = generated.value;
  }
  return { ok: true, value };
}

export function requiredPropertyNames(schema: Schema | undefined): string[] {
  if (schema === undefined || schema === true || schema === false) return [];
  if (!isRecord(schema)) return [];
  const required = schema.required;
  if (!Array.isArray(required)) return [];
  return required.filter((item): item is string => typeof item === "string" && item.length > 0);
}

function isGeneratableObject(schema: Record<string, unknown>): boolean {
  if (!isObjectType(schema.type)) return false;
  if (
    schema.additionalProperties !== undefined &&
    schema.additionalProperties !== true &&
    schema.additionalProperties !== false
  ) {
    return false;
  }
  for (const key of Object.keys(schema)) {
    if (!OBJECT_KEYS.has(key)) return false;
  }
  if (schema.properties !== undefined && !isRecord(schema.properties)) return false;
  return true;
}

function requiredNames(
  schema: Record<string, unknown>,
): { ok: true; names: string[] } | { ok: false; reason: string } {
  if (schema.required === undefined) return { ok: true, names: [] };
  if (!Array.isArray(schema.required)) {
    return fail("inputSchema.required must be an array of property names.");
  }
  const names: string[] = [];
  for (const item of schema.required) {
    if (typeof item !== "string" || item.length === 0) {
      return fail("inputSchema.required must contain non-empty strings.");
    }
    names.push(item);
  }
  return { ok: true, names };
}

function generateProperty(
  schema: unknown,
  name: string,
): { ok: true; value: unknown } | { ok: false; reason: string } {
  if (schema === true || schema === false || !isRecord(schema)) {
    return fail(`Required property "${name}" does not have a proven primitive schema.`);
  }
  if (hasComposition(schema)) {
    return fail(`Required property "${name}" uses anyOf, $ref, or other composition.`);
  }
  for (const key of Object.keys(schema)) {
    if (!PROPERTY_KEYS.has(key)) {
      return fail(`Required property "${name}" has keyword "${key}", which is outside the proven subset.`);
    }
  }

  if ("const" in schema) {
    if (!isJsonPrimitive(schema.const)) {
      return fail(`Required property "${name}" has a non-primitive const.`);
    }
    if (!valueMatchesType(schema.const, schema.type) || !valueSatisfiesConstraints(schema.const, schema)) {
      return fail(`Required property "${name}" const does not match its declared type or constraints.`);
    }
    return { ok: true, value: schema.const };
  }

  if ("enum" in schema) {
    if (!Array.isArray(schema.enum) || schema.enum.length === 0) {
      return fail(`Required property "${name}" enum is empty or invalid.`);
    }
    const match = schema.enum.find(
      (item) => isJsonPrimitive(item) && valueMatchesType(item, schema.type) && valueSatisfiesConstraints(item, schema),
    );
    if (match === undefined) {
      return fail(`Required property "${name}" enum has no proven primitive value.`);
    }
    return { ok: true, value: match };
  }

  const type = schema.type;
  if (type === "string" || (type === undefined && typeof schema.format === "string")) {
    const generated = generateString(schema);
    if (generated === undefined) {
      return fail(`Required property "${name}" string constraints cannot be satisfied with a proven value.`);
    }
    return { ok: true, value: generated };
  }
  if (type === "number" || type === "integer") {
    const generated = generateNumber(schema, type === "integer");
    if (generated === undefined) {
      return fail(`Required property "${name}" numeric constraints cannot be satisfied with a proven value.`);
    }
    return { ok: true, value: generated };
  }
  if (type === "boolean") return { ok: true, value: true };
  return fail(
    `Required property "${name}" must be string, number, integer, boolean, enum, or const.`,
  );
}

function generateString(schema: Record<string, unknown>): string | undefined {
  let value = "mcp-compat";
  if (schema.format !== undefined) {
    if (typeof schema.format !== "string" || FORMAT_LITERALS[schema.format] === undefined) return undefined;
    value = FORMAT_LITERALS[schema.format]!;
  }
  if (schema.minLength !== undefined) {
    if (typeof schema.minLength !== "number" || !Number.isInteger(schema.minLength) || schema.minLength < 0) {
      return undefined;
    }
    if (value.length < schema.minLength) {
      if (schema.format !== undefined) return undefined;
      value = value.padEnd(schema.minLength, "x");
    }
  }
  if (!valueSatisfiesConstraints(value, schema)) return undefined;
  return value;
}

function generateNumber(schema: Record<string, unknown>, integer: boolean): number | undefined {
  let value = 1;
  if (typeof schema.minimum === "number" && Number.isFinite(schema.minimum)) {
    value = Math.max(value, integer ? Math.ceil(schema.minimum) : schema.minimum);
  }
  if (typeof schema.exclusiveMinimum === "number" && Number.isFinite(schema.exclusiveMinimum)) {
    const next = integer ? Math.floor(schema.exclusiveMinimum) + 1 : exclusiveNext(schema.exclusiveMinimum);
    value = Math.max(value, next);
  }
  if (integer && !Number.isInteger(value)) value = Math.ceil(value);
  if (!Number.isFinite(value) || !valueSatisfiesConstraints(value, schema)) return undefined;
  return value;
}

function exclusiveNext(bound: number): number {
  const candidate = bound + 1;
  return candidate > bound ? candidate : bound + Number.EPSILON;
}

function valueSatisfiesConstraints(value: unknown, schema: Record<string, unknown>): boolean {
  if (typeof value === "string") {
    if (typeof schema.minLength === "number" && value.length < schema.minLength) return false;
    if (typeof schema.format === "string" && !formatMatches(schema.format, value)) return false;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    if (typeof schema.minimum === "number" && value < schema.minimum) return false;
    if (typeof schema.exclusiveMinimum === "number" && value <= schema.exclusiveMinimum) return false;
  }
  return true;
}

function formatMatches(format: string, value: string): boolean {
  if (format === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  if (format === "uri") {
    try {
      const url = new URL(value);
      return url.protocol.length > 1;
    } catch {
      return false;
    }
  }
  if (format === "date") return /^\d{4}-\d{2}-\d{2}$/.test(value);
  if (format === "date-time") return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value);
  if (format === "uuid") {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
  }
  return false;
}

function hasComposition(schema: Record<string, unknown>): boolean {
  return COMPOSITION.some((key) => key in schema);
}

function isObjectType(type: unknown): boolean {
  if (type === "object") return true;
  return Array.isArray(type) && type.length === 1 && type[0] === "object";
}

function valueMatchesType(value: unknown, type: unknown): boolean {
  if (type === undefined) return true;
  if (type === "string") return typeof value === "string";
  if (type === "boolean") return typeof value === "boolean";
  if (type === "number") return typeof value === "number";
  if (type === "integer") return typeof value === "number" && Number.isInteger(value);
  return false;
}

function isJsonPrimitive(value: unknown): boolean {
  return (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean" ||
    (typeof value === "number" && Number.isFinite(value))
  );
}

function asRecord(value: unknown): Record<string, unknown> {
  return isRecord(value) ? value : {};
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function fail(reason: string): { ok: false; reason: string } {
  return { ok: false, reason };
}
