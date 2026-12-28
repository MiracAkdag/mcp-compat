import type { Schema, SchemaDialect } from "../types.js";

export type BoundKind = "min" | "max";

export interface NumericBound {
  value: number;
  inclusive: boolean;
  label: string;
}

export interface TupleView {
  prefix: Schema[];
  rest: Schema;
  tuple: boolean;
}

const DRAFT_2020 = /2020-12/;
const DRAFT_2019 = /2019-09/;
const DRAFT_07 = /draft-0?7/;
const DRAFT_04 = /draft-0?4/;

/** Default MCP 2025/2026 catalogs omit `$schema`; treat those as Draft 2020-12. */
export function detectDialect(schema: Schema | undefined): SchemaDialect {
  if (schema === undefined || typeof schema === "boolean") return "draft-2020-12";
  if (!isRecord(schema)) return "unknown";
  const raw = schema.$schema;
  if (raw === undefined) return "draft-2020-12";
  if (typeof raw !== "string" || raw.length === 0) return "unknown";
  const lowered = raw.toLowerCase();
  if (DRAFT_2020.test(lowered) || DRAFT_2019.test(lowered)) return "draft-2020-12";
  if (DRAFT_07.test(lowered)) return "draft-07";
  if (DRAFT_04.test(lowered)) return "draft-04";
  return "unknown";
}

export function dialectForAjv(dialect: SchemaDialect): "draft-2020-12" | "draft-07" | "draft-04" {
  if (dialect === "draft-07" || dialect === "draft-04") return dialect;
  return "draft-2020-12";
}

/**
 * Tightest lower bound from `minimum` and `exclusiveMinimum`.
 * Draft-04 uses boolean `exclusiveMinimum` as a modifier of `minimum`.
 */
export function effectiveMinimum(
  schema: Record<string, unknown>,
  dialect: SchemaDialect,
): NumericBound | undefined {
  return effectiveBound(schema, dialect, "min");
}

/** Tightest upper bound from `maximum` and `exclusiveMaximum`. */
export function effectiveMaximum(
  schema: Record<string, unknown>,
  dialect: SchemaDialect,
): NumericBound | undefined {
  return effectiveBound(schema, dialect, "max");
}

export function exclusiveBoundActive(
  schema: Record<string, unknown>,
  dialect: SchemaDialect,
  kind: BoundKind,
): boolean {
  const exclusive = schema[kind === "min" ? "exclusiveMinimum" : "exclusiveMaximum"];
  if (typeof exclusive === "number" && Number.isFinite(exclusive)) return true;
  if (dialect === "draft-04" && exclusive === true) {
    const inclusive = schema[kind === "min" ? "minimum" : "maximum"];
    return typeof inclusive === "number" && Number.isFinite(inclusive);
  }
  return false;
}

/**
 * Draft-07 tuple arrays live in `items` with `additionalItems`.
 * Draft 2020-12 uses `prefixItems` plus schema-valued `items`.
 */
export function tupleView(schema: Record<string, unknown>, dialect: SchemaDialect): TupleView {
  if (dialect !== "draft-2020-12" && Array.isArray(schema.items)) {
    const prefix = schema.items.map((entry) => asSchema(entry));
    const rest = "additionalItems" in schema ? asSchema(schema.additionalItems) : true;
    return { prefix, rest, tuple: true };
  }

  const prefix = Array.isArray(schema.prefixItems) ? schema.prefixItems.map((entry) => asSchema(entry)) : [];
  if (prefix.length > 0) {
    const rest = "items" in schema ? asSchema(schema.items) : true;
    return { prefix, rest, tuple: true };
  }

  const rest = "items" in schema ? asSchema(schema.items) : true;
  return { prefix: [], rest, tuple: false };
}

export function schemaAcceptsArrays(schema: Schema): boolean {
  if (schema === true) return true;
  if (schema === false) return false;
  if (!isRecord(schema)) return false;
  if (schema.type === undefined) return true;
  if (schema.type === "array") return true;
  if (Array.isArray(schema.type) && schema.type.includes("array")) return true;
  return false;
}

export function schemaAcceptsObjects(schema: Schema): boolean {
  if (schema === true) return true;
  if (schema === false) return false;
  if (!isRecord(schema)) return false;
  if (schema.type === undefined) return true;
  if (schema.type === "object") return true;
  if (Array.isArray(schema.type) && schema.type.includes("object")) return true;
  return false;
}

function effectiveBound(
  schema: Record<string, unknown>,
  dialect: SchemaDialect,
  kind: BoundKind,
): NumericBound | undefined {
  const inclusiveKey = kind === "min" ? "minimum" : "maximum";
  const exclusiveKey = kind === "min" ? "exclusiveMinimum" : "exclusiveMaximum";
  const candidates: NumericBound[] = [];

  const inclusive = schema[inclusiveKey];
  const exclusive = schema[exclusiveKey];

  if (dialect === "draft-04") {
    if (typeof inclusive === "number" && Number.isFinite(inclusive)) {
      const exclusiveFlag = exclusive === true;
      candidates.push(bound(inclusive, !exclusiveFlag, kind));
    }
    if (typeof exclusive === "number" && Number.isFinite(exclusive)) {
      candidates.push(bound(exclusive, false, kind));
    }
  } else {
    if (typeof inclusive === "number" && Number.isFinite(inclusive)) {
      candidates.push(bound(inclusive, true, kind));
    }
    if (typeof exclusive === "number" && Number.isFinite(exclusive)) {
      candidates.push(bound(exclusive, false, kind));
    }
  }

  if (candidates.length === 0) return undefined;
  const tightest = candidates.reduce((best, next) => (stricter(next, best, kind) ? next : best));
  return integerValued(schema) ? normalizeIntegerBound(tightest, kind) : tightest;
}

function integerValued(schema: Record<string, unknown>): boolean {
  if (schema.type === "integer") return true;
  return Array.isArray(schema.type) && schema.type.includes("integer") && !schema.type.includes("number");
}

/**
 * Integers make exclusive bounds interchangeable with the next inclusive integer:
 * `exclusiveMinimum: k` ⇔ `minimum: floor(k) + 1`, and
 * `exclusiveMaximum: k` ⇔ `maximum: ceil(k) - 1`.
 */
function normalizeIntegerBound(boundValue: NumericBound, kind: BoundKind): NumericBound {
  if (kind === "min") {
    const value = boundValue.inclusive ? Math.ceil(boundValue.value) : Math.floor(boundValue.value) + 1;
    return bound(value, true, kind);
  }
  const value = boundValue.inclusive ? Math.floor(boundValue.value) : Math.ceil(boundValue.value) - 1;
  return bound(value, true, kind);
}

function bound(value: number, inclusive: boolean, kind: BoundKind): NumericBound {
  const symbol = kind === "min" ? (inclusive ? ">=" : ">") : inclusive ? "<=" : "<";
  return { value, inclusive, label: `${symbol} ${value}` };
}

function stricter(candidate: NumericBound, current: NumericBound, kind: BoundKind): boolean {
  if (kind === "min") {
    if (candidate.value > current.value) return true;
    if (candidate.value < current.value) return false;
    return !candidate.inclusive && current.inclusive;
  }
  if (candidate.value < current.value) return true;
  if (candidate.value > current.value) return false;
  return !candidate.inclusive && current.inclusive;
}

function asSchema(value: unknown): Schema {
  if (typeof value === "boolean") return value;
  if (isRecord(value)) return value;
  return true;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
