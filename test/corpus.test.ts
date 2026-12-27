import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { compareTools } from "../src/compat/tools.js";
import { loadCatalogFile } from "../src/load.js";

const corpusDir = fileURLToPath(new URL("../corpus", import.meta.url));

interface CorpusServer {
  name: string;
  version: string;
  file?: string;
  era?: string;
  protocolVersion?: string;
  toolCount?: number;
  capturedAt?: string;
  launch?: unknown;
  skipped?: string;
  synthetic?: boolean;
}

interface CorpusIndex {
  capturedAt: string;
  servers: CorpusServer[];
}

interface PairIndex {
  capturedAt: string;
  snapshots: CorpusServer[];
  pairs: Array<{
    id: string;
    baseline: string;
    candidate: string;
    breaking: string[];
  }>;
  skipped: CorpusServer[];
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8")) as unknown;
}

function assertSnapshot(server: CorpusServer): void {
  expect(typeof server.name).toBe("string");
  expect(server.name.length).toBeGreaterThan(0);
  expect(typeof server.version).toBe("string");
  expect(server.version.length).toBeGreaterThan(0);
  expect(typeof server.capturedAt).toBe("string");
  expect(server.launch).toBeDefined();

  if (server.skipped && !server.file) {
    expect(server.skipped.length).toBeGreaterThan(0);
    return;
  }

  expect(typeof server.file).toBe("string");
  expect(server.era === "modern" || server.era === "legacy").toBe(true);
  expect(typeof server.protocolVersion).toBe("string");
  expect(typeof server.toolCount).toBe("number");

  const snapshotPath = join(corpusDir, server.file!);
  expect(existsSync(snapshotPath), snapshotPath).toBe(true);
  const snapshot = readJson(snapshotPath) as {
    tools?: unknown;
    format?: unknown;
    era?: unknown;
    protocolVersion?: unknown;
    hash?: unknown;
  };
  expect(Array.isArray(snapshot.tools), `${server.file} tools`).toBe(true);
  expect((snapshot.tools as unknown[]).length).toBe(server.toolCount);
  expect(snapshot.format).toBe("mcp-catalog-compat.lock.v1");
  expect(snapshot.era).toBe(server.era);
  expect(snapshot.protocolVersion).toBe(server.protocolVersion);
  expect(typeof snapshot.hash).toBe("string");
  expect(String(snapshot.hash)).toMatch(/^[0-9a-f]{64}$/);
}

describe("pinned tools/list corpus", () => {
  it("has an index with the documented fields and committed tools arrays", () => {
    const indexPath = join(corpusDir, "index.json");
    expect(existsSync(indexPath), "corpus/index.json").toBe(true);

    const index = readJson(indexPath) as CorpusIndex;
    expect(typeof index.capturedAt).toBe("string");
    expect(Array.isArray(index.servers)).toBe(true);
    expect(index.servers.length).toBeGreaterThan(0);

    let snapshots = 0;
    for (const server of index.servers) {
      assertSnapshot(server);
      if (server.file && !server.skipped) snapshots += 1;
    }

    expect(snapshots).toBeGreaterThan(0);
  });

  it("keeps every committed snapshot on a tools array", () => {
    const files = readdirSync(corpusDir).filter((name) => name.endsWith(".json") && name !== "index.json");
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const snapshot = readJson(join(corpusDir, file)) as { tools?: unknown };
      expect(Array.isArray(snapshot.tools), `${file} tools`).toBe(true);
    }

    const pairsDir = join(corpusDir, "pairs");
    const pairFiles = readdirSync(pairsDir).filter((name) => name.endsWith(".json") && name !== "index.json");
    expect(pairFiles.length).toBeGreaterThan(0);
    for (const file of pairFiles) {
      const snapshot = readJson(join(pairsDir, file)) as { tools?: unknown; launch?: { command?: string } };
      expect(Array.isArray(snapshot.tools), `${file} tools`).toBe(true);
      if (snapshot.launch?.command) {
        expect(snapshot.launch.command.includes("\\") || snapshot.launch.command.includes("/")).toBe(false);
      }
    }
  });

  it("records historical breaking pairs with the documented rule ids", () => {
    const pairsIndex = readJson(join(corpusDir, "pairs", "index.json")) as PairIndex;
    expect(typeof pairsIndex.capturedAt).toBe("string");
    expect(pairsIndex.snapshots.length).toBeGreaterThan(0);
    expect(pairsIndex.pairs.length).toBeGreaterThan(0);

    for (const snapshot of pairsIndex.snapshots) assertSnapshot(snapshot);
    for (const skipped of pairsIndex.skipped) {
      expect(typeof skipped.skipped).toBe("string");
      expect(skipped.file).toBeUndefined();
    }

    for (const pair of pairsIndex.pairs) {
      const baseline = loadCatalogFile(join(corpusDir, pair.baseline));
      const candidate = loadCatalogFile(join(corpusDir, pair.candidate));
      const result = compareTools(baseline.tools, candidate.tools);
      const codes = new Set(result.findings.filter((finding) => finding.severity === "breaking").map((finding) => finding.code));
      for (const code of pair.breaking) {
        expect(codes.has(code), `${pair.id} ${code}`).toBe(true);
      }
    }

    const playwright = compareTools(
      loadCatalogFile(join(corpusDir, "pairs/playwright-mcp@0.0.71.json")).tools,
      loadCatalogFile(join(corpusDir, "pairs/playwright-mcp@0.0.72.json")).tools,
    );
    expect(playwright.findings.some((finding) => finding.code === "TOOL_REMOVED" && finding.tool === "browser_run_code")).toBe(
      true,
    );

    const chrome = compareTools(
      loadCatalogFile(join(corpusDir, "pairs/chrome-devtools-mcp@1.7.0.json")).tools,
      loadCatalogFile(join(corpusDir, "pairs/chrome-devtools-mcp@1.8.0.json")).tools,
    );
    expect(
      chrome.findings.some(
        (finding) => finding.code === "REQUIRED_ADDED" && finding.path === "/tools/click/inputSchema/properties/pageId",
      ),
    ).toBe(true);
  });
});
