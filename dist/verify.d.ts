import { type ClientConfig, type ConfiguredServer } from "./client-config.js";
import { type Lockfile } from "./lock.js";
import type { CompareResult } from "./types.js";
export declare const MCP_LOCK_FORMAT = "mcp-catalog-compat.mcplock.v1";
export declare const DEFAULT_LOCK_FILE = "mcp.lock.json";
export interface McpLock {
    format: typeof MCP_LOCK_FORMAT;
    servers: Record<string, Lockfile>;
}
export interface CaptureRun {
    captured: Record<string, Lockfile>;
    failed: Record<string, string>;
}
export interface VerifyOptions {
    timeoutMs: number;
    reportDescriptions: boolean;
    env?: Record<string, string | undefined>;
}
export interface VerifyReport {
    servers: Record<string, CompareResult>;
    failed: Record<string, string>;
}
export declare class McpLockError extends Error {
}
export declare function captureServers(config: ClientConfig, servers: ConfiguredServer[], options: VerifyOptions): Promise<CaptureRun>;
export declare function writeMcpLock(path: string, servers: Record<string, Lockfile>): void;
export declare function loadMcpLock(path: string): McpLock;
export declare function verifyServers(config: ClientConfig, lock: McpLock, options: VerifyOptions): Promise<VerifyReport>;
