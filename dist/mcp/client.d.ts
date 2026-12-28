import type { ToolDef } from "../types.js";
import { type HttpTarget } from "./http.js";
import { type JsonRpcMessage } from "./jsonrpc.js";
import { type StdioTarget } from "./stdio.js";
export interface CaptureOptions {
    timeoutMs?: number;
}
export interface CatalogCache {
    ttlMs?: number;
    cacheScope?: string;
}
export interface LaunchProfile {
    transport: "stdio" | "http";
    command?: string;
    args?: string[];
    cwd?: string;
    url?: string;
}
export interface AuthContext {
    envNames?: string[];
    headerNames?: string[];
}
export interface CapturedCatalog {
    protocolVersion: string;
    era: "modern" | "legacy";
    serverInfo?: {
        name: string;
        version?: string;
    };
    capabilities?: Record<string, unknown>;
    instructions?: string;
    pagination: {
        pages: number;
        complete: true;
    };
    cache?: CatalogCache;
    launch?: LaunchProfile;
    auth?: AuthContext;
    tools: ToolDef[];
}
export declare function captureStdio(target: StdioTarget, options?: CaptureOptions): Promise<CapturedCatalog>;
export declare function captureHttp(target: HttpTarget, options?: CaptureOptions): Promise<CapturedCatalog>;
export declare function isValidDiscoverResult(message: JsonRpcMessage): boolean;
