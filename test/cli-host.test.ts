import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { main } from "../src/cli.js";

function example(name: string): string {
  return fileURLToPath(new URL(`../examples/${name}`, import.meta.url));
}

function fixture(name: string): string {
  return fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));
}

function hostFixture(name: string): string {
  return fileURLToPath(new URL(`./fixtures/host/${name}`, import.meta.url));
}

describe("host and behavior CLI", () => {
  it("fails host compare when Claude Code would drop a long assembled name", async () => {
    const result = await runCli([
      "host",
      hostFixture("raw-identity.json"),
      hostFixture("claude-128-drop.json"),
      "--host",
      "claude-code",
      "--server-key",
      "s",
      "--json",
    ]);
    expect(result.status, result.stderr).toBe(1);
    const parsed = JSON.parse(result.stdout) as { findings: Array<{ code: string }> };
    expect(parsed.findings.some((finding) => finding.code === "HOST_TOOL_DROPPED")).toBe(true);
  });

  it("keeps optional-add compatible after a raw host assemble", async () => {
    const result = await runCli([
      "host",
      example("baseline.json"),
      example("optional-add.json"),
      "--host",
      "raw",
      "--server-key",
      "notes",
    ]);
    expect(result.status, result.stderr).toBe(0);
  });

  it("dry-runs behavior without calling tools", async () => {
    const result = await runCli([
      "behavior",
      "--allow",
      "echo",
      "--json",
      "--",
      process.execPath,
      fixture("behavior-stdio.mjs"),
    ]);
    expect(result.status, result.stderr).toBe(0);
    const parsed = JSON.parse(result.stdout) as { dryRun: boolean; tools: Array<{ called: boolean }> };
    expect(parsed.dryRun).toBe(true);
    expect(parsed.tools.every((tool) => tool.called === false)).toBe(true);
  });

  it("rewrites a baseline with update outside CI", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mcp-compat-update-"));
    const baseline = join(dir, "baseline.json");
    writeFileSync(baseline, readFileSync(example("baseline.json")));
    const previous = process.env.CI;
    delete process.env.CI;
    try {
      const result = await runCli([
        "update",
        baseline,
        "--",
        process.execPath,
        fileURLToPath(new URL("../examples/demo/server-a.mjs", import.meta.url)),
      ]);
      expect(result.status, result.stderr).toBe(0);
      const saved = JSON.parse(readFileSync(baseline, "utf8")) as { format?: string; tools: Array<{ name: string }> };
      expect(saved.format).toBe("mcp-catalog-compat.lock.v1");
      expect(saved.tools.map((tool) => tool.name).sort()).toEqual(["list_notebooks", "search_notes"]);
    } finally {
      if (previous === undefined) delete process.env.CI;
      else process.env.CI = previous;
    }
  });
});

async function runCli(args: string[]): Promise<{ status: number; stdout: string; stderr: string }> {
  let stdout = "";
  let stderr = "";
  const originalOut = process.stdout.write.bind(process.stdout);
  const originalErr = process.stderr.write.bind(process.stderr);
  process.stdout.write = ((chunk: string | Uint8Array) => {
    stdout += chunk.toString();
    return true;
  }) as typeof process.stdout.write;
  process.stderr.write = ((chunk: string | Uint8Array) => {
    stderr += chunk.toString();
    return true;
  }) as typeof process.stderr.write;
  try {
    const status = await main(["node", "cli.js", ...args]);
    return { status, stdout, stderr };
  } finally {
    process.stdout.write = originalOut;
    process.stderr.write = originalErr;
  }
}
