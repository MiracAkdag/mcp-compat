import type { Schema } from "../types.js";
export interface OutputIssue {
    path: string;
    message: string;
}
export declare function validateStructuredContent(schema: Schema, value: unknown, path?: string): OutputIssue[];
