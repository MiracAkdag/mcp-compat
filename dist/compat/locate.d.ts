/**
 * Follow a finding path into both schemas, and put a value found at a nested node back into a root instance.
 * Only `properties`, `items` and `prefixItems` are followed: under those a nested value has one place in the root.
 */
import type { Schema, SchemaDialect } from "../types.js";
export type Step = {
    kind: "property";
    name: string;
} | {
    kind: "item";
    index?: number;
};
export interface Node {
    baseline: Schema;
    candidate: Schema;
    /** Steps from the root to this node. */
    steps: Step[];
}
/** Every node along `path` below the root, deepest first. */
export declare function nodesAlong(baseline: Schema, candidate: Schema, path: string): Node[];
/** A root instance of `root` with `value` at the end of `steps`. The caller still has to validate it. */
export declare function placeAt(root: Schema, steps: Step[], value: unknown, dialect: SchemaDialect): unknown;
