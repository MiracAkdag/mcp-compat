import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv from "ajv";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { describe, expect, it } from "vitest";
import { findUnledgeredKeywords } from "../src/compat/ledger.js";
import { compareTools } from "../src/compat/tools.js";
import { loadCatalogFile } from "../src/load.js";
import { verifyLockfileHash } from "../src/lock.js";
import type { Finding, Schema, ToolDef } from "../src/types.js";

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
  transport?: "stdio" | "http";
  language?: "python" | "js/ts" | "go";
  url?: string;
}

interface CorpusIndex {
  capturedAt: string;
  servers: CorpusServer[];
}

interface LabeledPair {
  id: string;
  title?: string;
  kind: "upgrade" | "migration";
  expectedVerdict: "breaking" | "compatible" | "review";
  baseline: string;
  candidate: string;
  breaking: string[];
}

/** Catalog-only `compareTools` counts. CLI `compare` also appends lockfile capture-context review findings. */
const LABELED_PAIR_COUNTS: Record<
  string,
  { breaking: number; review: number; compatible: number; breakingCodes: string[] }
> = {
  "playwright-rename": {
    breaking: 3,
    review: 1,
    compatible: 2,
    breakingCodes: ["PROPERTY_REMOVED", "TOOL_REMOVED"],
  },
  "context7-major": {
    breaking: 2,
    review: 1,
    compatible: 1,
    breakingCodes: ["REQUIRED_ADDED", "TOOL_REMOVED"],
  },
  "chrome-pageId": {
    breaking: 27,
    review: 9,
    compatible: 2,
    breakingCodes: ["PROPERTY_REMOVED", "REQUIRED_ADDED"],
  },
  "github-consolidation": {
    breaking: 29,
    review: 98,
    compatible: 83,
    breakingCodes: [
      "ENUM_NARROWED",
      "MAXIMUM_ADDED",
      "MINIMUM_ADDED",
      "MIN_LENGTH_ADDED",
      "PROPERTY_REMOVED",
      "REQUIRED_ADDED",
      "TOOL_REMOVED",
    ],
  },
  "playwright-0.0.72-to-0.0.88": {
    breaking: 1,
    review: 5,
    compatible: 8,
    breakingCodes: ["REQUIRED_ADDED"],
  },
  "chrome-1.8.0-to-1.17.0": {
    breaking: 47,
    review: 8,
    compatible: 19,
    breakingCodes: [
      "ADDITIONAL_PROPERTIES_CLOSED",
      "ENUM_NARROWED",
      "MAXIMUM_ADDED",
      "MINIMUM_ADDED",
      "PROPERTY_REMOVED",
      "TYPE_NARROWED",
    ],
  },
  "context7-2.0.0-to-4.9.20": {
    breaking: 0,
    review: 6,
    compatible: 4,
    breakingCodes: [],
  },
  "python-time-2026.7.10-to-2026.12.25": {
    breaking: 0,
    review: 2,
    compatible: 5,
    breakingCodes: [],
  },
  "python-fetch-2026.7.10-to-2026.12.25": {
    breaking: 0,
    review: 1,
    compatible: 1,
    breakingCodes: [],
  },
  "python-git-2026.7.10-to-2026.12.25": {
    breaking: 5,
    review: 5,
    compatible: 3,
    breakingCodes: ["MINIMUM_ADDED", "MIN_ITEMS_ADDED"],
  },
};

const HTTP_SNAPSHOTS = [
  "http-cloudflare-docs.json",
  "http-deepwiki.json",
  "http-openai-docs.json",
  "http-microsoft-learn.json",
  "http-astro-docs.json",
  "http-gitmcp-docs.json",
  "http-aws-marketplace.json",
  "http-context7.json",
];

const PYTHON_SNAPSHOTS = [
  "python-mcp-server-time@2026.12.25.json",
  "python-mcp-server-fetch@2026.12.25.json",
  "python-mcp-server-git@2026.12.25.json",
  "pairs/python-mcp-server-time@2026.7.10.json",
  "pairs/python-mcp-server-fetch@2026.7.10.json",
  "pairs/python-mcp-server-git@2026.7.10.json",
];

interface PairIndex {
  capturedAt: string;
  snapshots: CorpusServer[];
  pairs: LabeledPair[];
  skipped: CorpusServer[];
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8")) as unknown;
}

function isSnapshotJson(name: string): boolean {
  return name.endsWith(".json") && name !== "index.json" && !name.endsWith("-index.json");
}

function snapshotFiles(): string[] {
  const files: string[] = [];
  for (const name of readdirSync(corpusDir)) {
    if (isSnapshotJson(name)) files.push(name);
  }
  const pairsDir = join(corpusDir, "pairs");
  for (const name of readdirSync(pairsDir)) {
    if (isSnapshotJson(name)) files.push(join("pairs", name).replaceAll("\\", "/"));
  }
  return files.sort();
}

function assertSnapshot(server: CorpusServer): void {
  expect(typeof server.name).toBe("string");
  expect(server.name.length).toBeGreaterThan(0);
  expect(typeof server.version).toBe("string");
  expect(server.version.length).toBeGreaterThan(0);
  expect(typeof server.capturedAt).toBe("string");
  expect(server.launch ?? server.url).toBeDefined();
  expect(server.transport === "stdio" || server.transport === "http").toBe(true);
  if (server.transport === "http") {
    expect(typeof server.url).toBe("string");
    expect(server.url!.length).toBeGreaterThan(0);
  } else {
    expect(server.language === "python" || server.language === "js/ts" || server.language === "go").toBe(true);
  }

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

function breakingCodes(findings: Finding[]): string[] {
  return [...new Set(findings.filter((finding) => finding.severity === "breaking").map((finding) => finding.code))].sort();
}

function isSchemaFinding(finding: Finding): boolean {
  return /\/(inputSchema|outputSchema)(\/|$)/.test(finding.path);
}

function schemaForFinding(tools: ToolDef[], finding: Finding): Schema | undefined {
  if (!finding.tool) return undefined;
  const tool = tools.find((item) => item.name === finding.tool);
  if (!tool) return undefined;
  if (finding.path.includes("/outputSchema")) return tool.outputSchema as Schema | undefined;
  return (tool.inputSchema ?? { type: "object" }) as Schema;
}

function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function dialectFromSchema(schema: Schema): "draft-2020-12" | "draft-07" | "draft-04" {
  if (schema === undefined || typeof schema === "boolean") return "draft-2020-12";
  if (!schema || typeof schema !== "object" || Array.isArray(schema)) return "draft-2020-12";
  const raw = schema.$schema;
  if (typeof raw !== "string" || raw.length === 0) return "draft-2020-12";
  const lowered = raw.toLowerCase();
  if (lowered.includes("draft-07") || lowered.includes("draft-7") || lowered.includes("draft07")) return "draft-07";
  if (lowered.includes("draft-04") || lowered.includes("draft-4") || lowered.includes("draft04")) return "draft-04";
  return "draft-2020-12";
}

function compileIndependentAjv(schema: Schema): { ok: true; validate: (value: unknown) => boolean } | { ok: false } {
  const original = cloneJson(schema);
  const dialect = dialectFromSchema(original);
  try {
    const Ctor = dialect === "draft-2020-12" ? Ajv2020 : Ajv;
    const ajv = new Ctor({
      strict: false,
      allErrors: false,
      validateFormats: true,
      allowUnionTypes: true,
      validateSchema: false,
    });
    try {
      addFormats(ajv);
    } catch {
      // Formats stay optional.
    }
    const validate = ajv.compile(original as object | boolean);
    return {
      ok: true,
      validate: (value: unknown) => {
        try {
          return validate(value) === true;
        } catch {
          return false;
        }
      },
    };
  } catch {
    return { ok: false };
  }
}

function findingDirection(finding: Finding): "input" | "output" {
  return finding.path.includes("/outputSchema") ? "output" : "input";
}

function independentWitnessHolds(
  baseline: Schema,
  candidate: Schema,
  finding: Finding,
): { compilable: boolean; holds: boolean; detail: string } {
  const oldAjv = compileIndependentAjv(baseline);
  const newAjv = compileIndependentAjv(candidate);
  if (!oldAjv.ok || !newAjv.ok) {
    return { compilable: false, holds: false, detail: "uncompilable" };
  }
  if (finding.witness === undefined) {
    return { compilable: true, holds: false, detail: "missing witness" };
  }
  const oldValid = oldAjv.validate(finding.witness);
  const newValid = newAjv.validate(finding.witness);
  const direction = findingDirection(finding);
  const mode =
    finding.witnessDirection ?? (direction === "input" ? "input-rejected" : "output-violated");
  const holds =
    mode === "output-violated" ? newValid === true && oldValid === false : oldValid === true && newValid === false;
  return {
    compilable: true,
    holds,
    detail: `mode=${mode} oldValid=${oldValid} newValid=${newValid} witness=${JSON.stringify(finding.witness)}`,
  };
}

describe("pinned tools/list corpus", () => {
  it("has an index with the documented fields and committed tools arrays", () => {
    const indexPath = join(corpusDir, "index.json");
    expect(existsSync(indexPath), "corpus/index.json").toBe(true);

    const index = readJson(indexPath) as CorpusIndex;
    expect(typeof index.capturedAt).toBe("string");
    expect(Array.isArray(index.servers)).toBe(true);
    expect(index.servers.length).toBeGreaterThan(0);
    expect(existsSync(join(corpusDir, "http-index.json"))).toBe(false);
    expect(existsSync(join(corpusDir, "python-index.json"))).toBe(false);

    let snapshots = 0;
    for (const server of index.servers) {
      assertSnapshot(server);
      if (server.file && !server.skipped) snapshots += 1;
    }

    expect(snapshots).toBeGreaterThan(0);
    const files = snapshotFiles();
    for (const file of [...HTTP_SNAPSHOTS, ...PYTHON_SNAPSHOTS]) {
      expect(files, file).toContain(file);
      expect(existsSync(join(corpusDir, file)), file).toBe(true);
    }
  });

  it("keeps every committed snapshot on a tools array", () => {
    const files = readdirSync(corpusDir).filter((name) => isSnapshotJson(name));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const snapshot = readJson(join(corpusDir, file)) as { tools?: unknown };
      expect(Array.isArray(snapshot.tools), `${file} tools`).toBe(true);
    }

    const pairsDir = join(corpusDir, "pairs");
    const pairFiles = readdirSync(pairsDir).filter((name) => isSnapshotJson(name));
    expect(pairFiles.length).toBeGreaterThan(0);
    for (const file of pairFiles) {
      const snapshot = readJson(join(pairsDir, file)) as { tools?: unknown; launch?: { command?: string } };
      expect(Array.isArray(snapshot.tools), `${file} tools`).toBe(true);
      if (snapshot.launch?.command) {
        expect(snapshot.launch.command.includes("\\") || snapshot.launch.command.includes("/")).toBe(false);
      }
    }
  });

  it("verifies every committed lockfile hash", () => {
    const files = snapshotFiles();
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      const loaded = loadCatalogFile(join(corpusDir, file));
      const verified = verifyLockfileHash(loaded);
      expect(verified.ok, `${file} hash ${verified.expected} vs ${verified.actual}`).toBe(true);
    }
  });

  it("self-compares every committed snapshot with 0 breaking and 0 review", () => {
    for (const file of snapshotFiles()) {
      const loaded = loadCatalogFile(join(corpusDir, file));
      const result = compareTools(loaded.tools, loaded.tools);
      const breaking = result.findings.filter((finding) => finding.severity === "breaking");
      const review = result.findings.filter((finding) => finding.severity === "review");
      expect(breaking, `${file} self breaking`).toEqual([]);
      expect(review, `${file} self review`).toEqual([]);
    }
  });

  it("records labeled pairs with exact breaking codes and certified schema witnesses", () => {
    const pairsIndex = readJson(join(corpusDir, "pairs", "index.json")) as PairIndex;
    expect(typeof pairsIndex.capturedAt).toBe("string");
    expect(pairsIndex.snapshots.length).toBeGreaterThan(0);
    expect(pairsIndex.pairs.length).toBe(10);

    for (const snapshot of pairsIndex.snapshots) assertSnapshot(snapshot);
    for (const skipped of pairsIndex.skipped) {
      expect(typeof skipped.skipped).toBe("string");
      expect(skipped.file).toBeUndefined();
    }

    const ids = new Set<string>();
    const uncertifiedAll: string[] = [];
    const falseWitnesses: string[] = [];
    for (const pair of pairsIndex.pairs) {
      expect(ids.has(pair.id), `duplicate pair ${pair.id}`).toBe(false);
      ids.add(pair.id);
      expect(pair.kind === "upgrade" || pair.kind === "migration").toBe(true);
      expect(
        pair.expectedVerdict === "breaking" || pair.expectedVerdict === "compatible" || pair.expectedVerdict === "review",
      ).toBe(true);
      expect(Array.isArray(pair.breaking)).toBe(true);

      const expected = LABELED_PAIR_COUNTS[pair.id];
      expect(expected, `${pair.id} missing exact catalog-only counts`).toBeDefined();

      const baseline = loadCatalogFile(join(corpusDir, pair.baseline));
      const candidate = loadCatalogFile(join(corpusDir, pair.candidate));
      const result = compareTools(baseline.tools, candidate.tools);
      const breaking = result.findings.filter((finding) => finding.severity === "breaking");
      const review = result.findings.filter((finding) => finding.severity === "review");
      const compatible = result.findings.filter((finding) => finding.severity === "compatible");
      const codes = breakingCodes(result.findings);
      expect(codes, `${pair.id} breaking codes`).toEqual([...pair.breaking].sort());
      expect(codes, `${pair.id} exact breaking codes`).toEqual([...expected!.breakingCodes].sort());
      expect(breaking.length, `${pair.id} breaking count`).toBe(expected!.breaking);
      expect(review.length, `${pair.id} review count`).toBe(expected!.review);
      expect(compatible.length, `${pair.id} compatible count`).toBe(expected!.compatible);

      if (pair.expectedVerdict === "compatible") {
        expect(breaking, `${pair.id} compatible`).toEqual([]);
      } else if (pair.expectedVerdict === "review") {
        expect(breaking, `${pair.id} review`).toEqual([]);
        expect(review.length, `${pair.id} expected review findings`).toBeGreaterThan(0);
      } else {
        expect(codes.length, `${pair.id} expected breaking`).toBeGreaterThan(0);
      }

      const schemaBreaking = breaking.filter((finding) => isSchemaFinding(finding));
      for (const finding of schemaBreaking) {
        const oldSchema = schemaForFinding(baseline.tools, finding);
        const newSchema = schemaForFinding(candidate.tools, finding);
        if (oldSchema === undefined || newSchema === undefined) continue;
        const originalOld = cloneJson(oldSchema);
        const originalNew = cloneJson(newSchema);
        const verdict = independentWitnessHolds(originalOld, originalNew, finding);
        if (!verdict.compilable) continue;
        if (finding.witnessCertified !== true) {
          uncertifiedAll.push(
            `${pair.id} ${finding.code} ${finding.path} witness=${JSON.stringify(finding.witness)}`,
          );
          continue;
        }
        if (!verdict.holds) {
          falseWitnesses.push(`${pair.id} ${finding.code} ${finding.path} ${verdict.detail}`);
        }
      }
    }
    expect(uncertifiedAll, "uncertified Ajv-compilable schema breaks").toEqual([]);
    expect(falseWitnesses, "certified witnesses that do not distinguish the original schemas").toEqual([]);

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

    const context7Upgrade = compareTools(
      loadCatalogFile(join(corpusDir, "pairs/context7-mcp@2.0.0.json")).tools,
      loadCatalogFile(join(corpusDir, "@upstash-context7-mcp@4.9.20.json")).tools,
    );
    expect(context7Upgrade.findings.filter((finding) => finding.severity === "breaking")).toEqual([]);
  });

  it("ledgers every keyword used across committed corpus schemas", () => {
    const unledgered = new Set<string>();
    for (const file of snapshotFiles()) {
      const loaded = loadCatalogFile(join(corpusDir, file));
      for (const tool of loaded.tools) {
        if (tool.inputSchema !== undefined) {
          for (const keyword of findUnledgeredKeywords(tool.inputSchema as Schema)) unledgered.add(keyword);
        }
        if (tool.outputSchema !== undefined) {
          for (const keyword of findUnledgeredKeywords(tool.outputSchema as Schema)) unledgered.add(keyword);
        }
      }
    }
    expect([...unledgered].sort()).toEqual([]);
  });

  it("compares a synthetic 200-tool catalog in under 5 seconds", () => {
    const baseline: ToolDef[] = [];
    const candidate: ToolDef[] = [];
    for (let index = 0; index < 200; index += 1) {
      const name = `tool_${index}`;
      baseline.push({
        name,
        description: `Baseline tool ${index}`,
        inputSchema: {
          type: "object",
          properties: {
            id: { type: "string", minLength: 1 },
            count: { type: "integer", minimum: 0, maximum: 100 },
            mode: { type: "string", enum: ["a", "b", "c"] },
          },
          required: ["id"],
          additionalProperties: true,
        },
      });
      candidate.push({
        name,
        description: `Candidate tool ${index}`,
        inputSchema: {
          type: "object",
          properties: {
            id: { type: "string", minLength: 1 },
            count: { type: "integer", minimum: 0, maximum: 100 },
            mode: { type: "string", enum: ["a", "b", "c"] },
            extra: { type: "boolean" },
          },
          required: ["id"],
          additionalProperties: true,
        },
      });
    }

    const started = Date.now();
    const result = compareTools(baseline, candidate);
    const elapsed = Date.now() - started;
    expect(result.findings.filter((finding) => finding.severity === "breaking")).toEqual([]);
    expect(elapsed, `compareTools 200-tool catalog took ${elapsed}ms`).toBeLessThan(5000);
  });
});
