import type { Finding, Schema } from "../types.js";
type Direction = "input" | "output";
export declare function compareSchema(baseline: Schema | undefined, candidate: Schema | undefined, direction: Direction, tool: string, path: string, findings: Finding[]): void;
export {};
