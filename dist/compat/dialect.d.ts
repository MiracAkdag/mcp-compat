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
/** Default MCP 2025/2026 catalogs omit `$schema`; treat those as Draft 2020-12. */
export declare function detectDialect(schema: Schema | undefined): SchemaDialect;
export declare function dialectForAjv(dialect: SchemaDialect): "draft-2020-12" | "draft-07" | "draft-04";
/**
 * Tightest lower bound from `minimum` and `exclusiveMinimum`.
 * Draft-04 uses boolean `exclusiveMinimum` as a modifier of `minimum`.
 */
export declare function effectiveMinimum(schema: Record<string, unknown>, dialect: SchemaDialect): NumericBound | undefined;
/** Tightest upper bound from `maximum` and `exclusiveMaximum`. */
export declare function effectiveMaximum(schema: Record<string, unknown>, dialect: SchemaDialect): NumericBound | undefined;
export declare function exclusiveBoundActive(schema: Record<string, unknown>, dialect: SchemaDialect, kind: BoundKind): boolean;
/**
 * Draft-07 tuple arrays live in `items` with `additionalItems`.
 * Draft 2020-12 uses `prefixItems` plus schema-valued `items`.
 */
export declare function tupleView(schema: Record<string, unknown>, dialect: SchemaDialect): TupleView;
export declare function schemaAcceptsArrays(schema: Schema): boolean;
export declare function schemaAcceptsObjects(schema: Schema): boolean;
