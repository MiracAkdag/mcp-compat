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

const chainsDir = fileURLToPath(new URL("../corpus/chains", import.meta.url));

interface ChainSnapshot {
  name: string;
  version: string;
  file: string;
  era?: string;
  protocolVersion?: string;
  toolCount?: number;
  launch?: unknown;
}

interface ReleaseChain {
  id: string;
  versions: string[];
  snapshots: ChainSnapshot[];
}

interface ChainIndex {
  capturedAt: string;
  chains: ReleaseChain[];
  skipped: Array<{ name: string; version: string; skipped: string }>;
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, "utf8")) as unknown;
}

function snapshotFiles(): string[] {
  return readdirSync(chainsDir)
    .filter((name) => name.endsWith(".json") && name !== "index.json")
    .sort();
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
  const mode = finding.witnessDirection ?? (direction === "input" ? "input-rejected" : "output-violated");
  const holds =
    mode === "output-violated" ? newValid === true && oldValid === false : oldValid === true && newValid === false;
  return {
    compilable: true,
    holds,
    detail: `mode=${mode} oldValid=${oldValid} newValid=${newValid} witness=${JSON.stringify(finding.witness)}`,
  };
}

function looksLikeLocalAbsolutePath(value: string): boolean {
  if (/^[A-Za-z]:[\\/]/.test(value)) return true;
  if (value.startsWith("\\\\")) return true;
  if (value.startsWith("/Users/") || value.startsWith("/home/") || value.startsWith("/tmp/")) return true;
  return false;
}

describe("consecutive-release chains", () => {
  it("indexes two real 4–5 version chains and every committed snapshot", () => {
    const indexPath = join(chainsDir, "index.json");
    expect(existsSync(indexPath), "corpus/chains/index.json").toBe(true);
    const index = readJson(indexPath) as ChainIndex;
    expect(typeof index.capturedAt).toBe("string");
    expect(Array.isArray(index.chains)).toBe(true);
    expect(index.chains.length).toBe(2);
    expect(Array.isArray(index.skipped)).toBe(true);

    const listed = new Set<string>();
    for (const chain of index.chains) {
      expect(chain.versions.length).toBeGreaterThanOrEqual(4);
      expect(chain.versions.length).toBeLessThanOrEqual(5);
      expect(chain.snapshots.length).toBe(chain.versions.length);
      for (let i = 0; i < chain.snapshots.length; i += 1) {
        const snapshot = chain.snapshots[i]!;
        expect(snapshot.version).toBe(chain.versions[i]);
        expect(typeof snapshot.file).toBe("string");
        listed.add(snapshot.file);
        const path = join(chainsDir, snapshot.file);
        expect(existsSync(path), snapshot.file).toBe(true);
        const loaded = loadCatalogFile(path);
        expect(loaded.format).toBe("mcp-catalog-compat.lock.v1");
        expect(loaded.tools.length).toBe(snapshot.toolCount);
        expect(loaded.era).toBe(snapshot.era);
        expect(loaded.protocolVersion).toBe(snapshot.protocolVersion);
      }
    }

    expect(snapshotFiles()).toEqual([...listed].sort());
  });

  it("verifies every chain snapshot hash, self-compare, and ledgered keywords", () => {
    const files = snapshotFiles();
    expect(files.length).toBeGreaterThan(0);
    const unledgered = new Set<string>();
    for (const file of files) {
      const path = join(chainsDir, file);
      const raw = readFileSync(path, "utf8");
      const snapshot = JSON.parse(raw) as {
        format?: unknown;
        hash?: unknown;
        tools?: unknown;
        launch?: { command?: string; args?: string[] };
      };
      expect(snapshot.format, `${file} format`).toBe("mcp-catalog-compat.lock.v1");
      expect(typeof snapshot.hash).toBe("string");
      expect(String(snapshot.hash)).toMatch(/^[0-9a-f]{64}$/);
      expect(Array.isArray(snapshot.tools), `${file} tools`).toBe(true);
      if (snapshot.launch?.command) {
        expect(looksLikeLocalAbsolutePath(snapshot.launch.command), `${file} launch command`).toBe(false);
      }
      for (const arg of snapshot.launch?.args ?? []) {
        expect(looksLikeLocalAbsolutePath(arg), `${file} launch arg ${arg}`).toBe(false);
      }

      const loaded = loadCatalogFile(path);
      const verified = verifyLockfileHash(loaded);
      expect(verified.ok, `${file} hash ${verified.expected} vs ${verified.actual}`).toBe(true);

      const result = compareTools(loaded.tools, loaded.tools);
      expect(result.findings.filter((finding) => finding.severity === "breaking"), `${file} self breaking`).toEqual([]);
      expect(result.findings.filter((finding) => finding.severity === "review"), `${file} self review`).toEqual([]);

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

  it("certifies every Ajv-compilable schema breaking finding on adjacent hops", () => {
    const index = readJson(join(chainsDir, "index.json")) as ChainIndex;
    const uncertifiedAll: string[] = [];
    const falseWitnesses: string[] = [];
    let hops = 0;
    let schemaBreaks = 0;

    for (const chain of index.chains) {
      for (let i = 0; i < chain.snapshots.length - 1; i += 1) {
        hops += 1;
        const from = chain.snapshots[i]!;
        const to = chain.snapshots[i + 1]!;
        const baseline = loadCatalogFile(join(chainsDir, from.file));
        const candidate = loadCatalogFile(join(chainsDir, to.file));
        const result = compareTools(baseline.tools, candidate.tools);
        const breaking = result.findings.filter((finding) => finding.severity === "breaking");
        const schemaBreaking = breaking.filter((finding) => isSchemaFinding(finding));
        for (const finding of schemaBreaking) {
          const oldSchema = schemaForFinding(baseline.tools, finding);
          const newSchema = schemaForFinding(candidate.tools, finding);
          if (oldSchema === undefined || newSchema === undefined) continue;
          const verdict = independentWitnessHolds(cloneJson(oldSchema), cloneJson(newSchema), finding);
          if (!verdict.compilable) continue;
          schemaBreaks += 1;
          if (finding.witnessCertified !== true) {
            uncertifiedAll.push(`${chain.id} ${from.version}->${to.version} ${finding.code} ${finding.path}`);
            continue;
          }
          if (!verdict.holds) {
            falseWitnesses.push(
              `${chain.id} ${from.version}->${to.version} ${finding.code} ${finding.path} ${verdict.detail}`,
            );
          }
        }
      }
    }

    expect(hops).toBeGreaterThan(0);
    expect(schemaBreaks).toBeGreaterThan(0);
    expect(uncertifiedAll, "uncertified Ajv-compilable schema breaks").toEqual([]);
    expect(falseWitnesses, "certified witnesses that do not distinguish the original schemas").toEqual([]);
  });
});
