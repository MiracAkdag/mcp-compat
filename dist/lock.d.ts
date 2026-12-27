import type { AuthContext, CapturedCatalog, CatalogCache, LaunchProfile } from "./mcp/client.js";
import type { Finding, ToolDef } from "./types.js";
export declare const LOCKFILE_FORMAT = "mcp-catalog-compat.lock.v1";
export interface Lockfile {
    format: typeof LOCKFILE_FORMAT;
    protocolVersion: string;
    era: "modern" | "legacy";
    serverInfo?: {
        name: string;
        version?: string;
    };
    pagination: {
        pages: number;
        complete: true;
    };
    cache?: CatalogCache;
    launch?: LaunchProfile;
    auth?: AuthContext;
    tools: ToolDef[];
    hash: string;
}
export declare function hashCatalogFields(catalog: {
    protocolVersion: string;
    era: "modern" | "legacy";
    serverInfo?: {
        name: string;
        version?: string;
    };
    tools: ToolDef[];
}): string;
export declare function toLockfile(catalog: CapturedCatalog): Lockfile;
export declare function compareCaptureContext(baseline: {
    launch?: LaunchProfile;
    auth?: AuthContext;
}, candidate: {
    launch?: LaunchProfile;
    auth?: AuthContext;
}): Finding[];
export declare function serializeLockfile(catalog: CapturedCatalog): string;
export declare function writeLockfile(path: string, catalog: CapturedCatalog): void;
