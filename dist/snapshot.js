import { captureHttp, captureStdio } from "./mcp/client.js";
import { serializeLockfile, writeLockfile } from "./lock.js";
export async function captureCatalog(target, options = {}) {
    if (target.transport === "stdio")
        return captureStdio(target.stdio, options);
    return captureHttp(target.http, options);
}
export function serializeCatalog(catalog) {
    return serializeLockfile(catalog);
}
export function writeCatalog(path, catalog) {
    writeLockfile(path, catalog);
}
