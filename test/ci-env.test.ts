import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { main } from "../src/cli.js";

const CI_ENV_VARS = ["CI", "GITHUB_ACTIONS", "TF_BUILD", "JENKINS_URL", "BUILDKITE", "GITLAB_CI", "CIRCLECI"] as const;

const CI_CASES: Array<{ name: (typeof CI_ENV_VARS)[number]; value: string }> = [
  { name: "CI", value: "true" },
  { name: "GITHUB_ACTIONS", value: "true" },
  { name: "TF_BUILD", value: "true" },
  { name: "JENKINS_URL", value: "https://ci.example" },
  { name: "BUILDKITE", value: "true" },
  { name: "GITLAB_CI", value: "true" },
  { name: "CIRCLECI", value: "true" },
];

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

function cliBundle(): string {
  return fileURLToPath(new URL("../dist/cli.js", import.meta.url));
}

function demoServer(name: string): string {
  return fileURLToPath(new URL(`../examples/demo/${name}`, import.meta.url));
}

function isCiEnvKey(key: string): boolean {
  return CI_ENV_VARS.some((name) => key.toLowerCase() === name.toLowerCase());
}

function envWithoutCi(overrides: Record<string, string> = {}): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env };
  for (const key of Object.keys(env)) {
    if (isCiEnvKey(key)) delete env[key];
  }
  return { ...env, ...overrides };
}

function runSpawnedCli(
  args: string[],
  env: NodeJS.ProcessEnv,
): { status: number; stdout: string; stderr: string } {
  const bundled = cliBundle();
  expect(existsSync(bundled), "dist/cli.js is required for CI env spawn tests").toBe(true);
  const result = spawnSync(process.execPath, [bundled, ...args], {
    encoding: "utf8",
    env,
    windowsHide: true,
  });
  if (result.error) throw result.error;
  return {
    status: result.status ?? 1,
    stdout: result.stdout ?? "",
    stderr: result.stderr ?? "",
  };
}

describe("CI write refusal", () => {
  it.each(CI_CASES)("refuses snapshot --out when $name is set", ({ name, value }) => {
    const dir = mkdtempSync(join(tmpdir(), "mcp-compat-ci-env-"));
    tempDirs.push(dir);
    const out = join(dir, "should-not-write.json");
    const result = runSpawnedCli(
      ["snapshot", "--out", out, "--", process.execPath, "-e", ""],
      envWithoutCi({ [name]: value }),
    );
    expect(result.status, result.stdout + result.stderr).toBe(2);
    expect(result.stderr).toMatch(/refuses to write/);
    expect(result.stderr).toMatch(new RegExp(`${name}=`));
    expect(existsSync(out)).toBe(false);
  });

  it("does not let a parent GITHUB_ACTIONS=true environment pollute snapshot unit tests", async () => {
    for (const name of CI_ENV_VARS) {
      expect(process.env[name], `${name} should be cleared by test/setup.ts`).toBeUndefined();
    }
    for (const key of Object.keys(process.env)) {
      expect(isCiEnvKey(key), `${key} should be cleared by test/setup.ts`).toBe(false);
    }

    const dir = mkdtempSync(join(tmpdir(), "mcp-compat-ci-env-local-"));
    tempDirs.push(dir);
    const baseline = join(dir, "baseline.json");
    const snap = await runCli(["snapshot", "--out", baseline, "--", process.execPath, demoServer("server-a.mjs")]);
    expect(snap.status, snap.stderr).toBe(0);
    expect(existsSync(baseline)).toBe(true);
    const saved = JSON.parse(readFileSync(baseline, "utf8")) as { tools: Array<{ name: string }> };
    expect(saved.tools.map((tool) => tool.name).sort()).toEqual(["list_notebooks", "search_notes"]);

    const spawned = runSpawnedCli(
      ["snapshot", "--out", join(dir, "spawned.json"), "--", process.execPath, demoServer("server-a.mjs")],
      envWithoutCi(),
    );
    expect(spawned.status, spawned.stdout + spawned.stderr).toBe(0);
    expect(existsSync(join(dir, "spawned.json"))).toBe(true);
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
