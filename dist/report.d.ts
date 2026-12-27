import type { CompareResult } from "./types.js";
export declare function formatText(result: CompareResult): string;
export declare function formatJson(result: CompareResult): string;
export declare function formatMarkdown(result: CompareResult): string;
export declare function formatSarif(result: CompareResult, baselinePath?: string): string;
