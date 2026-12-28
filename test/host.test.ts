import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  CLAUDE_CODE_NAME_LIMIT,
  CURSOR_NAME_WARNING_BUDGET,
  VSCODE_NAME_BUDGET,
  assembleHostCatalog,
  diffHostCatalogFindings,
  loadHostCatalogFile,
} from "../src/host.js";
import type { ToolDef } from "../src/types.js";

function fixture(name: string): string {
  return fileURLToPath(new URL(`./fixtures/host/${name}`, import.meta.url));
}

function tool(partial: Partial<ToolDef> & { name: string }): ToolDef {
  return {
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
    ...partial,
  };
}

describe("assembleHostCatalog", () => {
  it("drops Claude Code tools whose assembled name exceeds 128 characters", () => {
    const input = loadHostCatalogFile(fixture("claude-128-drop.json"));
    const prefix = "mcp__s__";
    const over = input.tools[1];
    expect(over).toBeDefined();
    expect(prefix.length + (over?.name.length ?? 0)).toBe(CLAUDE_CODE_NAME_LIMIT + 1);

    const result = assembleHostCatalog(input);
    expect(result.tools.map((entry) => entry.name)).toEqual(["mcp__s__ok_tool"]);
    expect(result.tools[0]?.inputSchema).toEqual(input.tools[0]?.inputSchema);
    expect(result.findings).toContainEqual(
      expect.objectContaining({
        code: "HOST_TOOL_DROPPED",
        severity: "breaking",
        tool: over?.name,
      }),
    );
  });

  it("keeps a Claude Code tool whose assembled name is exactly 128 characters", () => {
    const toolName = "a".repeat(CLAUDE_CODE_NAME_LIMIT - "mcp__s__".length);
    const result = assembleHostCatalog({
      host: "claude-code",
      serverKey: "s",
      tools: [tool({ name: toolName })],
    });
    expect(result.tools).toHaveLength(1);
    expect(result.tools[0]?.name).toBe(`mcp__s__${toolName}`);
    expect(result.findings.filter((finding) => finding.code === "HOST_TOOL_DROPPED")).toEqual([]);
  });

  it("rewrites Cursor dots to underscores and keeps the schema", () => {
    const input = loadHostCatalogFile(fixture("cursor-dot-rewrite.json"));
    const result = assembleHostCatalog(input);
    expect(result.tools).toHaveLength(1);
    expect(result.tools[0]?.name).toBe("read_file");
    expect(result.tools[0]?.description).toBe("Read a file.");
    expect(result.tools[0]?.inputSchema).toEqual(input.tools[0]?.inputSchema);
    expect(result.findings.filter((finding) => finding.severity === "breaking")).toEqual([]);
  });

  it("flags Cursor combined names over 60 characters as review and keeps the tool", () => {
    const toolName = "a".repeat(CURSOR_NAME_WARNING_BUDGET);
    const result = assembleHostCatalog({
      host: "cursor",
      serverKey: "s",
      tools: [tool({ name: toolName })],
    });
    expect(result.tools).toHaveLength(1);
    expect(result.tools[0]?.name).toBe(toolName);
    expect(result.findings).toContainEqual(
      expect.objectContaining({
        code: "HOST_NAME_BUDGET",
        severity: "review",
        tool: toolName,
      }),
    );
  });

  it("treats a VS Code rewrite collision as breaking and omits the later tool", () => {
    const input = loadHostCatalogFile(fixture("vscode-collision.json"));
    const result = assembleHostCatalog(input);
    expect(result.tools.map((entry) => entry.name)).toEqual(["files_read"]);
    expect(result.tools[0]?.description).toBe("Read via dotted name.");
    expect(result.findings).toContainEqual(
      expect.objectContaining({
        code: "HOST_NAME_COLLISION",
        severity: "breaking",
      }),
    );
  });

  it("flags VS Code rewritten names over 64 characters as review", () => {
    const toolName = "a".repeat(VSCODE_NAME_BUDGET + 1);
    const result = assembleHostCatalog({
      host: "vscode",
      serverKey: "fs",
      tools: [tool({ name: toolName })],
    });
    expect(result.tools[0]?.name).toBe(toolName);
    expect(result.findings).toContainEqual(
      expect.objectContaining({
        code: "HOST_NAME_BUDGET",
        severity: "review",
      }),
    );
  });

  it("leaves raw catalogs unchanged", () => {
    const input = loadHostCatalogFile(fixture("raw-identity.json"));
    const result = assembleHostCatalog(input);
    expect(result.tools).toEqual(input.tools);
    expect(result.tools[0]?.name).toBe("files.read");
    expect(result.findings).toEqual([]);
  });

  it("flags Draft-07 definitions without $ref as HOST_SANITIZER_UNPROVEN", () => {
    const result = assembleHostCatalog({
      host: "cursor",
      serverKey: "schema",
      tools: [
        tool({
          name: "query",
          inputSchema: {
            type: "object",
            definitions: { Filter: { type: "string" } },
          },
        }),
      ],
    });
    expect(result.findings).toContainEqual(
      expect.objectContaining({
        code: "HOST_SANITIZER_UNPROVEN",
        severity: "review",
        tool: "query",
      }),
    );
  });

  it("splits identical baseline and candidate host drops", () => {
    const baseline = assembleHostCatalog(loadHostCatalogFile(fixture("claude-128-drop.json")));
    const candidate = assembleHostCatalog(loadHostCatalogFile(fixture("claude-128-drop.json")));
    const diff = diffHostCatalogFindings(baseline, candidate);
    expect(diff.shared.some((finding) => finding.code === "HOST_TOOL_DROPPED")).toBe(true);
    expect(diff.baselineOnly).toEqual([]);
    expect(diff.candidateOnly).toEqual([]);
  });

  it("emits HOST_SANITIZER_UNPROVEN without rewriting $ref/$defs schemas", () => {
    const input = loadHostCatalogFile(fixture("ref-defs.json"));
    const result = assembleHostCatalog(input);
    expect(result.tools[0]?.inputSchema).toEqual(input.tools[0]?.inputSchema);
    expect(result.findings).toContainEqual(
      expect.objectContaining({
        code: "HOST_SANITIZER_UNPROVEN",
        severity: "review",
        tool: "query",
      }),
    );
  });

  it("detects Cursor collisions after rewriting dots", () => {
    const result = assembleHostCatalog({
      host: "cursor",
      serverKey: "files",
      tools: [tool({ name: "files.read" }), tool({ name: "files_read" })],
    });
    expect(result.tools.map((entry) => entry.name)).toEqual(["files_read"]);
    expect(result.findings).toContainEqual(
      expect.objectContaining({ code: "HOST_NAME_COLLISION", severity: "breaking" }),
    );
  });
});
