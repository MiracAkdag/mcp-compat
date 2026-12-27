import { type CapturedCatalog, type CaptureOptions } from "./mcp/client.js";
import type { HttpTarget } from "./mcp/http.js";
import type { StdioTarget } from "./mcp/stdio.js";
export type SnapshotTarget = {
    transport: "stdio";
    stdio: StdioTarget;
} | {
    transport: "http";
    http: HttpTarget;
};
export declare function captureCatalog(target: SnapshotTarget, options?: CaptureOptions): Promise<CapturedCatalog>;
export declare function serializeCatalog(catalog: CapturedCatalog): string;
export declare function writeCatalog(path: string, catalog: CapturedCatalog): void;
