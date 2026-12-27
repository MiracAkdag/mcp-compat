import { captureHttp, captureStdio, type CapturedCatalog, type CaptureOptions } from "./mcp/client.js";
import type { HttpTarget } from "./mcp/http.js";
import type { StdioTarget } from "./mcp/stdio.js";
import { serializeLockfile, writeLockfile } from "./lock.js";

export type SnapshotTarget =
  | { transport: "stdio"; stdio: StdioTarget }
  | { transport: "http"; http: HttpTarget };

export async function captureCatalog(
  target: SnapshotTarget,
  options: CaptureOptions = {},
): Promise<CapturedCatalog> {
  if (target.transport === "stdio") return captureStdio(target.stdio, options);
  return captureHttp(target.http, options);
}

export function serializeCatalog(catalog: CapturedCatalog): string {
  return serializeLockfile(catalog);
}

export function writeCatalog(path: string, catalog: CapturedCatalog): void {
  writeLockfile(path, catalog);
}
