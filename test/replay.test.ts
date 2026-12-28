import { mkdtempSync, readFileSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Ajv2020 } from "ajv/dist/2020.js";
import { describe, expect, it } from "vitest";
import { loadCatalogFile } from "../src/load.js";
import {
  formatReplayJson,
  formatReplayText,
  loadTracesFile,
  ReplayError,
  replayTraces,
  type ReplayResult,
  type TraceEntry,
} from "../src/replay.js";
import type { ToolDef } from "../src/types.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function pairTools(file: string): ToolDef[] {
  return loadCatalogFile(join(root, "corpus", "pairs", file)).tools;
}

function writeTemp(contents: string, name = "traces.json"): string {
  const dir = mkdtempSync(join(tmpdir(), "mcp-compat-replay-"));
  const path = join(dir, name);
  writeFileSync(path, contents, "utf8");
  return path;
}

function loadTraceSchema() {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  const schema = JSON.parse(readFileSync(join(root, "schemas", "traces.v1.schema.json"), "utf8")) as object;
  return ajv.compile(schema);
}

describe("loadTracesFile", () => {
  it("parses a JSON array of traces", () => {
    const path = writeTemp(
      `${JSON.stringify([{ id: "a", tool: "click", arguments: { uid: "1_1" }, timestamp: "2026-12-01T00:00:00Z" }])}\n`,
    );
    expect(loadTracesFile(path)).toEqual([
      { id: "a", tool: "click", arguments: { uid: "1_1" }, timestamp: "2026-12-01T00:00:00Z" },
    ]);
  });

  it("parses a { traces: [...] } wrapper", () => {
    const path = writeTemp(
      `${JSON.stringify({ traces: [{ tool: "click", arguments: { uid: "1_1" } }] }, null, 2)}\n`,
    );
    expect(loadTracesFile(path).map((entry) => entry.tool)).toEqual(["click"]);
  });

  it("parses a single JSONL object that is also valid JSON", () => {
    const path = writeTemp(`{"tool":"click","arguments":{"uid":"1_1"}}\n`, "one.jsonl");
    expect(loadTracesFile(path)).toEqual([{ tool: "click", arguments: { uid: "1_1" } }]);
  });

  it("parses JSONL and ignores blank lines", () => {
    const path = writeTemp(
      [
        `{"tool":"click","arguments":{"uid":"1_1"}}`,
        "",
        `{"id":"2","tool":"hover","arguments":{"uid":"1_2"}}`,
        "  ",
      ].join("\n"),
      "traces.jsonl",
    );
    const traces = loadTracesFile(path);
    expect(traces).toHaveLength(2);
    expect(traces[0]).toEqual({ tool: "click", arguments: { uid: "1_1" } });
    expect(traces[1]).toEqual({ id: "2", tool: "hover", arguments: { uid: "1_2" } });
  });

  it("refuses a symlink by default", () => {
    const dir = mkdtempSync(join(tmpdir(), "mcp-compat-replay-link-"));
    const target = join(dir, "traces.json");
    const link = join(dir, "traces-link.json");
    writeFileSync(target, `${JSON.stringify([{ tool: "ping", arguments: {} }])}\n`, "utf8");
    try {
      symlinkSync(target, link);
    } catch (error) {
      const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
      if (code === "EPERM" || code === "EACCES") return;
      throw error;
    }
    expect(() => loadTracesFile(link)).toThrow(ReplayError);
    expect(loadTracesFile(link, { rejectSymlinks: false })[0]?.tool).toBe("ping");
  });

  it("rejects a malformed JSONL line", () => {
    const path = writeTemp(`{"tool":"click","arguments":{"uid":"1_1"}}\n{not-json\n`, "bad.jsonl");
    expect(() => loadTracesFile(path)).toThrow(/line 2 is not valid JSON/);
  });

  it("does not mutate Object.prototype from trace arguments", () => {
    const polluted = Object.prototype as { polluted?: boolean };
    const before = polluted.polluted;
    const path = writeTemp(`[{"tool":"ping","arguments":{"__proto__":{"polluted":true}}}]\n`);
    const traces = loadTracesFile(path);
    expect(traces).toHaveLength(1);
    expect(polluted.polluted).toBe(before);
    expect(Object.prototype.hasOwnProperty.call(traces[0]?.arguments ?? {}, "__proto__")).toBe(true);
    expect(Object.getPrototypeOf(traces[0]?.arguments ?? {})).toBe(null);
  });
});

describe("replayTraces historical corpus", () => {
  it("catches Chrome DevTools click missing pageId from 1.7.0 against 1.8.0", () => {
    const traces: TraceEntry[] = [{ tool: "click", arguments: { uid: "1_1" } }];
    expect(replayTraces(pairTools("chrome-devtools-mcp@1.7.0.json"), traces).outcomes[0]?.status).toBe("ok");
    const result = replayTraces(pairTools("chrome-devtools-mcp@1.8.0.json"), traces);
    expect(result.outcomes[0]).toEqual(
      expect.objectContaining({
        tool: "click",
        status: "broken",
        code: "INVALID_ARGUMENTS",
      }),
    );
    expect(result.outcomes[0]?.reason).toMatch(/pageId/);
    expect(result.summary).toEqual(
      expect.objectContaining({ total: 1, ok: 0, broken: 1, unvalidated: 0, uniqueTools: 1, brokenTools: ["click"] }),
    );
  });

  it("catches Playwright browser_run_code removed in 0.0.72", () => {
    const traces: TraceEntry[] = [{ tool: "browser_run_code", arguments: { code: "async (page) => page.title()" } }];
    expect(replayTraces(pairTools("playwright-mcp@0.0.71.json"), traces).outcomes[0]?.status).toBe("ok");
    const result = replayTraces(pairTools("playwright-mcp@0.0.72.json"), traces);
    expect(result.outcomes[0]).toEqual(
      expect.objectContaining({
        tool: "browser_run_code",
        status: "broken",
        code: "TOOL_REMOVED",
      }),
    );
  });

  it("catches Context7 1.0.33 calls breaking against 2.0.0", () => {
    const traces: TraceEntry[] = [
      { tool: "get-library-docs", arguments: { context7CompatibleLibraryID: "/vercel/next.js" } },
      { tool: "resolve-library-id", arguments: { libraryName: "next.js" } },
    ];
    expect(replayTraces(pairTools("context7-mcp@1.0.33.json"), traces).summary.ok).toBe(2);
    const result = replayTraces(pairTools("context7-mcp@2.0.0.json"), traces);
    expect(result.outcomes[0]).toEqual(
      expect.objectContaining({ tool: "get-library-docs", status: "broken", code: "TOOL_REMOVED" }),
    );
    expect(result.outcomes[1]).toEqual(
      expect.objectContaining({ tool: "resolve-library-id", status: "broken", code: "INVALID_ARGUMENTS" }),
    );
  });
});

describe("replayTraces rules", () => {
  it("marks taskSupport required as TASK_SUPPORT_REQUIRED", () => {
    const tools: ToolDef[] = [
      { name: "work", inputSchema: { type: "object" }, execution: { taskSupport: "required" } },
    ];
    const result = replayTraces(tools, [{ tool: "work", arguments: {} }]);
    expect(result.outcomes[0]).toEqual(
      expect.objectContaining({
        tool: "work",
        status: "broken",
        code: "TASK_SUPPORT_REQUIRED",
      }),
    );
  });

  it("treats a missing inputSchema as ok", () => {
    const result = replayTraces([{ name: "ping" }], [{ tool: "ping", arguments: {} }]);
    expect(result.outcomes[0]?.status).toBe("ok");
  });

  it("marks an uncompilable schema as SCHEMA_UNCOMPILABLE", () => {
    const tools: ToolDef[] = [{ name: "broken", inputSchema: { $ref: "#/missing" } }];
    const result = replayTraces(tools, [{ tool: "broken", arguments: {} }]);
    expect(result.outcomes[0]).toEqual(
      expect.objectContaining({
        tool: "broken",
        status: "unvalidated",
        code: "SCHEMA_UNCOMPILABLE",
      }),
    );
  });

  it("throws on duplicate tool names", () => {
    const ping: ToolDef = { name: "ping", inputSchema: { type: "object" } };
    expect(() => replayTraces([ping, { ...ping }], [{ tool: "ping", arguments: {} }])).toThrow(ReplayError);
    expect(() => replayTraces([ping, { ...ping }], [{ tool: "ping", arguments: {} }])).toThrow(/Duplicate tool name "ping"/);
  });
});

describe("replay formatters and schema", () => {
  it("formats text and JSON", () => {
    const result = replayTraces(pairTools("chrome-devtools-mcp@1.8.0.json"), [
      { id: "call-1", tool: "click", arguments: { uid: "1_1" } },
    ]);
    const text = formatReplayText(result);
    expect(text).toContain("1 traces, 1 unique tools");
    expect(text).toContain("0 ok, 1 broken, 0 unvalidated");
    expect(text).toContain("BROKEN INVALID_ARGUMENTS click (call-1)");
    expect(text).toContain("pageId");

    const json = formatReplayJson(result);
    expect(json.endsWith("\n")).toBe(true);
    const parsed = JSON.parse(json) as ReplayResult;
    expect(parsed.schemaVersion).toBe("mcp-catalog-compat.replay.v1");
    expect(parsed.outcomes[0]?.code).toBe("INVALID_ARGUMENTS");
  });

  it("validates a sample trace file against schemas/traces.v1.schema.json", () => {
    const validate = loadTraceSchema();
    const arraySample = [{ id: "1", tool: "click", arguments: { uid: "1_1" }, timestamp: "2026-12-01T00:00:00Z" }];
    const wrappedSample = { traces: arraySample };
    expect(validate(arraySample), JSON.stringify(validate.errors, null, 2)).toBe(true);
    expect(validate(wrappedSample), JSON.stringify(validate.errors, null, 2)).toBe(true);
    expect(validate([{ tool: "", arguments: {} }])).toBe(false);
    expect(validate([{ tool: "click", arguments: [] }])).toBe(false);
  });
});

describe("replay performance", () => {
  it("replays 5,000 traces in under 2 seconds", () => {
    const tools: ToolDef[] = [
      {
        name: "click",
        inputSchema: {
          type: "object",
          required: ["uid"],
          properties: { uid: { type: "string" } },
        },
      },
    ];
    const traces: TraceEntry[] = Array.from({ length: 5000 }, (_, index) => ({
      id: String(index),
      tool: "click",
      arguments: { uid: "1_1" },
    }));
    const started = Date.now();
    const result = replayTraces(tools, traces);
    const elapsed = Date.now() - started;
    expect(result.summary.ok).toBe(5000);
    expect(elapsed).toBeLessThan(2000);
  });
});
