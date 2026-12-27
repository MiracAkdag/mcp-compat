import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { loadCatalogFile, loadToolsFile } from "../src/load.js";
import { compareCaptureContext, hashCatalogFields, LOCKFILE_FORMAT, toLockfile } from "../src/lock.js";
import { captureCatalog, writeCatalog } from "../src/snapshot.js";

function fixture(name: string): string {
  return fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));
}

describe("lockfile", () => {
  it("roundtrips a captured catalog through a lockfile", async () => {
    const catalog = await captureCatalog({
      transport: "stdio",
      stdio: { command: process.execPath, args: [fixture("modern-stdio.mjs")] },
    });
    const dir = mkdtempSync(join(tmpdir(), "mcp-compat-lock-"));
    const path = join(dir, "mcp-tools.lock.json");
    writeCatalog(path, catalog);

    const saved = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
    expect(saved.format).toBe(LOCKFILE_FORMAT);
    expect(saved.capturedAt).toBeUndefined();
    expect(saved.protocolVersion).toBe("2026-07-28");
    expect(saved.era).toBe("modern");
    expect(saved.pagination).toEqual({ pages: 3, complete: true });
    expect(saved.cache).toEqual({ ttlMs: 0, cacheScope: "private" });
    expect(saved.hash).toBe(hashCatalogFields(catalog));
    expect(toLockfile(catalog).hash).toBe(saved.hash);

    const loaded = loadCatalogFile(path);
    expect(loaded.format).toBe(LOCKFILE_FORMAT);
    expect(loaded.hash).toBe(saved.hash);
    expect(loaded.tools.map((tool) => tool.name)).toEqual(["alpha", "beta", "gamma"]);
    expect(loadToolsFile(path).map((tool) => tool.name)).toEqual(["alpha", "beta", "gamma"]);
    expect(loaded.protocolVersion).toBe(catalog.protocolVersion);
    expect(loaded.era).toBe(catalog.era);
    expect(loaded.serverInfo?.name).toBe("modern-fixture");
    expect(loaded.pagination).toEqual({ pages: 3, complete: true });
    expect(loaded.cache).toEqual({ ttlMs: 0, cacheScope: "private" });
    expect(saved.launch).toEqual({
      transport: "stdio",
      command: process.execPath,
      args: [fixture("modern-stdio.mjs")],
    });
    expect(loaded.launch).toEqual(saved.launch);
  });

  it("reports review when launch or auth context differs", () => {
    const findings = compareCaptureContext(
      {
        launch: { transport: "stdio", command: "node", args: ["a.js"] },
        auth: { envNames: ["TOKEN_A"] },
      },
      {
        launch: { transport: "stdio", command: "node", args: ["b.js"] },
        auth: { envNames: ["TOKEN_B"] },
      },
    );
    expect(findings.map((finding) => finding.code)).toEqual([
      "LAUNCH_PROFILE_CHANGED",
      "AUTH_CONTEXT_CHANGED",
    ]);
    expect(findings.every((finding) => finding.severity === "review")).toBe(true);

    const dropped = compareCaptureContext(
      { auth: { envNames: ["TOKEN_A"] } },
      {},
    );
    expect(dropped.map((finding) => finding.code)).toEqual(["AUTH_CONTEXT_CHANGED"]);
  });
});
