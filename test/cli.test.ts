import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { isCliEntry, main, resolveCatalogPath } from "../src/cli.js";

function example(name: string): string {
  return fileURLToPath(new URL(`../examples/${name}`, import.meta.url));
}

describe("compare CLI", () => {
  it("exits 1 for examples/baseline.json vs examples/breaking.json", async () => {
    const result = await runCli(["compare", example("baseline.json"), example("breaking.json")]);
    expect(result.status, result.stderr).toBe(1);
  });

  it("exits 0 for examples/baseline.json vs examples/compatible.json", async () => {
    const result = await runCli(["compare", example("baseline.json"), example("compatible.json")]);
    expect(result.status, result.stderr).toBe(0);
  });

  it("prints help that mentions demo, snapshot, check, update, host, and behavior", async () => {
    const result = await runCli(["--help"]);
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toMatch(/mcp-catalog-compat/);
    expect(result.stdout).toMatch(/demo/);
    expect(result.stdout).toMatch(/live/);
    expect(result.stdout).toMatch(/snapshot/);
    expect(result.stdout).toMatch(/check/);
    expect(result.stdout).toMatch(/update/);
    expect(result.stdout).toMatch(/host/);
    expect(result.stdout).toMatch(/behavior/);
  });

  it("treats npm bin shims as the CLI entry, not only dist/cli.js", () => {
    const self = fileURLToPath(new URL("../src/cli.ts", import.meta.url));
    expect(isCliEntry(self, self)).toBe(true);
    expect(isCliEntry("/tmp/node_modules/.bin/mcp-catalog-compat", self)).toBe(true);
    expect(isCliEntry("C:/repo/node_modules/.bin/mcp-catalog-compat.cmd", self)).toBe(true);
    expect(isCliEntry("/tmp/node_modules/vitest/vitest.mjs", self)).toBe(false);
  });

  it("resolves bundled examples/ fixtures when the working directory has no copy", () => {
    const missingRoot = mkdtempSync(join(tmpdir(), "mcp-compat-examples-"));
    const resolved = resolveCatalogPath(join(missingRoot, "examples", "breaking.json"));
    expect(existsSync(resolved)).toBe(true);
    expect(resolved.replaceAll("\\", "/")).toMatch(/\/examples\/breaking\.json$/);
    expect(resolveCatalogPath(join(missingRoot, "missing.json"))).toBe(join(missingRoot, "missing.json"));
  });

  it("resolves bundled corpus/pairs fixtures when the working directory has no copy", () => {
    const missingRoot = mkdtempSync(join(tmpdir(), "mcp-compat-corpus-"));
    const resolved = resolveCatalogPath(
      join(missingRoot, "corpus", "pairs", "playwright-mcp@0.0.71.json"),
    );
    expect(existsSync(resolved)).toBe(true);
    expect(resolved.replaceAll("\\", "/")).toMatch(/\/corpus\/pairs\/playwright-mcp@0\.0\.71\.json$/);
  });

  it("compares a bundled historical pair from a missing working directory", async () => {
    const missingRoot = mkdtempSync(join(tmpdir(), "mcp-compat-pair-"));
    const result = await runCli([
      "compare",
      join(missingRoot, "corpus", "pairs", "playwright-mcp@0.0.71.json"),
      join(missingRoot, "corpus", "pairs", "playwright-mcp@0.0.72.json"),
    ]);
    expect(result.status, result.stdout + result.stderr).toBe(1);
    expect(result.stdout).toMatch(/TOOL_REMOVED/);
    expect(result.stdout).toMatch(/browser_run_code/);
  });

  it("runs the bundled demo split without needing fixture paths", async () => {
    const split = await runCli(["demo"]);
    expect(split.status, split.stdout + split.stderr).toBe(0);
    expect(split.stdout).toMatch(/optional-add/);
    expect(split.stdout).toMatch(/REQUIRED_ADDED/);
    expect(split.stdout).toMatch(/DESCRIPTION_CHANGED/);
    expect(split.stdout).toMatch(/Demo split matched/);

    const breaking = await runCli(["demo", "breaking"]);
    expect(breaking.status, breaking.stdout + breaking.stderr).toBe(1);
  });

  it("runs the bundled live demo against A, B, and C from any directory", async () => {
    const live = await runCli(["demo", "live"]);
    expect(live.status, live.stdout + live.stderr).toBe(0);
    expect(live.stdout).toMatch(/REQUIRED_ADDED/);
    expect(live.stdout).toMatch(/DESCRIPTION_CHANGED/);
    expect(live.stdout).toMatch(/Live demo split matched/);
  }, 60_000);

  it("refuses to write a snapshot when CI is set", async () => {
    const previous = process.env.CI;
    process.env.CI = "true";
    try {
      const result = await runCli(["snapshot", "--out", "should-not-write.json", "--", process.execPath, "-e", ""]);
      expect(result.status).toBe(2);
      expect(result.stderr).toMatch(/refuses to write/);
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
