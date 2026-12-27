import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { BehaviorError, runBehaviorCheck } from "../src/behavior.js";
import type { SnapshotTarget } from "../src/snapshot.js";

function fixture(name: string): string {
  return fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));
}

function stdioTarget(): SnapshotTarget {
  return {
    transport: "stdio",
    stdio: { command: process.execPath, args: [fixture("behavior-stdio.mjs")] },
  };
}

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
});
