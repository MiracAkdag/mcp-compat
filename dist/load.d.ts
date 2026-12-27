import type { ToolDef } from "./types.js";
export interface CatalogCacheFields {
    ttlMs?: number;
    cacheScope?: string;
}
export declare class LoadError extends Error {
    constructor(message: string);
}
export interface LaunchProfileFields {
    transport: "stdio" | "http";
    command?: string;
    args?: string[];
    cwd?: string;
    url?: string;
}
export interface AuthContextFields {
    envNames?: string[];
    headerNames?: string[];
}
export interface LoadedCatalog {
    tools: ToolDef[];
    format?: string;
    protocolVersion?: string;
    era?: "modern" | "legacy";
    serverInfo?: {
        name: string;
        version?: string;
    };
    pagination?: {
        pages: number;
        complete: boolean;
    };
    cache?: CatalogCacheFields;
    launch?: LaunchProfileFields;
    auth?: AuthContextFields;
    hash?: string;
}
export declare function loadToolsFromUnknown(value: unknown, source: string): ToolDef[];
export declare function loadToolsFile(path: string): ToolDef[];
export declare function loadCatalogFile(path: string): LoadedCatalog;
