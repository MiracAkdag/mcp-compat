import type { Schema } from "../types.js";
export type ArgGeneration = {
    ok: true;
    value: Record<string, unknown>;
} | {
    ok: false;
    reason: string;
};
export declare function generateMinimalArgs(schema: Schema | undefined): ArgGeneration;
export declare function requiredPropertyNames(schema: Schema | undefined): string[];
