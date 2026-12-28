import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import {
  DEFAULT_EXTRACT_MAX_BYTES,
  ExtractError,
  extractTracesFromFile,
  extractTracesFromText,
  formatTracesJsonl,
} from "../src/extract-traces.js";
import { loadCatalogFile } from "../src/load.js";
import { loadTracesFile, replayTraces } from "../src/replay.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "mcp-compat-extract-"));
  tempDirs.push(dir);
  return dir;
}

function writeTemp(contents: string, name = "calls.jsonl"): string {
  const path = join(tempDir(), name);
  writeFileSync(path, contents, "utf8");
  return path;
}

function call(name: string, args?: Record<string, unknown>, id?: string | number) {
  return {
    jsonrpc: "2.0",
    ...(id === undefined ? {} : { id }),
    method: "tools/call",
    params: args === undefined ? { name } : { name, arguments: args },
  };
}

function jsonl(...messages: unknown[]): string {
  return messages.map((message) => (typeof message === "string" ? message : JSON.stringify(message))).join("\n");
}

describe("extractTracesFromText", () => {
  it("extracts tools/call requests from a mixed JSONL log", () => {
    const log = jsonl(
      "server listening on stdio",
      { jsonrpc: "2.0", id: 0, method: "initialize", params: {} },
      { jsonrpc: "2.0", method: "notifications/initialized" },
      "",
      call("click", { uid: "1_1" }, 1),
      { jsonrpc: "2.0", id: 1, result: { content: [] } },
      "{not json",
      call("list_pages", undefined, "req-2"),
      { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "" } },
      { jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "click", arguments: [] } },
    );

    expect(extractTracesFromText(log)).toEqual({
      traces: [
        { id: "1", tool: "click", arguments: { uid: "1_1" } },
        { id: "req-2", tool: "list_pages", arguments: {} },
      ],
      scannedLines: 9,
      skippedLines: 7,
      duplicatesRemoved: 0,
    });
  });

  it("extracts a trailing JSON payload from a prefixed log line", () => {
    const log = jsonl(`[debug] recv ${JSON.stringify(call("click", { uid: "1_1" }))}`, "[warn] slow response");
    const result = extractTracesFromText(log);
    expect(result.traces).toEqual([{ tool: "click", arguments: { uid: "1_1" } }]);
    expect(result.skippedLines).toBe(1);
  });

  it("deduplicates by canonical tool and arguments unless disabled", () => {
    const log = jsonl(
      call("fill", { uid: "1_1", value: "a" }, 1),
      call("fill", { value: "a", uid: "1_1" }, 2),
      call("fill", { uid: "1_1", value: "b" }, 3),
      call("type", { uid: "1_1", value: "a" }, 4),
    );

    for (const options of [undefined, { dedupe: true }]) {
      const result = extractTracesFromText(log, options);
      expect(result.traces.map((trace) => trace.id)).toEqual(["1", "3", "4"]);
      expect(result.duplicatesRemoved).toBe(1);
      expect(result.skippedLines).toBe(0);
    }

    const all = extractTracesFromText(log, { dedupe: false });
    expect(all.traces.map((trace) => trace.id)).toEqual(["1", "2", "3", "4"]);
    expect(all.duplicatesRemoved).toBe(0);
  });

  it("redacts matching keys recursively", () => {
    const log = jsonl(
      call("login", {
        user: "ada",
        Password: "hunter2",
        auth: { apiToken: "abc", scope: "read" },
        headers: [{ "X-Token": "def" }, { accept: "json" }],
      }),
    );

    const result = extractTracesFromText(log, { stripKeys: ["password", "TOKEN"] });
    expect(result.traces[0]?.arguments).toEqual({
      user: "ada",
      Password: "[redacted]",
      auth: { apiToken: "[redacted]", scope: "read" },
      headers: [{ "X-Token": "[redacted]" }, { accept: "json" }],
    });
  });

  it("keeps __proto__ as a safe own property while redacting", () => {
    const log =
      '{"method":"tools/call","params":{"name":"ping","arguments":{"__proto__":{"polluted":true,"secret":"s"},"nested":{"__proto__":{"secret":"t"}}}}}';
    const args = extractTracesFromText(log, { stripKeys: ["secret"] }).traces[0]?.arguments ?? {};

    expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(args)).toBe(null);
    expect(Object.prototype.hasOwnProperty.call(args, "__proto__")).toBe(true);
    const proto = args["__proto__"] as Record<string, unknown>;
    expect(Object.getPrototypeOf(proto)).toBe(null);
    expect(proto.secret).toBe("[redacted]");
    const nested = args.nested as Record<string, unknown>;
    expect((nested["__proto__"] as Record<string, unknown>).secret).toBe("[redacted]");

    const redacted = extractTracesFromText(log, { stripKeys: ["__proto__"] }).traces[0]?.arguments ?? {};
    expect(Object.getOwnPropertyDescriptor(redacted, "__proto__")?.value).toBe("[redacted]");
  });

  it("reads bare JSON arrays and { messages: [...] } wrappers", () => {
    const messages = [
      { jsonrpc: "2.0", method: "notifications/initialized" },
      call("click", { uid: "1_1" }, 7),
      call("hover", { uid: "1_2" }),
    ];
    const expected = [
      { id: "7", tool: "click", arguments: { uid: "1_1" } },
      { tool: "hover", arguments: { uid: "1_2" } },
    ];

    for (const document of [messages, { messages }]) {
      expect(extractTracesFromText(JSON.stringify(document)).traces).toEqual(expected);
      const pretty = JSON.stringify(document, null, 2);
      const result = extractTracesFromText(pretty);
      expect(result.traces).toEqual(expected);
      expect(result.scannedLines).toBe(pretty.split("\n").length);
      expect(result.skippedLines).toBe(0);
    }
  });

  it("returns an empty result for empty input", () => {
    expect(extractTracesFromText("\n  \n")).toEqual({
      traces: [],
      scannedLines: 0,
      skippedLines: 0,
      duplicatesRemoved: 0,
    });
  });

  it("redacts exact keys and whole camel/snake/kebab segments, not substrings", () => {
    const log = jsonl(
      call("search", {
        token: "a",
        api_token: "b",
        accessToken: "c",
        "x-token": "d",
        TOKEN: "e",
        max_tokens: 16,
        tokenize: true,
        tokenizer: "word",
      }),
    );

    const result = extractTracesFromText(log, { stripKeys: ["token"] });
    expect(result.traces[0]?.arguments).toEqual({
      token: "[redacted]",
      api_token: "[redacted]",
      accessToken: "[redacted]",
      "x-token": "[redacted]",
      TOKEN: "[redacted]",
      max_tokens: 16,
      tokenize: true,
      tokenizer: "word",
    });
  });

  it("extracts Anthropic tool_use blocks from agent transcripts", () => {
    const transcript = {
      type: "assistant",
      message: {
        role: "assistant",
        content: [
          { type: "text", text: "clicking" },
          { type: "tool_use", id: "toolu_1", name: "click", input: { uid: "1_1", token: "secret" } },
          { type: "tool_use", name: "hover", input: { uid: "1_2" } },
          { type: "tool_use", id: "bad", name: "", input: {} },
          { type: "tool_use", id: "bad-args", name: "click", input: ["uid"] },
        ],
      },
    };

    const result = extractTracesFromText(JSON.stringify(transcript), { stripKeys: ["token"] });
    expect(result.traces).toEqual([
      { id: "toolu_1", tool: "click", arguments: { uid: "1_1", token: "[redacted]" } },
      { tool: "hover", arguments: { uid: "1_2" } },
    ]);
  });

  it("extracts OpenAI function_call items, including JSON-string arguments", () => {
    const log = jsonl(
      {
        type: "function_call",
        call_id: "call_1",
        name: "click",
        arguments: '{"uid":"1_1","api_token":"secret"}',
      },
      {
        type: "function_call",
        name: "hover",
        arguments: { uid: "1_2" },
      },
      {
        type: "function_call",
        call_id: "call_bad",
        name: "click",
        arguments: "{not json",
      },
      {
        output: [{ type: "function_call", call_id: 7, name: "list_pages", arguments: "" }],
      },
    );

    const result = extractTracesFromText(log, { stripKeys: ["token"] });
    expect(result.traces).toEqual([
      { id: "call_1", tool: "click", arguments: { uid: "1_1", api_token: "[redacted]" } },
      { tool: "hover", arguments: { uid: "1_2" } },
      { id: "7", tool: "list_pages", arguments: {} },
    ]);
  });

  it("unwraps request, payload, rpc, and body around tool calls", () => {
    const jsonrpc = call("click", { uid: "1_1" }, 1);
    const anthropic = { type: "tool_use", id: "toolu_2", name: "hover", input: { uid: "1_2" } };
    const openai = { type: "function_call", call_id: "call_3", name: "list_pages", arguments: "{}" };
    const log = jsonl(
      { request: jsonrpc },
      { payload: JSON.stringify(anthropic) },
      { rpc: openai },
      { body: { messages: [{ content: [anthropic] }] } },
      { request: "not json" },
    );

    expect(extractTracesFromText(log, { dedupe: false }).traces).toEqual([
      { id: "1", tool: "click", arguments: { uid: "1_1" } },
      { id: "toolu_2", tool: "hover", arguments: { uid: "1_2" } },
      { id: "call_3", tool: "list_pages", arguments: {} },
      { id: "toolu_2", tool: "hover", arguments: { uid: "1_2" } },
    ]);
  });
});

describe("extractTracesFromFile", () => {
  it("reads a log file and round-trips through formatTracesJsonl", () => {
    const path = writeTemp(jsonl(call("click", { uid: "1_1" }, 1), call("hover", { uid: "1_2" }, 2)));
    const { traces } = extractTracesFromFile(path);
    const output = formatTracesJsonl(traces);
    expect(output.split("\n")).toHaveLength(3);
    expect(loadTracesFile(writeTemp(output, "traces.jsonl"))).toEqual(traces);
    expect(formatTracesJsonl([])).toBe("");
  });

  it("refuses symlinks by default", () => {
    const dir = tempDir();
    const target = join(dir, "calls.jsonl");
    const link = join(dir, "link.jsonl");
    writeFileSync(target, jsonl(call("ping", {})), "utf8");
    try {
      symlinkSync(target, link);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "EPERM" && code !== "EACCES") throw error;
      // Windows without symlink privileges still allows directory junctions.
      const folder = join(dir, "folder");
      mkdirSync(folder);
      symlinkSync(folder, link, "junction");
      expect(() => extractTracesFromFile(link)).toThrow(/symlink/);
      return;
    }
    expect(() => extractTracesFromFile(link)).toThrow(ExtractError);
    expect(() => extractTracesFromFile(link)).toThrow(/symlink/);
    expect(extractTracesFromFile(link, { rejectSymlinks: false }).traces[0]?.tool).toBe("ping");
  });

  it("enforces the file size limit", () => {
    const contents = jsonl(call("ping", {}));
    const path = writeTemp(contents);
    const size = Buffer.byteLength(contents);
    expect(DEFAULT_EXTRACT_MAX_BYTES).toBe(20 * 1024 * 1024);
    expect(() => extractTracesFromFile(path, { maxBytes: size - 1 })).toThrow(/size limit/);
    expect(extractTracesFromFile(path, { maxBytes: size }).traces).toHaveLength(1);
  });

  it("rejects missing files and directories", () => {
    const dir = tempDir();
    expect(() => extractTracesFromFile(join(dir, "missing.jsonl"))).toThrow(ExtractError);
    expect(() => extractTracesFromFile(dir)).toThrow(/not a regular file/);
  });
});

describe("extract and replay", () => {
  it("replays extracted Chrome DevTools calls against 1.7.0 and 1.8.0", () => {
    const log = jsonl(
      "chrome-devtools-mcp starting",
      call("click", { uid: "1_1" }, 1),
      { jsonrpc: "2.0", id: 1, result: { content: [] } },
      call("click", { uid: "1_2" }, 2),
      call("click", { uid: "1_1" }, 3),
    );
    const { traces } = extractTracesFromText(log);
    expect(traces).toHaveLength(2);

    const before = loadCatalogFile(join(root, "corpus", "pairs", "chrome-devtools-mcp@1.7.0.json")).tools;
    const after = loadCatalogFile(join(root, "corpus", "pairs", "chrome-devtools-mcp@1.8.0.json")).tools;

    expect(replayTraces(before, traces).summary).toEqual(
      expect.objectContaining({ total: 2, ok: 2, broken: 0, unvalidated: 0 }),
    );

    const replayed = replayTraces(after, traces);
    expect(replayed.summary).toEqual(
      expect.objectContaining({ total: 2, ok: 0, broken: 2, brokenTools: ["click"] }),
    );
    for (const outcome of replayed.outcomes) {
      expect(outcome.code).toBe("INVALID_ARGUMENTS");
      expect(outcome.reason).toMatch(/pageId/);
    }
  });
});
