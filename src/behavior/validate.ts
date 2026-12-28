import type { Schema } from "../types.js";

export interface OutputIssue {
  path: string;
  message: string;
}

export function validateStructuredContent(schema: Schema, value: unknown, path = "/structuredContent"): OutputIssue[] {
  return validate(schema, value, path);
}

function validate(schema: Schema, value: unknown, path: string): OutputIssue[] {
  if (schema === true) return [];
  if (schema === false) {
    return [{ path, message: "outputSchema rejects every value." }];
  }
  if (!isRecord(schema)) {
    return [{ path, message: "outputSchema is not a usable schema object." }];
  }

  if ("const" in schema && !sameJson(schema.const, value)) {
    return [{ path, message: `Value does not equal const ${shortJson(schema.const)}.` }];
  }
  if (Array.isArray(schema.enum) && !schema.enum.some((item) => sameJson(item, value))) {
    return [{ path, message: "Value is not in the declared enum." }];
  }

  const typeIssue = checkType(schema.type, value, path);
  if (typeIssue) return [typeIssue];

  const issues: OutputIssue[] = [];
  if (typeof value === "number" && Number.isFinite(value)) {
    issues.push(...checkNumericBounds(schema, value, path));
  }
  if (isRecord(value) && (schema.type === "object" || schema.type === undefined || hasObjectKeywords(schema))) {
    issues.push(...validateObject(schema, value, path));
    return issues;
  }
  if (Array.isArray(value)) {
    issues.push(...validateArray(schema, value, path));
  }
  return issues;
}

function validateObject(schema: Record<string, unknown>, value: Record<string, unknown>, path: string): OutputIssue[] {
  const issues: OutputIssue[] = [];
  const required = Array.isArray(schema.required)
    ? schema.required.filter((item): item is string => typeof item === "string")
    : [];
  const properties = isRecord(schema.properties) ? schema.properties : {};

  for (const name of required) {
    if (!(name in value)) {
      issues.push({
        path: `${path}/${escapePointer(name)}`,
        message: `Required output field "${name}" is missing from structuredContent.`,
      });
    }
  }

  for (const [name, child] of Object.entries(value)) {
    const childSchema = properties[name];
    if (childSchema === undefined) continue;
    if (isSchema(childSchema)) {
      issues.push(...validate(childSchema, child, `${path}/${escapePointer(name)}`));
    }
  }
  return issues;
}

function validateArray(schema: Record<string, unknown>, value: unknown[], path: string): OutputIssue[] {
  if (Array.isArray(schema.prefixItems)) {
    return validateTuple(schema.prefixItems, schema.items, value, path);
  }
  if (Array.isArray(schema.items)) {
    return validateTuple(schema.items, schema.additionalItems, value, path);
  }
  if (isSchema(schema.items)) {
    return value.flatMap((item, index) => validate(schema.items as Schema, item, `${path}/${index}`));
  }
  return [];
}

function validateTuple(
  tuple: unknown[],
  rest: unknown,
  value: unknown[],
  path: string,
): OutputIssue[] {
  const issues: OutputIssue[] = [];
  const prefix = Math.min(tuple.length, value.length);
  for (let index = 0; index < prefix; index += 1) {
    const slot = tuple[index];
    if (isSchema(slot)) {
      issues.push(...validate(slot, value[index], `${path}/${index}`));
    }
  }
  if (isSchema(rest)) {
    for (let index = tuple.length; index < value.length; index += 1) {
      issues.push(...validate(rest, value[index], `${path}/${index}`));
    }
  }
  return issues;
}

function checkNumericBounds(schema: Record<string, unknown>, value: number, path: string): OutputIssue[] {
  const issues: OutputIssue[] = [];
  if (typeof schema.minimum === "number" && value < schema.minimum) {
    issues.push({
      path,
      message: `structuredContent ${value} is less than minimum ${schema.minimum}.`,
    });
  }
  if (typeof schema.exclusiveMinimum === "number" && value <= schema.exclusiveMinimum) {
    issues.push({
      path,
      message: `structuredContent ${value} is not greater than exclusiveMinimum ${schema.exclusiveMinimum}.`,
    });
  }
  if (typeof schema.maximum === "number" && value > schema.maximum) {
    issues.push({
      path,
      message: `structuredContent ${value} is greater than maximum ${schema.maximum}.`,
    });
  }
  if (typeof schema.exclusiveMaximum === "number" && value >= schema.exclusiveMaximum) {
    issues.push({
      path,
      message: `structuredContent ${value} is not less than exclusiveMaximum ${schema.exclusiveMaximum}.`,
    });
  }
  return issues;
}

function checkType(type: unknown, value: unknown, path: string): OutputIssue | undefined {
  const types = typeSet(type);
  if (!types) return undefined;
  if ([...types].some((item) => jsonTypeMatches(item, value))) return undefined;
  return {
    path,
    message: `structuredContent has JSON type ${jsonTypeName(value)}, expected ${[...types].sort().join(" | ")}.`,
  };
}

function jsonTypeMatches(type: string, value: unknown): boolean {
  if (type === "string") return typeof value === "string";
  if (type === "boolean") return typeof value === "boolean";
  if (type === "number") return typeof value === "number" && Number.isFinite(value);
  if (type === "integer") return typeof value === "number" && Number.isInteger(value);
  if (type === "object") return isRecord(value);
  if (type === "array") return Array.isArray(value);
  if (type === "null") return value === null;
  return false;
}

function jsonTypeName(value: unknown): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number" && Number.isInteger(value)) return "integer";
  return typeof value;
}

function typeSet(value: unknown): Set<string> | null {
  if (typeof value === "string") return new Set([value]);
  if (Array.isArray(value) && value.every((item) => typeof item === "string")) return new Set(value);
  return null;
}

function hasObjectKeywords(schema: Record<string, unknown>): boolean {
  return "properties" in schema || "required" in schema;
}

function isSchema(value: unknown): value is Schema {
  return value === true || value === false || isRecord(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function sameJson(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b) return false;
  if (a === null || b === null) return a === b;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((item, index) => sameJson(item, b[index]));
  }
  if (isRecord(a) && isRecord(b)) {
    const leftKeys = Object.keys(a);
    const rightKeys = Object.keys(b);
    if (leftKeys.length !== rightKeys.length) return false;
    for (const key of leftKeys) {
      if (!Object.hasOwn(b, key)) return false;
      if (!sameJson(a[key], b[key])) return false;
    }
    return true;
  }
  return false;
}

function shortJson(value: unknown): string {
  const text = JSON.stringify(value);
  return text.length > 80 ? `${text.slice(0, 77)}...` : text;
}

function escapePointer(value: string): string {
  return value.replaceAll("~", "~0").replaceAll("/", "~1");
}
