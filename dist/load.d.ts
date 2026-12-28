import type { ToolDef } from "./types.js";
export declare const DEFAULT_CATALOG_MAX_BYTES: number;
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
    capabilities?: Record<string, unknown>;
    instructions?: string;
    pagination?: {
        pages: number;
        complete: boolean;
    };
    cache?: CatalogCacheFields;
    launch?: LaunchProfileFields;
    auth?: AuthContextFields;
    hash?: string;
    hashValid?: boolean;
}
export interface LoadCatalogOptions {
    rejectSymlinks?: boolean;
    maxBytes?: number;
}
export declare function loadToolsFromUnknown(value: unknown, source: string): ToolDef[];
export declare function loadToolsFile(path: string): ToolDef[];
export declare function loadCatalogFile(path: string, options?: LoadCatalogOptions): LoadedCatalog;
export declare function verifyLoadedHash(loaded: LoadedCatalog): {
    ok: boolean;
    expected?: string;
    actual: string;
};
