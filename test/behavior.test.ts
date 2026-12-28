import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { generateMinimalArgs } from "../src/behavior/args.js";
import { BehaviorError, runBehaviorCheck } from "../src/behavior.js";
import { validateStructuredContent } from "../src/behavior/validate.js";
import type { SnapshotTarget } from "../src/snapshot.js";

const tempDirs: string[] = [];

function fixture(name: string): string {
  return fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));
}

function stdioTarget(): SnapshotTarget {
  return {
    transport: "stdio",
    stdio: { command: process.execPath, args: [fixture("behavior-stdio.mjs")] },
  };
}

function outputTarget(result: Record<string, unknown>): SnapshotTarget {
  const dir = mkdtempSync(join(tmpdir(), "mcp-behavior-"));
  tempDirs.push(dir);
  const file = join(dir, "server.mjs");
  writeFileSync(file, outputServerSource(result));
  return { transport: "stdio", stdio: { command: process.execPath, args: [file] } };
}

function outputServerSource(result: Record<string, unknown>): string {
  return `const tools = [{
  name: "echo",
  description: "Output-shape fixture",
  annotations: { readOnlyHint: true },
  inputSchema: {
    type: "object",
    properties: { message: { type: "string" } },
    required: ["message"],
    additionalProperties: false,
  },
  outputSchema: {
    type: "object",
    properties: { message: { type: "string" } },
    required: ["message"],
    additionalProperties: false,
  },
}];
const callResult = ${JSON.stringify(result)};
let buffer = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => {
  buffer += chunk;
  while (true) {
    const newline = buffer.indexOf("\\n");
    if (newline === -1) return;
    const line = buffer.slice(0, newline).replace(/\\r$/, "");
    buffer = buffer.slice(newline + 1);
    if (!line.trim()) continue;
    const message = JSON.parse(line);
    if (message.method === "server/discover") {
      process.stdout.write(JSON.stringify({
        jsonrpc: "2.0",
        id: message.id,
        result: {
          resultType: "complete",
          supportedVersions: ["2026-07-28"],
          capabilities: { tools: {} },
          ttlMs: 0,
          cacheScope: "private",
          _meta: { "io.modelcontextprotocol/serverInfo": { name: "behavior-output", version: "1.0.0" } },
        },
      }) + "\\n");
      continue;
    }
    if (message.method === "initialize") {
      process.stdout.write(JSON.stringify({
        jsonrpc: "2.0",
        id: message.id,
        result: {
          protocolVersion: "2025-11-25",
          capabilities: { tools: {} },
          serverInfo: { name: "behavior-output", version: "1.0.0" },
        },
      }) + "\\n");
      continue;
    }
    if (message.method === "notifications/initialized") continue;
    if (message.method === "tools/list") {
      process.stdout.write(JSON.stringify({
        jsonrpc: "2.0",
        id: message.id,
        result: { resultType: "complete", ttlMs: 0, cacheScope: "private", tools },
      }) + "\\n");
      continue;
    }
    if (message.method === "tools/call") {
      const args = message.params?.arguments ?? {};
      if (typeof args.message !== "string") {
        process.stdout.write(JSON.stringify({
          jsonrpc: "2.0",
          id: message.id,
          error: { code: -32602, message: "message is required" },
        }) + "\\n");
        continue;
      }
      process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id: message.id, result: callResult }) + "\\n");
    }
  }
});
`;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("runBehaviorCheck", { timeout: 30_000 }, () => {
  it("rejects an empty allowlist as a usage error", async () => {
    await expect(runBehaviorCheck({ target: stdioTarget(), allowlist: [], dryRun: true })).rejects.toBeInstanceOf(
      BehaviorError,
    );
  });

  it("defaults to dry-run, reports proven args, and does not call tools", async () => {
    const result = await runBehaviorCheck({
      target: stdioTarget(),
      allowlist: ["echo"],
    });
    expect(result.dryRun).toBe(true);
    expect(result.tools).toEqual([
      {
        name: "echo",
        argsGenerated: true,
        arguments: { message: "mcp-compat" },
        called: false,
        skipped: "dry-run",
      },
    ]);
    expect(result.findings.filter((finding) => finding.severity === "breaking")).toEqual([]);
  });

  it("reports BEHAVIOR_ARGS_UNPROVEN and skips anyOf schemas without inventing values", async () => {
    const result = await runBehaviorCheck({
      target: stdioTarget(),
      allowlist: ["unproven"],
      dryRun: true,
    });
    expect(result.tools[0]?.argsGenerated).toBe(false);
    expect(result.tools[0]?.called).toBe(false);
    expect(result.findings).toContainEqual(
      expect.objectContaining({ code: "BEHAVIOR_ARGS_UNPROVEN", severity: "review", tool: "unproven" }),
    );
  });

  it("does not call a crashing tool unless it is allowlisted", async () => {
    const dry = await runBehaviorCheck({
      target: stdioTarget(),
      allowlist: ["echo"],
      dryRun: true,
    });
    expect(dry.tools.map((tool) => tool.name)).toEqual(["echo"]);
    expect(dry.tools.every((tool) => tool.called === false)).toBe(true);

    const live = await runBehaviorCheck({
      target: stdioTarget(),
      allowlist: ["echo"],
      dryRun: false,
    });
    expect(live.tools.map((tool) => tool.name)).toEqual(["echo"]);
    expect(live.tools[0]?.called).toBe(true);
    expect(live.findings.filter((finding) => finding.code === "BEHAVIOR_PROCESS_CRASHED")).toEqual([]);
    expect(live.findings.filter((finding) => finding.severity === "breaking")).toEqual([]);
  });

  it("calls an allowlisted echo tool, validates output, and expects invalid args to fail", async () => {
    const result = await runBehaviorCheck({
      target: stdioTarget(),
      allowlist: ["echo"],
      dryRun: false,
    });
    expect(result.dryRun).toBe(false);
    expect(result.era).toBe("modern");
    expect(result.tools[0]?.arguments).toEqual({ message: "mcp-compat" });
    expect(result.findings).toEqual([]);
  });

  it("flags structuredContent that does not match outputSchema", async () => {
    const result = await runBehaviorCheck({
      target: stdioTarget(),
      allowlist: ["bad_output"],
      dryRun: false,
    });
    expect(result.findings).toContainEqual(
      expect.objectContaining({
        code: "BEHAVIOR_OUTPUT_MISMATCH",
        severity: "breaking",
        tool: "bad_output",
      }),
    );
  });

  it("flags a server that accepts a missing required argument", async () => {
    const result = await runBehaviorCheck({
      target: stdioTarget(),
      allowlist: ["lenient"],
      dryRun: false,
    });
    expect(result.findings).toContainEqual(
      expect.objectContaining({
        code: "BEHAVIOR_INVALID_ARGS_ACCEPTED",
        severity: "breaking",
        tool: "lenient",
      }),
    );
  });

  it("flags a process crash when the crashing tool is allowlisted", async () => {
    const result = await runBehaviorCheck({
      target: stdioTarget(),
      allowlist: ["crash"],
      dryRun: false,
    });
    expect(result.tools[0]?.called).toBe(true);
    expect(result.findings).toContainEqual(
      expect.objectContaining({
        code: "BEHAVIOR_PROCESS_CRASHED",
        severity: "breaking",
        tool: "crash",
      }),
    );
  });

  it("ignores readOnlyHint as permission to call a tool", async () => {
    const result = await runBehaviorCheck({
      target: stdioTarget(),
      allowlist: ["echo"],
      dryRun: false,
    });
    expect(result.tools.map((tool) => tool.name)).toEqual(["echo"]);
    expect(result.findings.filter((finding) => finding.tool === "crash")).toEqual([]);
  });

  it("flags missing structuredContent when a tool declares outputSchema", async () => {
    const result = await runBehaviorCheck({
      target: outputTarget({
        resultType: "complete",
        content: [{ type: "text", text: JSON.stringify({ message: "mcp-compat" }) }],
        isError: false,
      }),
      allowlist: ["echo"],
      dryRun: false,
    });
    expect(result.findings).toContainEqual(
      expect.objectContaining({
        code: "BEHAVIOR_STRUCTURED_CONTENT_MISSING",
        severity: "breaking",
        tool: "echo",
      }),
    );
  });

  it("flags a successful tools/call result that omits the content array", async () => {
    const result = await runBehaviorCheck({
      target: outputTarget({
        resultType: "complete",
        structuredContent: { message: "mcp-compat" },
        isError: false,
      }),
      allowlist: ["echo"],
      dryRun: false,
    });
    expect(result.findings).toContainEqual(
      expect.objectContaining({
        code: "BEHAVIOR_CONTENT_MISSING",
        severity: "breaking",
        tool: "echo",
      }),
    );
  });

  it("flags structuredContent that disagrees with JSON text content", async () => {
    const result = await runBehaviorCheck({
      target: outputTarget({
        resultType: "complete",
        content: [{ type: "text", text: JSON.stringify({ message: "from-text" }) }],
        structuredContent: { message: "from-structured" },
        isError: false,
      }),
      allowlist: ["echo"],
      dryRun: false,
    });
    expect(result.findings).toContainEqual(
      expect.objectContaining({
        code: "BEHAVIOR_CONTENT_MISMATCH",
        severity: "review",
        tool: "echo",
      }),
    );
  });
});

describe("validateStructuredContent", () => {
  it("treats const objects as equal regardless of key order", () => {
    expect(validateStructuredContent({ const: { a: 1, b: 2 } }, { b: 2, a: 1 })).toEqual([]);
    expect(validateStructuredContent({ const: { a: 1, b: 2 } }, { a: 1, b: 3 })).not.toEqual([]);
  });

  it("validates Draft-07 tuple items and Draft 2020-12 prefixItems", () => {
    const tuple = { type: "array", items: [{ type: "string" }, { type: "integer" }] };
    expect(validateStructuredContent(tuple, ["ok", 2])).toEqual([]);
    expect(validateStructuredContent(tuple, ["ok", "no"])).not.toEqual([]);

    const prefix = { type: "array", prefixItems: [{ type: "boolean" }, { type: "number" }], items: { type: "string" } };
    expect(validateStructuredContent(prefix, [true, 1.5, "rest"])).toEqual([]);
    expect(validateStructuredContent(prefix, [true, "no"])).not.toEqual([]);
    expect(validateStructuredContent(prefix, [true, 1.5, 9])).not.toEqual([]);
  });

  it("checks exclusiveMinimum and minimum together", () => {
    const schema = { type: "number", minimum: 5, exclusiveMinimum: 5 };
    expect(validateStructuredContent(schema, 5)).not.toEqual([]);
    expect(validateStructuredContent(schema, 5.1)).toEqual([]);
    expect(validateStructuredContent({ type: "number", minimum: 10, exclusiveMinimum: 5 }, 9)).not.toEqual([]);
    expect(validateStructuredContent({ type: "number", minimum: 10, exclusiveMinimum: 5 }, 10)).toEqual([]);
  });
});

describe("generateMinimalArgs", () => {
  it("generates required arguments for an open object schema", () => {
    expect(
      generateMinimalArgs({
        type: "object",
        properties: { message: { type: "string" } },
        required: ["message"],
      }),
    ).toEqual({ ok: true, value: { message: "mcp-compat" } });
  });

  it("honors minLength, minimum, exclusiveMinimum, enum, const, and format", () => {
    expect(
      generateMinimalArgs({
        type: "object",
        properties: { token: { type: "string", minLength: 16 } },
        required: ["token"],
      }),
    ).toEqual({ ok: true, value: { token: "mcp-compatxxxxxx" } });
    expect(
      generateMinimalArgs({
        type: "object",
        properties: { count: { type: "integer", minimum: 4, exclusiveMinimum: 4 } },
        required: ["count"],
      }),
    ).toEqual({ ok: true, value: { count: 5 } });
    expect(
      generateMinimalArgs({
        type: "object",
        properties: { mode: { enum: ["fast", "safe"] } },
        required: ["mode"],
      }),
    ).toEqual({ ok: true, value: { mode: "fast" } });
    expect(
      generateMinimalArgs({
        type: "object",
        properties: { kind: { const: "echo" } },
        required: ["kind"],
      }),
    ).toEqual({ ok: true, value: { kind: "echo" } });
    expect(
      generateMinimalArgs({
        type: "object",
        properties: { contact: { type: "string", format: "email" } },
        required: ["contact"],
      }),
    ).toEqual({ ok: true, value: { contact: "user@example.com" } });
  });
});
