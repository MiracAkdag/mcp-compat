import type { CompareOptions, CompareResult, Finding, ToolDef } from "../types.js";
export declare function compareTools(baseline: ToolDef[], candidate: ToolDef[], options?: CompareOptions): CompareResult;
export declare function worstSeverity(findings: Finding[]): "breaking" | "review" | "compatible";
