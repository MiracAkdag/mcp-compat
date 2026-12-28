import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { isCliEntry, main, resolveBundledPath, resolveCatalogPath } from "../src/cli.js";
import { startModernHttp, startUnauthorizedHttp } from "./fixtures/http-servers.mjs";

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

function example(name: string): string {
  return fileURLToPath(new URL(`../examples/${name}`, import.meta.url));
}

function corpusPair(name: string): string {
  return fileURLToPath(new URL(`../corpus/pairs/${name}`, import.meta.url));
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

  it("prints help that mentions demo, snapshot, check, update, host, behavior, and replay", async () => {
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
    expect(result.stdout).toMatch(/replay/);
    expect(result.stdout).toMatch(/extract-traces <log>/);
    expect(result.stdout).toMatch(/--strip-key <name>/);
    expect(result.stdout).toMatch(/--no-dedupe/);
    expect(result.stdout).toMatch(/--header-env <Header-Name=ENV_VAR>/);
  });

  it("treats npm bin shims as the CLI entry, not only dist/cli.js", () => {
    const self = fileURLToPath(new URL("../src/cli.ts", import.meta.url));
    expect(isCliEntry(self, self)).toBe(true);
    expect(isCliEntry("/tmp/node_modules/.bin/mcp-catalog-compat", self)).toBe(true);
    expect(isCliEntry("C:/repo/node_modules/.bin/mcp-catalog-compat.cmd", self)).toBe(true);
    expect(isCliEntry("/tmp/node_modules/vitest/vitest.mjs", self)).toBe(false);
    expect(isCliEntry("/opt/unrelated/cli.js", self)).toBe(false);
    expect(isCliEntry("C:/tools/other-cli/cli.js", self)).toBe(false);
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

  it("does not treat flags after -- as CLI flags", async () => {
    const helpLeak = await runCli([
      "compare",
      example("baseline.json"),
      example("breaking.json"),
      "--",
      "--help",
      "--json",
      "--ignore-descriptions",
      "--call",
    ]);
    expect(helpLeak.status, helpLeak.stderr).toBe(1);
    expect(helpLeak.stdout).toMatch(/REQUIRED_ADDED/);
    expect(helpLeak.stdout).not.toMatch(/Usage:/);
    expect(() => JSON.parse(helpLeak.stdout)).toThrow();

    const behavior = await runCli([
      "behavior",
      "--allow",
      "echo",
      "--json",
      "--",
      process.execPath,
      fileURLToPath(new URL("./fixtures/behavior-stdio.mjs", import.meta.url)),
      "--call",
      "--json",
      "--help",
      "--ignore-descriptions",
    ]);
    expect(behavior.status, behavior.stderr).toBe(0);
    const parsed = JSON.parse(behavior.stdout) as { dryRun: boolean };
    expect(parsed.dryRun).toBe(true);
  });

  it("accepts --fail-on=review and fails a description-only fixture", async () => {
    const result = await runCli([
      "compare",
      example("baseline.json"),
      example("description-only.json"),
      "--fail-on=review",
    ]);
    expect(result.status, result.stderr).toBe(1);
    expect(result.stdout).toMatch(/DESCRIPTION_CHANGED/);
  });

  it("accepts --timeout=1", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mcp-compat-timeout-"));
    tempDirs.push(dir);
    const baseline = join(dir, "baseline.json");
    const snap = await runCli([
      "snapshot",
      "--timeout=15000",
      "--out",
      baseline,
      "--",
      process.execPath,
      fileURLToPath(new URL("../examples/demo/server-a.mjs", import.meta.url)),
    ]);
    expect(snap.status, snap.stderr).toBe(0);
    const check = await runCli([
      "check",
      baseline,
      "--timeout=1",
      "--",
      process.execPath,
      fileURLToPath(new URL("../examples/demo/server-a.mjs", import.meta.url)),
    ]);
    expect(check.stderr).not.toMatch(/Unknown flag|Invalid --timeout|Missing value/);
    expect([0, 1, 2]).toContain(check.status);
  });

  it("rejects unknown flags and missing values", async () => {
    const unknown = await runCli(["compare", example("baseline.json"), example("compatible.json"), "--jsno"]);
    expect(unknown.status).toBe(2);
    expect(unknown.stderr).toMatch(/Unknown flag: --jsno/);

    const missing = await runCli(["compare", example("baseline.json"), example("compatible.json"), "--fail-on"]);
    expect(missing.status).toBe(2);
    expect(missing.stderr).toMatch(/Missing value for --fail-on/);

    const missingAllow = await runCli(["behavior", "--allow", "--", process.execPath, "-e", ""]);
    expect(missingAllow.status).toBe(2);
    expect(missingAllow.stderr).toMatch(/Missing value for --allow|--allow needs/);
  });

  it("loads a git baseline with --against HEAD~1:mcp-tools.json", async () => {
    const repo = mkdtempSync(join(tmpdir(), "mcp-compat-against-"));
    tempDirs.push(repo);
    git(repo, ["init"]);
    git(repo, ["config", "user.name", "mcp-compat-test"]);
    git(repo, ["config", "user.email", "mcp-compat-test@example.com"]);
    git(repo, ["config", "commit.gpgsign", "false"]);
    git(repo, ["config", "core.autocrlf", "false"]);
    writeFileSync(join(repo, "mcp-tools.json"), readFileSync(example("baseline.json")));
    git(repo, ["add", "mcp-tools.json"]);
    git(repo, ["commit", "-m", "baseline"]);
    writeFileSync(join(repo, "mcp-tools.json"), readFileSync(example("breaking.json")));
    git(repo, ["add", "mcp-tools.json"]);
    git(repo, ["commit", "-m", "candidate"]);

    const previous = process.cwd();
    process.chdir(repo);
    try {
      const result = await runCli([
        "compare",
        join(repo, "mcp-tools.json"),
        "--against",
        "HEAD~1:mcp-tools.json",
        "--json",
      ]);
      expect(result.status, result.stdout + result.stderr).toBe(1);
      expect(result.stdout).toMatch(/REQUIRED_ADDED/);
    } finally {
      process.chdir(previous);
    }
  });

  it("applies an active policy waiver and fails closed on an expired waiver", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mcp-compat-policy-"));
    tempDirs.push(dir);
    const active = join(dir, "active.policy.json");
    const expired = join(dir, "expired.policy.json");
    writeFileSync(
      active,
      JSON.stringify({
        version: 1,
        failOn: "review",
        waivers: [
          {
            rule: "DESCRIPTION_CHANGED",
            owner: "compat",
            expires: "2099-01-01",
            reason: "Reviewed description rewrite.",
          },
        ],
      }),
    );
    writeFileSync(
      expired,
      JSON.stringify({
        version: 1,
        waivers: [
          {
            rule: "DESCRIPTION_CHANGED",
            owner: "compat",
            expires: "2020-01-01",
            reason: "Stale waiver.",
          },
        ],
      }),
    );

    const waived = await runCli([
      "compare",
      example("baseline.json"),
      example("description-only.json"),
      "--policy",
      active,
      "--json",
    ]);
    expect(waived.status, waived.stdout + waived.stderr).toBe(0);

    const stale = await runCli([
      "compare",
      example("baseline.json"),
      example("description-only.json"),
      "--policy",
      expired,
      "--json",
    ]);
    expect(stale.status, stale.stdout + stale.stderr).toBe(1);
    expect(stale.stdout).toMatch(/WAIVER_EXPIRED/);
  });

  it("fails --strict-hash on a tampered lockfile", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mcp-compat-hash-"));
    tempDirs.push(dir);
    const baseline = join(dir, "baseline.json");
    const snap = await runCli([
      "snapshot",
      "--out",
      baseline,
      "--",
      process.execPath,
      fileURLToPath(new URL("../examples/demo/server-a.mjs", import.meta.url)),
    ]);
    expect(snap.status, snap.stderr).toBe(0);
    const lock = JSON.parse(readFileSync(baseline, "utf8")) as { tools: Array<{ name: string }>; hash: string };
    lock.tools[0]!.name = "tampered_tool";
    writeFileSync(baseline, `${JSON.stringify(lock, null, 2)}\n`);

    const strict = await runCli(["compare", baseline, baseline, "--strict-hash"]);
    expect(strict.status, strict.stderr).toBe(2);
    expect(strict.stderr).toMatch(/hash mismatch/i);
  });

  it("prints the completeness ledger and explains REQUIRED_ADDED", async () => {
    const ledger = await runCli(["ledger"]);
    expect(ledger.status, ledger.stderr).toBe(0);
    expect(ledger.stdout).toMatch(/required/);
    expect(ledger.stdout).toMatch(/json-schema/);

    const json = await runCli(["ledger", "--json"]);
    expect(json.status, json.stderr).toBe(0);
    const parsed = JSON.parse(json.stdout) as { entries: unknown[] };
    expect(parsed.entries.length).toBeGreaterThan(10);

    const explain = await runCli(["explain", "REQUIRED_ADDED"]);
    expect(explain.status, explain.stderr).toBe(0);
    expect(explain.stdout).toMatch(/REQUIRED_ADDED/);
    expect(explain.stdout).toMatch(/input/);

    const unknown = await runCli(["explain", "NOT_A_REAL_RULE"]);
    expect(unknown.status).toBe(2);
    expect(unknown.stderr).toMatch(/Unknown rule/);
  });

  it("explains directional severity for TYPE_NARROWED, opened extras, and content mismatch", async () => {
    const cases = [
      {
        id: "TYPE_NARROWED",
        severity: /input: breaking; output: compatible if the new type is a subtype/,
        meaning: /number → integer is a stronger guarantee/,
      },
      {
        id: "OUTPUT_ADDITIONAL_PROPERTIES_OPENED",
        severity: /^breaking$/,
        meaning: /baseline reader schema rejected/,
      },
      {
        id: "UNEVALUATED_PROPERTIES_OPENED",
        severity: /input: compatible; output: breaking/,
        meaning: /no longer closes unevaluated properties/,
      },
      {
        id: "BEHAVIOR_CONTENT_MISMATCH",
        severity: /^review$/,
        meaning: /single JSON text content entry disagrees with structuredContent/,
      },
    ] as const;

    for (const item of cases) {
      const result = await runCli(["explain", item.id, "--json"]);
      expect(result.status, result.stderr).toBe(0);
      const parsed = JSON.parse(result.stdout) as {
        rule: { severity: string; direction: string; meaning: string };
      };
      expect(parsed.rule.severity).toMatch(item.severity);
      expect(parsed.rule.meaning).toMatch(item.meaning);
    }
  });

  it("explains PATTERN_NARROWED and PATTERN_WIDENED as JSON", async () => {
    const cases = [
      {
        id: "PATTERN_NARROWED",
        severity: "input: breaking; output: compatible",
        meaning: /shortest string accepted by the baseline pattern and rejected by the candidate pattern.*Ajv/,
      },
      {
        id: "PATTERN_WIDENED",
        severity: "input: compatible; output: breaking",
        meaning: /shortest string accepted by the candidate pattern and rejected by the baseline pattern/,
      },
    ];

    for (const item of cases) {
      const result = await runCli(["explain", item.id, "--json"]);
      expect(result.status, result.stderr).toBe(0);
      const parsed = JSON.parse(result.stdout) as {
        id: string;
        rule: { severity: string; direction: string; meaning: string };
      };
      expect(parsed.id).toBe(item.id);
      expect(parsed.rule.severity).toBe(item.severity);
      expect(parsed.rule.direction).toBe("input / output");
      expect(parsed.rule.meaning).toMatch(/NFA product automaton/);
      expect(parsed.rule.meaning).toMatch(item.meaning);
    }
  });

  it("keeps exactly one node shebang at the top of dist/cli.js when that bundle exists", () => {
    const bundled = fileURLToPath(new URL("../dist/cli.js", import.meta.url));
    if (!existsSync(bundled)) return;
    const source = readFileSync(bundled, "utf8");
    expect(source.startsWith("#!/usr/bin/env node\n")).toBe(true);
    expect(source.split(/\r?\n/).filter((line) => line.startsWith("#!"))).toEqual(["#!/usr/bin/env node"]);
  });

  it("refuses snapshot and update writes when GITHUB_ACTIONS=true", async () => {
    const previous = process.env.GITHUB_ACTIONS;
    process.env.GITHUB_ACTIONS = "true";
    const dir = mkdtempSync(join(tmpdir(), "mcp-compat-gha-"));
    tempDirs.push(dir);
    const baseline = join(dir, "baseline.json");
    writeFileSync(baseline, readFileSync(example("baseline.json")));
    try {
      const snap = await runCli(["snapshot", "--out", join(dir, "out.json"), "--", process.execPath, "-e", ""]);
      expect(snap.status).toBe(2);
      expect(snap.stderr).toMatch(/refuses to write/);
      const update = await runCli([
        "update",
        baseline,
        "--",
        process.execPath,
        fileURLToPath(new URL("../examples/demo/server-a.mjs", import.meta.url)),
      ]);
      expect(update.status).toBe(2);
      expect(update.stderr).toMatch(/refuses to write/);
    } finally {
      if (previous === undefined) delete process.env.GITHUB_ACTIONS;
      else process.env.GITHUB_ACTIONS = previous;
    }
  });

  it("replays recorded Chrome click arguments against 1.7.0 and 1.8.0 catalogs", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mcp-compat-replay-cli-"));
    tempDirs.push(dir);
    const traces = join(dir, "traces.jsonl");
    writeFileSync(traces, `{"id":"click-old","tool":"click","arguments":{"uid":"1_1"}}\n`);

    const accepted = await runCli([
      "replay",
      corpusPair("chrome-devtools-mcp@1.7.0.json"),
      traces,
    ]);
    expect(accepted.status, accepted.stdout + accepted.stderr).toBe(0);
    expect(accepted.stdout).toMatch(/1 ok, 0 broken/);

    const rejected = await runCli([
      "replay",
      corpusPair("chrome-devtools-mcp@1.8.0.json"),
      traces,
    ]);
    expect(rejected.status, rejected.stdout + rejected.stderr).toBe(1);
    expect(rejected.stdout).toMatch(/INVALID_ARGUMENTS/);
    expect(rejected.stdout).toMatch(/pageId/);

    const json = await runCli([
      "replay",
      corpusPair("chrome-devtools-mcp@1.8.0.json"),
      traces,
      "--json",
    ]);
    expect(json.status, json.stdout + json.stderr).toBe(1);
    const parsed = JSON.parse(json.stdout) as { schemaVersion: string; outcomes: Array<{ code?: string }> };
    expect(parsed.schemaVersion).toBe("mcp-catalog-compat.replay.v1");
    expect(parsed.outcomes[0]?.code).toBe("INVALID_ARGUMENTS");

    const missing = await runCli([
      "replay",
      corpusPair("chrome-devtools-mcp@1.7.0.json"),
      join(dir, "missing-traces.jsonl"),
    ]);
    expect(missing.status).toBe(2);
    expect(missing.stderr).toMatch(/Cannot read/);
  });

  it("rejects compare flags on replay and needs both catalog and traces", async () => {
    const unknown = await runCli([
      "replay",
      corpusPair("chrome-devtools-mcp@1.7.0.json"),
      "traces.jsonl",
      "--fail-on",
      "breaking",
    ]);
    expect(unknown.status).toBe(2);
    expect(unknown.stderr).toMatch(/Unknown flag: --fail-on/);

    const missingPositional = await runCli(["replay", corpusPair("chrome-devtools-mcp@1.7.0.json")]);
    expect(missingPositional.status).toBe(2);
    expect(missingPositional.stderr).toMatch(/replay needs a catalog file and a traces file/);
  });

  it("resolves bundled corpus catalogs for replay from another cwd", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mcp-compat-replay-cwd-"));
    tempDirs.push(dir);
    const traces = join(dir, "traces.jsonl");
    writeFileSync(traces, `{"tool":"click","arguments":{"uid":"1_1"}}\n`);
    const previous = process.cwd();
    process.chdir(dir);
    try {
      const result = await runCli([
        "replay",
        "corpus/pairs/chrome-devtools-mcp@1.7.0.json",
        traces,
      ]);
      expect(result.status, result.stdout + result.stderr).toBe(0);
    } finally {
      process.chdir(previous);
    }
  });

  it("replays bundled examples/traces.jsonl from an empty cwd", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mcp-compat-bundled-traces-"));
    tempDirs.push(dir);
    const previous = process.cwd();
    process.chdir(dir);
    try {
      const accepted = await runCli(["replay", "corpus/pairs/chrome-devtools-mcp@1.7.0.json", "examples/traces.jsonl"]);
      expect(accepted.status, accepted.stdout + accepted.stderr).toBe(0);
      expect(accepted.stdout).toMatch(/2 ok, 0 broken/);

      const rejected = await runCli(["replay", "corpus/pairs/chrome-devtools-mcp@1.8.0.json", "examples/traces.jsonl"]);
      expect(rejected.status, rejected.stdout + rejected.stderr).toBe(1);
      expect(rejected.stdout).toMatch(/INVALID_ARGUMENTS/);

      for (const path of ["examples/demo/traces.jsonl", "examples/baseline.json", "other/traces.jsonl", "examples/missing.jsonl"]) {
        expect(resolveBundledPath(path)).toBe(path);
      }

      mkdirSync(join(dir, "examples"));
      writeFileSync(join(dir, "examples", "traces.jsonl"), `{"tool":"click","arguments":{"uid":"1_1"}}\n`);
      expect(resolveBundledPath("examples/traces.jsonl")).toBe("examples/traces.jsonl");
    } finally {
      process.chdir(previous);
    }
  });

  it("extracts traces from a JSONL log with --strip-key and --no-dedupe", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mcp-compat-extract-cli-"));
    tempDirs.push(dir);
    const log = join(dir, "calls.jsonl");
    const call = (id: number) =>
      JSON.stringify({
        jsonrpc: "2.0",
        id,
        method: "tools/call",
        params: { name: "click", arguments: { uid: "1_1", apiToken: "secret", userEmail: "a@b.c" } },
      });
    writeFileSync(log, `${JSON.stringify({ jsonrpc: "2.0", id: 0, method: "initialize" })}\n${call(1)}\n${call(2)}\n`);
    const parse = (text: string) =>
      text
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line) as { id: string; tool: string; arguments: Record<string, unknown> });

    const plain = await runCli(["extract-traces", log]);
    expect(plain.status, plain.stderr).toBe(0);
    expect(plain.stderr).toBe("");
    expect(parse(plain.stdout)).toEqual([
      { id: "1", tool: "click", arguments: { uid: "1_1", apiToken: "secret", userEmail: "a@b.c" } },
    ]);

    const stripped = await runCli(["extract-traces", log, "--strip-key", "token", "--strip-key=email"]);
    expect(stripped.status, stripped.stderr).toBe(0);
    expect(parse(stripped.stdout)[0]?.arguments).toEqual({
      uid: "1_1",
      apiToken: "[redacted]",
      userEmail: "[redacted]",
    });

    const kept = await runCli(["extract-traces", log, "--no-dedupe", "--strip-key", "token"]);
    expect(kept.status, kept.stderr).toBe(0);
    const traces = parse(kept.stdout);
    expect(traces.map((trace) => trace.id)).toEqual(["1", "2"]);
    expect(traces.every((trace) => trace.arguments.apiToken === "[redacted]")).toBe(true);

    const out = join(dir, "traces.jsonl");
    writeFileSync(out, "x".repeat(1000));
    const written = await runCli(["extract-traces", log, "--out", out]);
    expect(written.status, written.stderr).toBe(0);
    expect(written.stdout).toBe("");
    expect(readFileSync(out, "utf8")).toBe(plain.stdout);

    const fresh = join(dir, "fresh.jsonl");
    const created = await runCli(["extract-traces", log, "--out", fresh]);
    expect(created.status, created.stderr).toBe(0);
    expect(readFileSync(fresh, "utf8")).toBe(plain.stdout);

    const missing = await runCli(["extract-traces"]);
    expect(missing.status).toBe(2);
    expect(missing.stderr).toMatch(/extract-traces needs exactly one log file/);

    const unreadable = await runCli(["extract-traces", join(dir, "missing.jsonl")]);
    expect(unreadable.status).toBe(2);
    expect(unreadable.stderr).toMatch(/Cannot read/);
  });

  it("does not treat --strip-key token as a substring of max_tokens or tokenize", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mcp-compat-strip-word-"));
    tempDirs.push(dir);
    const log = join(dir, "calls.jsonl");
    writeFileSync(
      log,
      `${JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
          name: "search",
          arguments: { token: "s", api_token: "a", accessToken: "b", "x-token": "c", max_tokens: 8, tokenize: true },
        },
      })}\n`,
    );

    const stripped = await runCli(["extract-traces", log, "--strip-key", "token"]);
    expect(stripped.status, stripped.stderr).toBe(0);
    expect(JSON.parse(stripped.stdout)).toEqual({
      id: "1",
      tool: "search",
      arguments: {
        token: "[redacted]",
        api_token: "[redacted]",
        accessToken: "[redacted]",
        "x-token": "[redacted]",
        max_tokens: 8,
        tokenize: true,
      },
    });
  });

  it("extracts Anthropic tool_use and OpenAI function_call transcripts", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mcp-compat-transcript-"));
    tempDirs.push(dir);
    const log = join(dir, "transcript.jsonl");
    writeFileSync(
      log,
      [
        JSON.stringify({
          type: "assistant",
          message: {
            content: [{ type: "tool_use", id: "toolu_1", name: "click", input: { uid: "1_1" } }],
          },
        }),
        JSON.stringify({
          type: "function_call",
          call_id: "call_2",
          name: "hover",
          arguments: '{"uid":"1_2"}',
        }),
        JSON.stringify({
          request: { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "list_pages" } },
        }),
      ].join("\n"),
    );

    const result = await runCli(["extract-traces", log]);
    expect(result.status, result.stderr).toBe(0);
    expect(
      result.stdout
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line)),
    ).toEqual([
      { id: "toolu_1", tool: "click", arguments: { uid: "1_1" } },
      { id: "call_2", tool: "hover", arguments: { uid: "1_2" } },
      { id: "3", tool: "list_pages", arguments: {} },
    ]);
  });

  it("reads repeatable --header-env values and never prints the secret", async () => {
    const server = await startModernHttp();
    const previousAuth = process.env.MCP_HTTP_AUTH;
    const previousKey = process.env.MCP_HTTP_API_KEY;
    process.env.MCP_HTTP_AUTH = "Bearer header-env-secret";
    process.env.MCP_HTTP_API_KEY = "api-key-secret";
    try {
      const result = await runCli([
        "snapshot",
        "--http",
        server.url,
        "--header-env",
        "Authorization=MCP_HTTP_AUTH",
        "--header-env=X-Api-Key=MCP_HTTP_API_KEY",
      ]);
      expect(result.status, result.stderr).toBe(0);
      expect(`${result.stdout}${result.stderr}`).not.toContain("header-env-secret");
      expect(`${result.stdout}${result.stderr}`).not.toContain("api-key-secret");
      const catalog = JSON.parse(result.stdout) as { auth?: { headerNames?: string[] }; tools: Array<{ name: string }> };
      expect(catalog.tools.map((tool) => tool.name)).toEqual(["http_alpha"]);
      expect(catalog.auth?.headerNames).toEqual(["authorization", "x-api-key"]);
    } finally {
      if (previousAuth === undefined) delete process.env.MCP_HTTP_AUTH;
      else process.env.MCP_HTTP_AUTH = previousAuth;
      if (previousKey === undefined) delete process.env.MCP_HTTP_API_KEY;
      else process.env.MCP_HTTP_API_KEY = previousKey;
      await server.close();
    }
  });

  it("exits 2 for invalid, unset, or empty --header-env values", async () => {
    const previous = process.env.MCP_HTTP_AUTH;
    delete process.env.MCP_HTTP_AUTH;
    try {
      const invalid = await runCli(["snapshot", "--http", "http://127.0.0.1:9/mcp", "--header-env", "Authorization:MCP_HTTP_AUTH"]);
      expect(invalid.status).toBe(2);
      expect(invalid.stderr).toMatch(/Header-Name=ENV_VAR/);

      const missingEq = await runCli(["check", example("baseline.json"), "--http", "http://127.0.0.1:9/mcp", "--header-env", "MCP_HTTP_AUTH"]);
      expect(missingEq.status).toBe(2);
      expect(missingEq.stderr).toMatch(/Header-Name=ENV_VAR/);

      const unset = await runCli(["update", example("baseline.json"), "--http", "http://127.0.0.1:9/mcp", "--header-env", "Authorization=MCP_HTTP_AUTH"]);
      expect(unset.status).toBe(2);
      expect(unset.stderr).toMatch(/MCP_HTTP_AUTH is unset or empty/);

      process.env.MCP_HTTP_AUTH = "   ";
      const empty = await runCli([
        "behavior",
        "--allow",
        "echo",
        "--http",
        "http://127.0.0.1:9/mcp",
        "--header-env",
        "Authorization=MCP_HTTP_AUTH",
      ]);
      expect(empty.status).toBe(2);
      expect(empty.stderr).toMatch(/MCP_HTTP_AUTH is unset or empty/);
      expect(`${empty.stdout}${empty.stderr}`).not.toContain("   ");

      const stdio = await runCli([
        "snapshot",
        "--header-env",
        "Authorization=MCP_HTTP_AUTH",
        "--",
        process.execPath,
        "-e",
        "",
      ]);
      expect(stdio.status).toBe(2);
      expect(stdio.stderr).toMatch(/--header-env requires --http/);
    } finally {
      if (previous === undefined) delete process.env.MCP_HTTP_AUTH;
      else process.env.MCP_HTTP_AUTH = previous;
    }
  });

  it("does not print --header-env secrets when HTTP capture fails", async () => {
    const server = await startUnauthorizedHttp();
    const previous = process.env.MCP_HTTP_AUTH;
    process.env.MCP_HTTP_AUTH = "Bearer header-env-fail-secret";
    try {
      const result = await runCli(["snapshot", "--http", server.url, "--header-env", "Authorization=MCP_HTTP_AUTH"]);
      expect(result.status).toBe(2);
      expect(`${result.stdout}${result.stderr}`).not.toContain("header-env-fail-secret");
    } finally {
      if (previous === undefined) delete process.env.MCP_HTTP_AUTH;
      else process.env.MCP_HTTP_AUTH = previous;
      await server.close();
    }
  });

  it("refuses to overwrite a symlink with extract-traces --out", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mcp-compat-extract-link-"));
    tempDirs.push(dir);
    const log = join(dir, "calls.jsonl");
    writeFileSync(log, `${JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "ping" } })}\n`);
    const target = join(dir, "target.jsonl");
    writeFileSync(target, "untouched\n");
    const link = join(dir, "link.jsonl");
    try {
      symlinkSync(target, link);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "EPERM" && code !== "EACCES") throw error;
      // Windows without symlink privileges still allows directory junctions.
      const folder = join(dir, "folder");
      mkdirSync(folder);
      symlinkSync(folder, link, "junction");
    }

    const result = await runCli(["extract-traces", log, "--out", link]);
    expect(result.status).toBe(2);
    expect(result.stderr).toMatch(/Refusing to overwrite symlink/);
    expect(readFileSync(target, "utf8")).toBe("untouched\n");
  });

  it("resolves bundled examples/baseline.json for check from another cwd", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mcp-compat-check-cwd-"));
    tempDirs.push(dir);
    const previous = process.cwd();
    process.chdir(dir);
    try {
      const result = await runCli([
        "check",
        "examples/baseline.json",
        "--",
        process.execPath,
        fileURLToPath(new URL("../examples/demo/server-a.mjs", import.meta.url)),
      ]);
      expect(result.status, result.stdout + result.stderr).not.toBe(2);
      expect(result.stderr).not.toMatch(/Cannot read|missing/i);
    } finally {
      process.chdir(previous);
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

function git(cwd: string, args: string[]): void {
  execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    shell: false,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
}
