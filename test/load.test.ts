import { mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { LoadError, loadCatalogFile, loadToolsFile, loadToolsFromUnknown } from "../src/load.js";

describe("loadToolsFromUnknown", () => {
  it("accepts a JSON-RPC tools/list result", () => {
    const tools = loadToolsFromUnknown(
      { jsonrpc: "2.0", id: 1, result: { tools: [{ name: "ping" }] } },
      "memory",
    );
    expect(tools).toHaveLength(1);
    expect(tools[0]?.name).toBe("ping");
  });

  it("rejects duplicate names", () => {
    expect(() =>
      loadToolsFromUnknown({ tools: [{ name: "ping" }, { name: "ping" }] }, "memory"),
    ).toThrow(LoadError);
  });
});

describe("catalog files", () => {
  it("still loads old { tools: [] } files", () => {
    const path = writeTemp({ tools: [{ name: "legacy_file" }] });
    expect(loadToolsFile(path).map((tool) => tool.name)).toEqual(["legacy_file"]);
    const catalog = loadCatalogFile(path);
    expect(catalog.tools[0]?.name).toBe("legacy_file");
    expect(catalog.format).toBeUndefined();
    expect(catalog.hash).toBeUndefined();
  });

  it("loads a lockfile and keeps metadata", () => {
    const path = writeTemp({
      format: "mcp-catalog-compat.lock.v1",
      protocolVersion: "2026-07-28",
      era: "modern",
      serverInfo: { name: "fixture", version: "1.0.0" },
      pagination: { pages: 2, complete: true },
      cache: { ttlMs: 0, cacheScope: "private" },
      launch: { transport: "stdio", command: "node", args: ["server.js"] },
      auth: { envNames: ["MCP_TOKEN"] },
      tools: [{ name: "alpha" }],
      hash: "abc",
    });
    expect(loadToolsFile(path).map((tool) => tool.name)).toEqual(["alpha"]);
    const catalog = loadCatalogFile(path);
    expect(catalog.format).toBe("mcp-catalog-compat.lock.v1");
    expect(catalog.protocolVersion).toBe("2026-07-28");
    expect(catalog.era).toBe("modern");
    expect(catalog.serverInfo).toEqual({ name: "fixture", version: "1.0.0" });
    expect(catalog.pagination).toEqual({ pages: 2, complete: true });
    expect(catalog.cache).toEqual({ ttlMs: 0, cacheScope: "private" });
    expect(catalog.launch).toEqual({ transport: "stdio", command: "node", args: ["server.js"] });
    expect(catalog.auth).toEqual({ envNames: ["MCP_TOKEN"] });
    expect(catalog.hash).toBe("abc");
  });

  it("refuses a symlink only when rejectSymlinks is set", () => {
    const dir = mkdtempSync(join(tmpdir(), "mcp-compat-load-link-"));
    const target = join(dir, "catalog.json");
    const link = join(dir, "catalog-link.json");
    writeFileSync(target, `${JSON.stringify({ tools: [{ name: "linked" }] }, null, 2)}\n`, "utf8");
    try {
      symlinkSync(target, link);
    } catch (error) {
      const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
      if (code === "EPERM" || code === "EACCES") return;
      throw error;
    }
    expect(loadCatalogFile(link).tools[0]?.name).toBe("linked");
    expect(() => loadCatalogFile(link, { rejectSymlinks: true })).toThrow(LoadError);
  });

  it("rejects catalog files over the size cap", () => {
    const path = writeTemp({ tools: [{ name: "alpha", description: "x".repeat(64) }] });
    expect(() => loadCatalogFile(path, { maxBytes: 16 })).toThrow(/size limit/);
    expect(loadCatalogFile(path).tools[0]?.name).toBe("alpha");
  });
});

function writeTemp(value: unknown): string {
  const dir = mkdtempSync(join(tmpdir(), "mcp-compat-load-"));
  const path = join(dir, "catalog.json");
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  return path;
}
