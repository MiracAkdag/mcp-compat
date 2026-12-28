import type { TraceEntry } from "./replay.js";
export type ExtractOptions = {
    stripKeys?: string[];
    dedupe?: boolean;
    maxBytes?: number;
    rejectSymlinks?: boolean;
};
export type ExtractResult = {
    traces: TraceEntry[];
    scannedLines: number;
    skippedLines: number;
    duplicatesRemoved: number;
};
export declare const DEFAULT_EXTRACT_MAX_BYTES: number;
export declare const REDACTED_VALUE = "[redacted]";
export declare class ExtractError extends Error {
    constructor(message: string);
}
/**
 * Extracts `tools/call` requests from JSONL, a JSON array, `{ messages: [...] }`,
 * or mixed server logs. Blank lines are ignored. A line is skipped when it
 * yields no valid `tools/call` request.
 */
export declare function extractTracesFromText(text: string, options?: Omit<ExtractOptions, "maxBytes" | "rejectSymlinks">): ExtractResult;
export declare function extractTracesFromFile(path: string, options?: ExtractOptions): ExtractResult;
export declare function formatTracesJsonl(traces: TraceEntry[]): string;
