import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { main } from "../src/cli.js";

function demoServer(name: string): string {
  return fileURLToPath(new URL(`../examples/demo/${name}`, import.meta.url));
}

describe("demo servers", () => {
  it("captures A and passes check against the same server", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mcp-compat-demo-"));
    const baseline = join(dir, "baseline.json");
    const snap = await runCli(["snapshot", "--out", baseline, "--", process.execPath, demoServer("server-a.mjs")]);
    expect(snap.status, snap.stderr).toBe(0);
    const saved = JSON.parse(readFileSync(baseline, "utf8")) as { tools: Array<{ name: string }> };
    expect(saved.tools.map((tool) => tool.name).sort()).toEqual(["list_notebooks", "search_notes"]);

    const check = await runCli(["check", baseline, "--", process.execPath, demoServer("server-a.mjs")]);
    expect(check.status, check.stderr).toBe(0);
  });

  it("fails check of A against B with the breaking catalog findings", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mcp-compat-demo-"));
    const baseline = join(dir, "baseline.json");
    const snap = await runCli(["snapshot", "--out", baseline, "--", process.execPath, demoServer("server-a.mjs")]);
    expect(snap.status, snap.stderr).toBe(0);

    const check = await runCli([
      "check",
      "--json",
      baseline,
      "--",
      process.execPath,
      demoServer("server-b.mjs"),
    ]);
    expect(check.status, check.stderr).toBe(1);
    const codes = findingCodes(check.stdout);
    expect(codes).toContain("TOOL_REMOVED");
    expect(codes).toContain("REQUIRED_ADDED");
    expect(codes).toContain("ENUM_NARROWED");
    expect(codes.includes("OUTPUT_REQUIRED_WEAKENED") || codes.includes("OUTPUT_REQUIRED_REMOVED")).toBe(true);
  });

  it("passes A against C at breaking, and fails C at review because the description changed", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mcp-compat-demo-"));
    const baseline = join(dir, "baseline.json");
    const snap = await runCli(["snapshot", "--out", baseline, "--", process.execPath, demoServer("server-a.mjs")]);
    expect(snap.status, snap.stderr).toBe(0);

    const breaking = await runCli(["check", baseline, "--", process.execPath, demoServer("server-c.mjs")]);
    expect(breaking.status, breaking.stdout + breaking.stderr).toBe(0);

    const review = await runCli([
      "check",
      "--fail-on",
      "review",
      "--json",
      baseline,
      "--",
      process.execPath,
      demoServer("server-c.mjs"),
    ]);
    expect(review.status, review.stderr).toBe(1);
    expect(findingCodes(review.stdout)).toContain("DESCRIPTION_CHANGED");
  });
});

function findingCodes(stdout: string): string[] {
  const parsed = JSON.parse(stdout) as { findings: Array<{ code: string }> };
  return parsed.findings.map((finding) => finding.code);
}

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
