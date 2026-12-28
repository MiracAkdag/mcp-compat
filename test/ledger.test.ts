import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  COMPLETENESS_LEDGER,
  findUnledgeredKeywords,
  getLedgerEntry,
  getLedgerSummary,
} from "../src/compat/ledger.js";
import type { Schema } from "../src/types.js";

const corpusDir = fileURLToPath(new URL("../corpus", import.meta.url));

describe("completeness ledger", () => {
  it("keeps every ledger entry unique, documented, and summarized", () => {
    const keys = COMPLETENESS_LEDGER.map((entry) => `${entry.domain}:${entry.name}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const entry of COMPLETENESS_LEDGER) {
      expect(entry.note.trim().length).toBeGreaterThan(0);
      expect(["proven", "witnessed", "review", "annotation", "excluded"]).toContain(entry.status);
    }
    const summary = getLedgerSummary();
    expect(summary.proven + summary.witnessed + summary.review + summary.annotation + summary.excluded).toBe(
      COMPLETENESS_LEDGER.length,
    );
    expect(getLedgerEntry("oneOf", "json-schema")?.status).toBe("witnessed");
    expect(getLedgerEntry("execution.taskSupport", "mcp-tool")?.status).toBe("proven");
    expect(getLedgerEntry("ttlMs", "mcp-catalog")?.status).toBe("excluded");
  });

  it("finds no unledgered JSON Schema keywords in corpus snapshots", () => {
    const files = [
      ...jsonFiles(corpusDir),
      ...jsonFiles(join(corpusDir, "pairs")),
    ];
    expect(files.length).toBeGreaterThan(0);

    const missing = new Set<string>();
    for (const file of files) {
      const snapshot = JSON.parse(readFileSync(file, "utf8")) as { tools?: Array<{ inputSchema?: Schema; outputSchema?: Schema }> };
      for (const tool of snapshot.tools ?? []) {
        for (const keyword of findUnledgeredKeywords(tool.inputSchema ?? {})) missing.add(`${file}:input:${keyword}`);
        for (const keyword of findUnledgeredKeywords(tool.outputSchema ?? {})) missing.add(`${file}:output:${keyword}`);
      }
    }
    expect([...missing]).toEqual([]);
  });
});

function jsonFiles(dir: string): string[] {
  return readdirSync(dir)
    .filter((name) => name.endsWith(".json") && name !== "index.json")
    .map((name) => join(dir, name));
}
