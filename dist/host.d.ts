import type { Finding, ToolDef } from "./types.js";
export declare const HOST_IDS: readonly ["claude-code", "cursor", "vscode", "raw"];
export type HostId = (typeof HOST_IDS)[number];
/** Claude Code assembled `mcp__<server>__<tool>` hard drop. Over this length the tool is omitted. */
export declare const CLAUDE_CODE_NAME_LIMIT = 128;
/**
 * Cursor combined server-key + tool-name warning budget.
 * Exceeding it is `review` here: later staff notes said the tool can still work
 * after a warning, and this module does not emulate hash truncation.
 */
export declare const CURSOR_NAME_WARNING_BUDGET = 60;
/**
 * VS Code MCP tool-id budget (`McpToolName.MaxLength`).
 * This module flags rewritten tool names over 64 as `review`. It does not
 * emulate prefix generation or the 64-character slice.
 */
export declare const VSCODE_NAME_BUDGET = 64;
export interface AssembleHostCatalogInput {
    host: HostId;
    serverKey: string;
    tools: ToolDef[];
}
export interface AssembleHostCatalogResult {
    tools: ToolDef[];
    findings: Finding[];
}
export declare class HostCatalogError extends Error {
    constructor(message: string);
}
/**
 * Apply documented name rewrite and budget rules for a named host.
 * Schemas are copied unchanged. This is not a full host emulator.
 */
export declare function assembleHostCatalog(input: AssembleHostCatalogInput): AssembleHostCatalogResult;
/** Parse the tiny fixture shape `{ host, serverKey, tools }`. */
export declare function loadHostCatalogFromUnknown(value: unknown, source: string): AssembleHostCatalogInput;
export declare function loadHostCatalogFile(path: string): AssembleHostCatalogInput;
/**
 * Split host findings so identical baseline drops are not reported twice.
 * Baseline-only findings stay tagged to the baseline catalog; candidate-only
 * findings stay tagged to the candidate.
 */
export declare function diffHostCatalogFindings(baseline: AssembleHostCatalogResult, candidate: AssembleHostCatalogResult): {
    baselineOnly: Finding[];
    candidateOnly: Finding[];
    shared: Finding[];
};
