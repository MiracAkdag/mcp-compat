import type { SchemaDialect, ToolDef } from "./types.js";
export type TraceEntry = {
    id?: string;
    tool: string;
    arguments: Record<string, unknown>;
    timestamp?: string;
};
export type TraceStatus = "ok" | "broken" | "unvalidated";
export type TraceOutcome = {
    id?: string;
    tool: string;
    status: TraceStatus;
    reason?: string;
    code?: "TOOL_REMOVED" | "TASK_SUPPORT_REQUIRED" | "INVALID_ARGUMENTS" | "SCHEMA_UNCOMPILABLE";
    dialect?: SchemaDialect;
};
export type ReplaySummary = {
    total: number;
    ok: number;
    broken: number;
    unvalidated: number;
    uniqueTools: number;
    brokenTools: string[];
};
export type ReplayResult = {
    schemaVersion: "mcp-catalog-compat.replay.v1";
    summary: ReplaySummary;
    outcomes: TraceOutcome[];
};
export declare const REPLAY_SCHEMA_VERSION: "mcp-catalog-compat.replay.v1";
export declare const DEFAULT_TRACES_MAX_BYTES: number;
export declare class ReplayError extends Error {
    constructor(message: string);
}
export interface LoadTracesFileOptions {
    maxBytes?: number;
    rejectSymlinks?: boolean;
}
export declare function loadTracesFile(path: string, options?: LoadTracesFileOptions): TraceEntry[];
export declare function replayTraces(tools: ToolDef[], traces: TraceEntry[]): ReplayResult;
export declare function formatReplayText(result: ReplayResult): string;
export declare function formatReplayJson(result: ReplayResult): string;
