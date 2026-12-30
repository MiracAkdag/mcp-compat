#!/usr/bin/env node
import {
  closeSync,
  constants,
  copyFileSync,
  existsSync,
  fstatSync,
  ftruncateSync,
  lstatSync,
  mkdtempSync,
  openSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { validateHeaderValue } from "node:http";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { BehaviorError, runBehaviorCheck } from "./behavior.js";
import { COMPLETENESS_LEDGER, getLedgerEntry, getLedgerSummary } from "./compat/ledger.js";
import { compareTools, worstSeverity } from "./compat/tools.js";
import { ExtractError, extractTracesFromFile, formatTracesJsonl } from "./extract-traces.js";
import { GitRefError, readFileFromGitRef } from "./git.js";
import {
  assembleHostCatalog,
  diffHostCatalogFindings,
  HOST_IDS,
  HostCatalogError,
  loadHostCatalogFromUnknown,
  type AssembleHostCatalogInput,
  type HostId,
} from "./host.js";
import { ClientConfigError, findClientConfig, loadClientConfig, type ClientConfig } from "./client-config.js";
import { LoadError, loadCatalogFile, type LoadedCatalog } from "./load.js";
import { compareCaptureContext, verifyLockfileHash, type CaptureContextFields } from "./lock.js";
import { CaptureError } from "./mcp/errors.js";
import { applyPolicy, loadPolicyFile, PolicyError } from "./policy.js";
import { formatJson, formatMarkdown, formatSarif, formatText } from "./report.js";
import {
  formatReplayJson,
  formatReplayText,
  loadTracesFile,
  ReplayError,
  replayTraces,
} from "./replay.js";
import { captureCatalog, serializeCatalog, writeCatalog, type SnapshotTarget } from "./snapshot.js";
import type { CapturedCatalog } from "./mcp/client.js";
import type { CompareResult, Finding, PolicyConfig, ToolDef } from "./types.js";
import {
  captureServers,
  DEFAULT_LOCK_FILE,
  loadMcpLock,
  McpLockError,
  verifyServers,
  writeMcpLock,
  type VerifyReport,
} from "./verify.js";

const CLI_NAME = "mcp-catalog-compat";

const HELP = `${CLI_NAME} — can yesterday's MCP clients still call today's tools?

Every server in your MCP client config:
  ${CLI_NAME} lock      Record what each server offers today in ${DEFAULT_LOCK_FILE}
  ${CLI_NAME} verify    Fail when a call that worked against the lock no longer works

Usage:
  ${CLI_NAME} lock [--config <file>] [--out <file>] [--timeout <ms>]
  ${CLI_NAME} verify [--config <file>] [--lock <file>] [--json] [--fail-on <level>]
  ${CLI_NAME} demo [breaking|optional-add|description-only|live] [options]
  ${CLI_NAME} compare <baseline.json> <candidate.json> [options]
  ${CLI_NAME} compare examples/baseline.json examples/breaking.json
  ${CLI_NAME} snapshot [options] -- <command> [args...]
  ${CLI_NAME} snapshot --http <url> [options]
  ${CLI_NAME} check <baseline.json> [options] -- <command> [args...]
  ${CLI_NAME} check <baseline.json> --http <url> [options]
  ${CLI_NAME} update <baseline.json> [options] -- <command> [args...]
  ${CLI_NAME} update <baseline.json> --http <url> [options]
  ${CLI_NAME} host <baseline.json> <candidate.json> --host <id> --server-key <key> [options]
  ${CLI_NAME} behavior --allow <tool> [options] -- <command> [args...]
  ${CLI_NAME} behavior --allow <tool> --http <url> [options]
  ${CLI_NAME} replay <catalog.json> <traces.json> [--json]
  ${CLI_NAME} replay corpus/pairs/chrome-devtools-mcp@1.8.0.json examples/traces.jsonl
  ${CLI_NAME} extract-traces <log> [options]
  ${CLI_NAME} ledger [--json]
  ${CLI_NAME} explain <RULE_ID>

Lock and verify:
  --config <file>        Client config. Default: the first of .mcp.json, .cursor/mcp.json,
                         .vscode/mcp.json in the working directory
  --lock <file>          Lock file read by verify (default: ${DEFAULT_LOCK_FILE})
  --out <file>           Lock file written by lock (default: ${DEFAULT_LOCK_FILE})
  Both commands START every command the config declares. Run them only on a config you trust.

Compare options:
  --json                 Print machine-readable findings
  --markdown             Print a Markdown findings table
  --sarif                Print SARIF 2.1.0 findings
  --fail-on <level>      breaking | review | never   (default: breaking)
  --ignore-descriptions  Do not report description changes
  --against <ref[:path]> Load the baseline from a git ref without touching the working tree
  --policy <file>        Apply mcp-compat.policy.json waivers and failOn defaults
  --strict-hash          Exit 2 when a lockfile hash does not match its catalog

Live options:
  --http <url>           Capture a Streamable HTTP server
  --header <Name:Value>  Extra HTTP header; repeatable. Values are never printed
  --header-env <Header-Name=ENV_VAR>
                         Extra HTTP header whose value is read from ENV_VAR, so
                         secrets stay off the command line; repeatable.
                         Requires --http. Values are never printed
  --env <NAME[=VALUE]>   Extra process environment for a stdio server
  --out <file>           Write a canonical lockfile (snapshot)
  --timeout <ms>         Per-request timeout (default: 15000)
  --verbose              Include captured server stderr on failure

Host options:
  --host <id>            claude-code | cursor | vscode | raw
  --server-key <key>     MCP server key used by the named host

Behavior options:
  --allow <tool>         Allowlisted tool name; repeatable. Required.
  --call                 Invoke allowlisted tools. Default is dry-run.

Replay:
  replay <catalog> <traces>
                         Check recorded tools/call arguments against a catalog.
                         Never starts a server and never executes a tool.
                         A missing examples/<name>.jsonl resolves to the bundled example.
  --json                 Print mcp-catalog-compat.replay.v1

Extract traces:
  extract-traces <log>   Extract tools/call requests, Anthropic tool_use blocks, and
                         OpenAI function_call items from a JSONL, JSON, or mixed log
                         into replay JSONL. Runs offline: never executes a tool and
                         never touches the network. Prints to stdout by default.
  --out <file>           Write the JSONL to a file. Refuses to overwrite a symlink
  --strip-key <name>     Redact argument keys that equal <name> or contain it as a
                         whole camelCase, snake_case, or kebab-case word
                         (case-insensitive); repeatable
  --no-dedupe            Keep repeated calls with the same tool and arguments

Everything after the first -- is passed to the spawned server and is never parsed as a CLI flag.

Exit codes:
  0  compatible at the chosen fail-on level, snapshot or extract-traces succeeded, or every replayed call is ok
  1  findings at or above the fail-on level, or a replayed call is broken or unvalidated
  2  usage or input error

Accepted catalog shapes:
  { "tools": [ ... ] }
  { "result": { "tools": [ ... ] } }
  [ ... ]
  a lockfile written by snapshot
`;

const BOOLEAN_FLAGS = new Set([
  "--json",
  "--markdown",
  "--sarif",
  "--ignore-descriptions",
  "--verbose",
  "--strict-hash",
  "--call",
  "--no-dedupe",
  "--help",
  "-h",
]);

const VALUE_FLAGS = new Set([
  "--fail-on",
  "--timeout",
  "--http",
  "--header",
  "--header-env",
  "--env",
  "--out",
  "--allow",
  "--host",
  "--server-key",
  "--against",
  "--policy",
  "--strip-key",
  "--config",
  "--lock",
]);

const REPEATABLE_VALUE_FLAGS = new Set(["--header", "--header-env", "--env", "--allow", "--strip-key"]);

const COMMAND_FLAGS: Record<string, Set<string>> = {
  demo: new Set(["--json", "--markdown", "--sarif", "--fail-on", "--ignore-descriptions", "--verbose", "--help", "-h"]),
  compare: new Set([
    "--json",
    "--markdown",
    "--sarif",
    "--fail-on",
    "--ignore-descriptions",
    "--against",
    "--policy",
    "--strict-hash",
    "--verbose",
    "--help",
    "-h",
  ]),
  lock: new Set(["--config", "--out", "--timeout", "--help", "-h"]),
  verify: new Set([
    "--config",
    "--lock",
    "--json",
    "--fail-on",
    "--ignore-descriptions",
    "--timeout",
    "--help",
    "-h",
  ]),
  snapshot: new Set([
    "--http",
    "--header",
    "--header-env",
    "--env",
    "--out",
    "--timeout",
    "--verbose",
    "--help",
    "-h",
  ]),
  check: new Set([
    "--json",
    "--markdown",
    "--sarif",
    "--fail-on",
    "--ignore-descriptions",
    "--against",
    "--policy",
    "--strict-hash",
    "--http",
    "--header",
    "--header-env",
    "--env",
    "--timeout",
    "--verbose",
    "--help",
    "-h",
  ]),
  update: new Set([
    "--json",
    "--markdown",
    "--sarif",
    "--fail-on",
    "--ignore-descriptions",
    "--http",
    "--header",
    "--header-env",
    "--env",
    "--timeout",
    "--verbose",
    "--help",
    "-h",
  ]),
  host: new Set([
    "--json",
    "--markdown",
    "--sarif",
    "--fail-on",
    "--ignore-descriptions",
    "--policy",
    "--strict-hash",
    "--host",
    "--server-key",
    "--verbose",
    "--help",
    "-h",
  ]),
  behavior: new Set([
    "--json",
    "--markdown",
    "--sarif",
    "--fail-on",
    "--ignore-descriptions",
    "--allow",
    "--call",
    "--http",
    "--header",
    "--header-env",
    "--env",
    "--timeout",
    "--verbose",
    "--help",
    "-h",
  ]),
  ledger: new Set(["--json", "--verbose", "--help", "-h"]),
  explain: new Set(["--json", "--verbose", "--help", "-h"]),
  replay: new Set(["--json", "--verbose", "--help", "-h"]),
  "extract-traces": new Set(["--out", "--strip-key", "--no-dedupe", "--verbose", "--help", "-h"]),
};

const CI_ENV_VARS = ["CI", "GITHUB_ACTIONS", "TF_BUILD", "JENKINS_URL", "BUILDKITE", "GITLAB_CI", "CIRCLECI"] as const;

interface ParsedCli {
  command: string;
  flags: Map<string, string[]>;
  booleans: Set<string>;
  positionals: string[];
  serverArgs: string[] | undefined;
  failOnExplicit: boolean;
}

interface CompareCliOptions {
  json: boolean;
  markdown: boolean;
  sarif: boolean;
  ignoreDescriptions: boolean;
  failOn: string;
  failOnExplicit: boolean;
  against?: string;
  policyPath?: string;
  policy?: PolicyConfig;
  strictHash: boolean;
  verbose: boolean;
}

export async function main(argv: string[]): Promise<number> {
  const raw = argv.slice(2);
  const { cliArgs, serverArgs } = splitAtDash(raw);

  if (cliArgs.length === 0 || cliArgs.includes("-h") || cliArgs.includes("--help")) {
    process.stdout.write(HELP);
    return cliArgs.length === 0 ? 2 : 0;
  }

  const command = cliArgs[0]!;
  const verbose = cliArgs.includes("--verbose") || cliArgs.some((arg) => arg.startsWith("--verbose="));
  try {
    if (!(command in COMMAND_FLAGS) && command !== "help") {
      process.stderr.write(`Unknown command: ${command}\n\n${HELP}`);
      return 2;
    }
    if (command === "help") {
      process.stdout.write(HELP);
      return 0;
    }

    const parsed = parseCli(command, cliArgs, serverArgs);
    if (typeof parsed === "number") return parsed;

    if (command === "lock") return await runLock(parsed);
    if (command === "verify") return await runVerify(parsed);
    if (command === "demo") return await runDemo(parsed);
    if (command === "compare") return runCompare(parsed);
    if (command === "snapshot") return await runSnapshot(parsed);
    if (command === "check") return await runCheck(parsed);
    if (command === "update") return await runUpdate(parsed);
    if (command === "host") return runHost(parsed);
    if (command === "behavior") return await runBehavior(parsed);
    if (command === "replay") return runReplay(parsed);
    if (command === "extract-traces") return runExtractTraces(parsed);
    if (command === "ledger") return runLedger(parsed);
    if (command === "explain") return runExplain(parsed);
    process.stderr.write(`Unknown command: ${command}\n\n${HELP}`);
    return 2;
  } catch (error) {
    return writeFailure(error, verbose);
  }
}

function readConfigRun(
  command: "lock" | "verify",
  parsed: ParsedCli,
): { config: ClientConfig; timeoutMs: number } | number {
  if (parsed.positionals.length > 0 || parsed.serverArgs !== undefined) {
    process.stderr.write(`${command} takes no arguments. It reads servers from the client config.\n`);
    return 2;
  }
  const timeoutRaw = firstFlag(parsed, "--timeout");
  // A first run may download packages, so the default is longer than for a single capture.
  const timeoutMs = timeoutRaw === undefined ? 60_000 : Number(timeoutRaw);
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    process.stderr.write(`Invalid --timeout value: ${timeoutRaw}\n`);
    return 2;
  }
  const path = firstFlag(parsed, "--config") ?? findClientConfig(process.cwd());
  if (!path) {
    process.stderr.write("No .mcp.json, .cursor/mcp.json or .vscode/mcp.json here. Pass --config <file>.\n");
    return 2;
  }
  const config = loadClientConfig(path);
  if (config.servers.length === 0) {
    process.stderr.write(`${path} declares no enabled MCP servers.\n`);
    return 2;
  }
  process.stderr.write(`${command}: ${config.servers.length} server(s) from ${path}\n`);
  return { config, timeoutMs };
}

function writeFailedServers(failed: Record<string, string>): void {
  for (const [name, reason] of Object.entries(failed)) {
    process.stderr.write(`could not capture "${name}": ${reason}\n`);
  }
}

async function runLock(parsed: ParsedCli): Promise<number> {
  if (refuseCiWrite("lock")) return 2;
  const run = readConfigRun("lock", parsed);
  if (typeof run === "number") return run;
  const result = await captureServers(run.config, run.config.servers, {
    timeoutMs: run.timeoutMs,
    reportDescriptions: true,
  });
  if (Object.keys(result.failed).length > 0) {
    writeFailedServers(result.failed);
    process.stderr.write("No lock was written.\n");
    return 2;
  }
  const out = firstFlag(parsed, "--out") ?? DEFAULT_LOCK_FILE;
  writeMcpLock(out, result.captured);
  for (const [name, lock] of Object.entries(result.captured)) {
    process.stdout.write(`${name}: ${lock.tools.length} tools\n`);
  }
  process.stdout.write(`Wrote ${out}. Commit it, then run \`${CLI_NAME} verify\`.\n`);
  return 0;
}

async function runVerify(parsed: ParsedCli): Promise<number> {
  const options = readCompareOptions(parsed);
  if (typeof options === "number") return options;
  const run = readConfigRun("verify", parsed);
  if (typeof run === "number") return run;
  const lock = loadMcpLock(firstFlag(parsed, "--lock") ?? DEFAULT_LOCK_FILE);
  const report = await verifyServers(run.config, lock, {
    timeoutMs: run.timeoutMs,
    reportDescriptions: !options.ignoreDescriptions,
  });
  process.stdout.write(options.json ? formatVerifyJson(report) : formatVerifyText(report));
  writeFailedServers(report.failed);

  if (Object.keys(report.failed).length > 0) return 2;
  if (options.failOn === "never") return 0;
  const worst = worstSeverity(Object.values(report.servers).flatMap((result) => result.findings));
  return worst === "breaking" || (options.failOn === "review" && worst === "review") ? 1 : 0;
}

function formatVerifyJson(report: VerifyReport): string {
  const servers = Object.fromEntries(
    Object.entries(report.servers).map(([name, result]) => [name, JSON.parse(formatJson(result)) as unknown]),
  );
  return `${JSON.stringify({ schemaVersion: "mcp-catalog-compat.verify.v1", servers, failed: report.failed }, null, 2)}\n`;
}

function formatVerifyText(report: VerifyReport): string {
  const blocks = Object.entries(report.servers).map(([name, result]) =>
    result.findings.length === 0
      ? `== ${name}: ${result.candidateTools} tools, no differences`
      : `== ${name}\n${formatText(result)}`,
  );
  for (const name of Object.keys(report.failed)) blocks.push(`== ${name}: not captured`);
  const broken = Object.values(report.servers).filter((result) => worstSeverity(result.findings) === "breaking").length;
  blocks.push(`${broken} of ${blocks.length} server(s) break calls that worked against the lock.`);
  return `${blocks.join("\n\n")}\n`;
}

const DEMO_CASES = {
  "optional-add": {
    file: "optional-add.json",
    failOn: "breaking" as const,
    expectStatus: 0,
    title: "optional add stays compatible",
  },
  breaking: {
    file: "breaking.json",
    failOn: "breaking" as const,
    expectStatus: 1,
    title: "required add, rename, enum shrink, and lost output guarantee fail",
  },
  "description-only": {
    file: "description-only.json",
    failOn: "breaking" as const,
    expectStatus: 0,
    title: "description rewrite stays review and does not fail default CI",
  },
} as const;

function bundledFile(...parts: string[]): string {
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [join(here, "..", ...parts), join(here, "..", "..", ...parts)];
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  throw new LoadError(`Bundled file ${parts.join("/")} is missing. Reinstall mcp-catalog-compat.`);
}

function bundledExample(name: string): string {
  return bundledFile("examples", name);
}

/** Resolve cwd files first, then bundled examples/ and corpus/ fixtures from any directory. */
export function resolveCatalogPath(path: string): string {
  if (existsSync(path)) return path;
  const normalized = path.replaceAll("\\", "/");
  const example = /(?:^|\/)examples\/([^/]+\.json)$/.exec(normalized);
  if (example) {
    try {
      return bundledExample(example[1] ?? basename(path));
    } catch {
      return path;
    }
  }
  const corpus = /(?:^|\/)corpus\/((?:pairs\/)?[^/]+\.json)$/.exec(normalized);
  if (corpus?.[1]) {
    try {
      return bundledFile("corpus", ...corpus[1].split("/"));
    } catch {
      return path;
    }
  }
  return path;
}

/** Resolve a cwd traces file first, then a bundled examples/<name>.jsonl fixture from any directory. */
export function resolveBundledPath(path: string): string {
  // lstat keeps a dangling cwd symlink in place so the loader can refuse it.
  try {
    lstatSync(path);
    return path;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") return path;
  }
  const normalized = path.replaceAll("\\", "/");
  const example = /(?:^|\/)examples\/([^/:\0]+\.jsonl)$/.exec(normalized);
  if (!example?.[1]) return path;
  try {
    return bundledExample(example[1]);
  } catch {
    return path;
  }
}

async function runDemo(parsed: ParsedCli): Promise<number> {
  const options = readCompareOptions(parsed);
  if (typeof options === "number") return options;
  const names = parsed.positionals;
  if (names.length > 1) {
    process.stderr.write(
      "demo takes at most one fixture name: breaking, optional-add, description-only, or live.\n",
    );
    return 2;
  }
  const selected = names[0] ?? "";
  if (selected === "live") return runLiveDemo();
  if (selected && !(selected in DEMO_CASES)) {
    process.stderr.write("demo fixture must be breaking, optional-add, description-only, or live.\n");
    return 2;
  }

  const baseline = bundledExample("baseline.json");
  if (selected) {
    const fixture = DEMO_CASES[selected as keyof typeof DEMO_CASES];
    return runComparePaths(baseline, bundledExample(fixture.file), options);
  }

  process.stdout.write(
    `${CLI_NAME} demo — optional add passes, required add fails, description rewrite is review.\n\n`,
  );
  let matched = true;
  for (const [name, fixture] of Object.entries(DEMO_CASES)) {
    process.stdout.write(`== ${name}: ${fixture.title}\n`);
    const status = runComparePaths(baseline, bundledExample(fixture.file), {
      ...options,
      failOn: fixture.failOn,
      failOnExplicit: true,
    });
    process.stdout.write(`exit ${status}\n\n`);
    if (status !== fixture.expectStatus) matched = false;
  }
  process.stdout.write(
    matched
      ? "Demo split matched: optional-add 0, breaking 1, description-only 0.\n"
      : "Demo split did not match the documented verdicts.\n",
  );
  return matched ? 0 : 1;
}

async function runLiveDemo(): Promise<number> {
  const dir = mkdtempSync(join(tmpdir(), "mcp-catalog-compat-demo-"));
  const launch = join(dir, "server.mjs");
  const baseline = join(dir, "baseline.json");
  const node = process.execPath;
  try {
    process.stdout.write(
      `${CLI_NAME} demo live — snapshot A, check A, fail B on a required field, pass C, fail C at review.\n\n`,
    );

    copyFileSync(bundledFile("examples", "demo", "server-a.mjs"), launch);
    process.stdout.write("== snapshot A\n");
    const snapshot = await captureCatalog(
      { transport: "stdio", stdio: { command: node, args: [launch] } },
      { timeoutMs: 15_000 },
    );
    writeCatalog(baseline, snapshot);
    process.stderr.write(`Wrote ${snapshot.tools.length} tools to a temporary baseline\n\n`);

    process.stdout.write("== A unchanged\n");
    const same = await runCheckParsed(baseline, undefined, liveStdio(node, [launch]), defaultCompareOptions());
    process.stdout.write(`exit ${same}\n\n`);

    copyFileSync(bundledFile("examples", "demo", "server-b.mjs"), launch);
    process.stdout.write("== B required field and related breaks\n");
    const breaking = await runCheckParsed(baseline, undefined, liveStdio(node, [launch]), defaultCompareOptions());
    process.stdout.write(`exit ${breaking}\n\n`);

    copyFileSync(bundledFile("examples", "demo", "server-c.mjs"), launch);
    process.stdout.write("== C optional add stays compatible\n");
    const optional = await runCheckParsed(baseline, undefined, liveStdio(node, [launch]), defaultCompareOptions());
    process.stdout.write(`exit ${optional}\n\n`);

    process.stdout.write("== C description rewrite fails at review\n");
    const review = await runCheckParsed(baseline, undefined, liveStdio(node, [launch]), {
      ...defaultCompareOptions(),
      failOn: "review",
      failOnExplicit: true,
    });
    process.stdout.write(`exit ${review}\n\n`);

    const matched = same === 0 && breaking === 1 && optional === 0 && review === 1;
    process.stdout.write(
      matched
        ? "Live demo split matched: A 0, B 1, C 0, C review 1.\n"
        : "Live demo split did not match the documented verdicts.\n",
    );
    return matched ? 0 : 1;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function runCompare(parsed: ParsedCli): number {
  const options = readCompareOptions(parsed);
  if (typeof options === "number") return options;

  if (options.against) {
    if (parsed.positionals.length === 1) {
      const candidatePath = resolveCatalogPath(parsed.positionals[0]!);
      const baseline = loadCatalogFromGit(options.against, gitDefaultPath(parsed.positionals[0]!));
      const candidate = loadCatalogFile(candidatePath);
      return emitLoadedCompare(baseline, candidate, options, parsed.positionals[0]);
    }
    if (parsed.positionals.length === 2) {
      const baselinePath = parsed.positionals[0]!;
      const candidatePath = resolveCatalogPath(parsed.positionals[1]!);
      const baseline = loadCatalogFromGit(options.against, gitDefaultPath(baselinePath));
      const candidate = loadCatalogFile(candidatePath);
      return emitLoadedCompare(baseline, candidate, options, baselinePath);
    }
    process.stderr.write(`compare with --against needs a candidate file.\n\n${HELP}`);
    return 2;
  }

  if (parsed.positionals.length !== 2) {
    process.stderr.write(`compare needs a baseline file and a candidate file.\n\n${HELP}`);
    return 2;
  }

  return runComparePaths(parsed.positionals[0]!, parsed.positionals[1]!, options);
}

function runComparePaths(baselinePath: string, candidatePath: string, options: CompareCliOptions): number {
  const baseline = loadCatalogFile(resolveCatalogPath(baselinePath));
  const candidate = loadCatalogFile(resolveCatalogPath(candidatePath));
  return emitLoadedCompare(baseline, candidate, options, baselinePath);
}

async function runSnapshot(parsed: ParsedCli): Promise<number> {
  const live = readLiveOptions(parsed);
  if (typeof live === "number") return live;
  if (live.out && refuseCiWrite("snapshot --out")) return 2;
  const catalog = await captureCatalog(live.target, { timeoutMs: live.timeoutMs });
  const body = serializeCatalog(catalog);
  if (live.out) {
    writeCatalog(live.out, catalog);
    process.stderr.write(`Wrote ${catalog.tools.length} tools to ${live.out}\n`);
  } else {
    process.stdout.write(body);
  }
  return 0;
}

async function runCheck(parsed: ParsedCli): Promise<number> {
  const options = readCompareOptions(parsed);
  if (typeof options === "number") return options;
  const live = readLiveOptions(parsed);
  if (typeof live === "number") return live;

  if (parsed.positionals.length !== 1) {
    process.stderr.write(`check needs a baseline file and a live server.\n\n${HELP}`);
    return 2;
  }

  return runCheckParsed(parsed.positionals[0]!, options.against, live, options);
}

async function runCheckParsed(
  baselineArg: string,
  against: string | undefined,
  live: { target: SnapshotTarget; timeoutMs: number; out?: string },
  options: CompareCliOptions,
): Promise<number> {
  const baselinePath = resolveCatalogPath(baselineArg);
  const baseline = against
    ? loadCatalogFromGit(against, gitDefaultPath(baselineArg))
    : loadCatalogFile(baselinePath);
  const catalog = await captureCatalog(live.target, { timeoutMs: live.timeoutMs });
  return emitLoadedCompare(baseline, catalog, options, baselineArg);
}

async function runUpdate(parsed: ParsedCli): Promise<number> {
  const options = readCompareOptions(parsed);
  if (typeof options === "number") return options;
  const live = readLiveOptions(parsed);
  if (typeof live === "number") return live;
  if (refuseCiWrite("update")) return 2;

  if (parsed.positionals.length !== 1) {
    process.stderr.write(`update needs a baseline file and a live server.\n\n${HELP}`);
    return 2;
  }

  const baselineArg = parsed.positionals[0]!;
  const baselinePath = resolveCatalogPath(baselineArg);
  const baseline = loadCatalogFile(baselinePath);
  const catalog = await captureCatalog(live.target, { timeoutMs: live.timeoutMs });
  emitLoadedCompare(baseline, catalog, { ...options, failOn: "never", failOnExplicit: true }, baselineArg);
  writeCatalog(existsSync(baselineArg) ? baselineArg : baselinePath, catalog);
  process.stderr.write(`Updated ${baselineArg} with ${catalog.tools.length} tools\n`);
  return 0;
}

function runHost(parsed: ParsedCli): number {
  const options = readCompareOptions(parsed);
  if (typeof options === "number") return options;

  if (parsed.positionals.length !== 2) {
    process.stderr.write(`host needs a baseline file and a candidate file.\n\n${HELP}`);
    return 2;
  }

  const hostFlag = firstFlag(parsed, "--host");
  const serverKeyFlag = firstFlag(parsed, "--server-key");
  const baselinePath = resolveCatalogPath(parsed.positionals[0]!);
  const candidatePath = resolveCatalogPath(parsed.positionals[1]!);
  const baselineHost = tryLoadHostFile(baselinePath);
  const candidateHost = tryLoadHostFile(candidatePath);

  const host = (hostFlag ?? baselineHost?.host ?? candidateHost?.host) as HostId | undefined;
  const serverKey = serverKeyFlag ?? baselineHost?.serverKey ?? candidateHost?.serverKey;
  if (!host || !(HOST_IDS as readonly string[]).includes(host)) {
    process.stderr.write(`host needs --host ${HOST_IDS.join(" | ")}.\n`);
    return 2;
  }
  if (!serverKey) {
    process.stderr.write("host needs --server-key <key>.\n");
    return 2;
  }

  const baselineLoaded = baselineHost ? undefined : loadCatalogFile(baselinePath);
  const candidateLoaded = candidateHost ? undefined : loadCatalogFile(candidatePath);
  const hashStatus = checkLockfileHashes(
    [baselineLoaded, candidateLoaded].filter((item): item is LoadedCatalog => item !== undefined),
    options.strictHash,
  );
  if (typeof hashStatus === "number") return hashStatus;

  const baselineTools = baselineHost?.tools ?? baselineLoaded!.tools;
  const candidateTools = candidateHost?.tools ?? candidateLoaded!.tools;
  const assembledBaseline = assembleHostCatalog({ host, serverKey, tools: baselineTools });
  const assembledCandidate = assembleHostCatalog({ host, serverKey, tools: candidateTools });
  const compared = compareTools(assembledBaseline.tools, assembledCandidate.tools, {
    reportDescriptions: !options.ignoreDescriptions,
  });
  const hostDiff = diffHostCatalogFindings(assembledBaseline, assembledCandidate);
  const result: CompareResult = {
    findings: [
      ...hostDiff.baselineOnly,
      ...hostDiff.candidateOnly,
      ...hostDiff.shared,
      ...hashStatus,
      ...compared.findings,
    ],
    baselineTools: assembledBaseline.tools.length,
    candidateTools: assembledCandidate.tools.length,
  };
  return emitResult(result, options, parsed.positionals[0]);
}

async function runBehavior(parsed: ParsedCli): Promise<number> {
  const options = readCompareOptions(parsed);
  if (typeof options === "number") return options;
  const live = readLiveOptions(parsed);
  if (typeof live === "number") return live;

  const allowlist = readAllowlist(parsed);
  if (typeof allowlist === "number") return allowlist;
  if (allowlist.length === 0) {
    process.stderr.write("behavior needs --allow <tool>.\n");
    return 2;
  }

  const result = await runBehaviorCheck({
    target: live.target,
    allowlist,
    dryRun: !parsed.booleans.has("--call"),
    timeoutMs: live.timeoutMs,
  });

  if (options.json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } else {
    const compared: CompareResult = {
      findings: result.findings,
      baselineTools: result.tools.length,
      candidateTools: result.tools.length,
    };
    process.stdout.write(`${formatText(compared)}\n`);
    process.stdout.write(result.dryRun ? "dry-run: no tools were called\n" : "live: allowlisted tools were called\n");
    for (const tool of result.tools) {
      process.stdout.write(
        `  ${tool.name}: args ${tool.argsGenerated ? "proven" : "unproven"}, called ${tool.called ? "yes" : "no"}${
          tool.skipped ? `, skipped ${tool.skipped}` : ""
        }\n`,
      );
    }
  }

  if (options.failOn === "never") return 0;
  const worst = worstSeverity(result.findings);
  if (worst === "breaking") return 1;
  if (options.failOn === "review" && worst === "review") return 1;
  return 0;
}

function runReplay(parsed: ParsedCli): number {
  if (parsed.positionals.length !== 2) {
    process.stderr.write(`replay needs a catalog file and a traces file.\n\n${HELP}`);
    return 2;
  }

  const catalog = loadCatalogFile(resolveCatalogPath(parsed.positionals[0]!));
  const traces = loadTracesFile(resolveBundledPath(parsed.positionals[1]!));
  const result = replayTraces(catalog.tools, traces);

  if (parsed.booleans.has("--json")) process.stdout.write(formatReplayJson(result));
  else process.stdout.write(`${formatReplayText(result)}\n`);

  return result.summary.broken > 0 || result.summary.unvalidated > 0 ? 1 : 0;
}

function runExtractTraces(parsed: ParsedCli): number {
  if (parsed.positionals.length !== 1 || parsed.serverArgs !== undefined) {
    process.stderr.write(`extract-traces needs exactly one log file.\n\n${HELP}`);
    return 2;
  }

  const result = extractTracesFromFile(parsed.positionals[0]!, {
    stripKeys: parsed.flags.get("--strip-key") ?? [],
    dedupe: !parsed.booleans.has("--no-dedupe"),
  });
  const body = formatTracesJsonl(result.traces);
  const out = firstFlag(parsed, "--out");
  if (out === undefined) {
    process.stdout.write(body);
    return 0;
  }

  writeTracesFile(out, body);
  process.stderr.write(
    `Wrote ${result.traces.length} traces to ${out} (${result.duplicatesRemoved} duplicates removed, ${result.skippedLines} of ${result.scannedLines} lines skipped)\n`,
  );
  return 0;
}

function writeTracesFile(path: string, body: string): void {
  let existing = true;
  try {
    const stat = lstatSync(path);
    if (stat.isSymbolicLink()) throw new ExtractError(`Refusing to overwrite symlink ${path}.`);
    if (!stat.isFile()) throw new ExtractError(`${path}: output path is not a regular file.`);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    existing = false;
  }

  const noFollow = typeof constants.O_NOFOLLOW === "number" ? constants.O_NOFOLLOW : 0;
  // O_EXCL on a new file refuses anything, including a symlink, created after lstat.
  const flags = constants.O_WRONLY | noFollow | (existing ? 0 : constants.O_CREAT | constants.O_EXCL);
  const fd = openSync(path, flags, 0o666);
  try {
    if (!fstatSync(fd).isFile()) throw new ExtractError(`${path}: output path is not a regular file.`);
    ftruncateSync(fd, 0);
    writeFileSync(fd, body, "utf8");
  } finally {
    closeSync(fd);
  }
}

function runLedger(parsed: ParsedCli): number {
  const summary = getLedgerSummary();
  if (parsed.booleans.has("--json")) {
    process.stdout.write(
      `${JSON.stringify({ entries: COMPLETENESS_LEDGER, summary }, null, 2)}\n`,
    );
    return 0;
  }

  const nameWidth = Math.max(4, ...COMPLETENESS_LEDGER.map((entry) => entry.name.length));
  const domainWidth = Math.max(6, ...COMPLETENESS_LEDGER.map((entry) => entry.domain.length));
  const statusWidth = Math.max(6, ...COMPLETENESS_LEDGER.map((entry) => entry.status.length));
  const lines = [
    "mcp-catalog-compat completeness ledger",
    `proven ${summary.proven}, witnessed ${summary.witnessed}, review ${summary.review}, annotation ${summary.annotation}, excluded ${summary.excluded}`,
    "",
    `${"domain".padEnd(domainWidth)}  ${"name".padEnd(nameWidth)}  ${"status".padEnd(statusWidth)}  note`,
  ];
  for (const entry of COMPLETENESS_LEDGER) {
    lines.push(
      `${entry.domain.padEnd(domainWidth)}  ${entry.name.padEnd(nameWidth)}  ${entry.status.padEnd(statusWidth)}  ${entry.note}`,
    );
  }
  process.stdout.write(`${lines.join("\n")}\n`);
  return 0;
}

function runExplain(parsed: ParsedCli): number {
  if (parsed.positionals.length !== 1) {
    process.stderr.write("explain needs a rule id or ledger name.\n");
    return 2;
  }
  const id = parsed.positionals[0]!;
  const rule = RULES[id];
  const ledger = getLedgerEntry(id);
  if (!rule && !ledger) {
    process.stderr.write(`Unknown rule: ${id}\n`);
    return 2;
  }

  if (parsed.booleans.has("--json")) {
    process.stdout.write(
      `${JSON.stringify(
        {
          id,
          rule: rule ?? null,
          ledger: ledger ?? null,
        },
        null,
        2,
      )}\n`,
    );
    return 0;
  }

  const lines = [id];
  if (rule) {
    lines.push(`severity: ${rule.severity}`);
    lines.push(`direction: ${rule.direction}`);
    lines.push(rule.meaning);
  }
  if (ledger) {
    lines.push(`ledger: ${ledger.name} (${ledger.domain}, ${ledger.status})`);
    lines.push(ledger.note);
  }
  process.stdout.write(`${lines.join("\n")}\n`);
  return 0;
}

function emitLoadedCompare(
  baseline: LoadedCatalog | CapturedCatalog,
  candidate: LoadedCatalog | CapturedCatalog,
  options: CompareCliOptions,
  baselinePath?: string,
): number {
  const loaded = [baseline, candidate].filter(hasLockfileHash);
  const hashStatus = checkLockfileHashes(loaded, options.strictHash);
  if (typeof hashStatus === "number") return hashStatus;
  const extra = [
    ...compareCaptureContext(baseline as CaptureContextFields, candidate as CaptureContextFields),
    ...hashStatus,
  ];
  return emitCompare(baseline.tools, candidate.tools, options, baselinePath, extra);
}

function emitCompare(
  baseline: ToolDef[],
  candidate: ToolDef[],
  options: CompareCliOptions,
  baselinePath?: string,
  extra: CompareResult["findings"] = [],
): number {
  const result = compareTools(baseline, candidate, { reportDescriptions: !options.ignoreDescriptions });
  result.findings.push(...extra);
  return emitResult(result, options, baselinePath);
}

function emitResult(result: CompareResult, options: CompareCliOptions, baselinePath?: string): number {
  const finalized = options.policy ? applyPolicy(result, options.policy) : result;
  if (options.sarif) process.stdout.write(formatSarif(finalized, baselinePath));
  else if (options.markdown) process.stdout.write(`${formatMarkdown(finalized)}\n`);
  else if (options.json) process.stdout.write(formatJson(finalized));
  else process.stdout.write(`${formatText(finalized)}\n`);

  if (options.failOn === "never") return 0;
  const worst = worstSeverity(finalized.findings);
  if (worst === "breaking") return 1;
  if (options.failOn === "review" && worst === "review") return 1;
  return 0;
}

function defaultCompareOptions(): CompareCliOptions {
  return {
    json: false,
    markdown: false,
    sarif: false,
    ignoreDescriptions: false,
    failOn: "breaking",
    failOnExplicit: false,
    strictHash: false,
    verbose: false,
  };
}

function readCompareOptions(parsed: ParsedCli): CompareCliOptions | number {
  const failOnExplicit = parsed.failOnExplicit;
  let failOn = firstFlag(parsed, "--fail-on") ?? "breaking";
  if (failOn !== "breaking" && failOn !== "review" && failOn !== "never") {
    process.stderr.write(`Invalid --fail-on value: ${failOn}\n`);
    return 2;
  }
  const json = parsed.booleans.has("--json");
  const markdown = parsed.booleans.has("--markdown");
  const sarif = parsed.booleans.has("--sarif");
  if ([json, markdown, sarif].filter(Boolean).length > 1) {
    process.stderr.write("Use only one of --json, --markdown, or --sarif.\n");
    return 2;
  }

  const options: CompareCliOptions = {
    json,
    markdown,
    sarif,
    ignoreDescriptions: parsed.booleans.has("--ignore-descriptions"),
    failOn,
    failOnExplicit,
    strictHash: parsed.booleans.has("--strict-hash"),
    verbose: parsed.booleans.has("--verbose"),
  };

  const against = firstFlag(parsed, "--against");
  if (against !== undefined) options.against = against;

  const policyPath = firstFlag(parsed, "--policy");
  if (policyPath !== undefined) {
    const policy = loadPolicyFile(policyPath);
    options.policyPath = policyPath;
    options.policy = policy;
    if (!failOnExplicit && policy.failOn) {
      failOn = policy.failOn;
      options.failOn = failOn;
    }
    if (policy.reportDescriptions === false) options.ignoreDescriptions = true;
  }

  return options;
}

function readLiveOptions(
  parsed: ParsedCli,
): { target: SnapshotTarget; timeoutMs: number; out?: string } | number {
  const timeoutRaw = firstFlag(parsed, "--timeout");
  const timeoutMs = timeoutRaw === undefined ? 15_000 : Number(timeoutRaw);
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    process.stderr.write(`Invalid --timeout value: ${timeoutRaw}\n`);
    return 2;
  }

  const http = firstFlag(parsed, "--http");
  const command = commandFromServerArgs(parsed.serverArgs);
  if (http && command) {
    process.stderr.write("Use either --http or a stdio command, not both.\n");
    return 2;
  }
  if (!http && !command) {
    process.stderr.write("Provide --http <url> or a stdio command after --.\n\n");
    process.stderr.write(HELP);
    return 2;
  }

  const out = firstFlag(parsed, "--out");
  if (http) {
    const headers = readHeaders(parsed);
    if (typeof headers === "number") return headers;
    const live: { target: SnapshotTarget; timeoutMs: number; out?: string } = {
      target: { transport: "http", http: { url: http, headers } },
      timeoutMs,
    };
    if (out) live.out = out;
    return live;
  }

  if (parsed.flags.has("--header-env")) {
    process.stderr.write("--header-env requires --http <url>.\n");
    return 2;
  }

  const env = readEnv(parsed);
  if (typeof env === "number") return env;
  const live: { target: SnapshotTarget; timeoutMs: number; out?: string } = {
    target: {
      transport: "stdio",
      stdio: { command: command!.command, args: command!.args, env },
    },
    timeoutMs,
  };
  if (out) live.out = out;
  return live;
}

function readHeaders(parsed: ParsedCli): Record<string, string> | number {
  const headers: Record<string, string> = {};
  for (const raw of parsed.flags.get("--header") ?? []) {
    const split = raw.indexOf(":");
    if (split <= 0) {
      process.stderr.write("--header needs a Name:Value pair.\n");
      return 2;
    }
    headers[raw.slice(0, split).trim()] = raw.slice(split + 1).trim();
  }
  for (const raw of parsed.flags.get("--header-env") ?? []) {
    const match = /^([!#$%&'*+.^_`|~0-9A-Za-z-]+)=([A-Za-z_][A-Za-z0-9_]*)$/.exec(raw);
    if (!match) {
      process.stderr.write("--header-env needs a Header-Name=ENV_VAR pair.\n");
      return 2;
    }
    const name = match[1]!;
    const envVar = match[2]!;
    const value = Object.prototype.hasOwnProperty.call(process.env, envVar) ? process.env[envVar]?.trim() : undefined;
    if (!value) {
      process.stderr.write(`--header-env: environment variable ${envVar} is unset or empty.\n`);
      return 2;
    }
    try {
      validateHeaderValue(name, value);
    } catch {
      process.stderr.write(`--header-env: environment variable ${envVar} is not a valid HTTP header value.\n`);
      return 2;
    }
    for (const existing of Object.keys(headers)) {
      if (existing.toLowerCase() === name.toLowerCase()) delete headers[existing];
    }
    Object.defineProperty(headers, name, { value, enumerable: true, writable: true, configurable: true });
  }
  return headers;
}

function readEnv(parsed: ParsedCli): Record<string, string> | number {
  const env: Record<string, string> = {};
  for (const raw of parsed.flags.get("--env") ?? []) {
    const split = raw.indexOf("=");
    if (split === -1) {
      const value = process.env[raw];
      if (value === undefined) {
        process.stderr.write(`Environment variable ${raw} is not set.\n`);
        return 2;
      }
      env[raw] = value;
    } else {
      env[raw.slice(0, split)] = raw.slice(split + 1);
    }
  }
  return env;
}

function readAllowlist(parsed: ParsedCli): string[] | number {
  const names = parsed.flags.get("--allow") ?? [];
  for (const name of names) {
    if (!name || name.startsWith("-")) {
      process.stderr.write("--allow needs a tool name.\n");
      return 2;
    }
  }
  return names;
}

function tryLoadHostFile(path: string): AssembleHostCatalogInput | undefined {
  let raw: string;
  try {
    raw = readFileSync(path, "utf8");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new LoadError(`Cannot read ${path}: ${message}`);
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    throw new LoadError(`${path}: file is not valid JSON.`);
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return undefined;
  const record = parsed as Record<string, unknown>;
  if (!("host" in record) && !("serverKey" in record)) return undefined;
  return loadHostCatalogFromUnknown(parsed, path);
}

function commandFromServerArgs(serverArgs: string[] | undefined): { command: string; args: string[] } | undefined {
  if (!serverArgs || serverArgs.length === 0) return undefined;
  const command = serverArgs[0];
  if (!command) return undefined;
  return { command, args: serverArgs.slice(1) };
}

function liveStdio(command: string, args: string[]): { target: SnapshotTarget; timeoutMs: number } {
  return {
    target: { transport: "stdio", stdio: { command, args } },
    timeoutMs: 15_000,
  };
}

function splitAtDash(args: string[]): { cliArgs: string[]; serverArgs: string[] | undefined } {
  const index = args.indexOf("--");
  if (index === -1) return { cliArgs: args, serverArgs: undefined };
  return { cliArgs: args.slice(0, index), serverArgs: args.slice(index + 1) };
}

function parseCli(command: string, cliArgs: string[], serverArgs: string[] | undefined): ParsedCli | number {
  const allowed = COMMAND_FLAGS[command];
  if (!allowed) {
    process.stderr.write(`Unknown command: ${command}\n`);
    return 2;
  }

  const flags = new Map<string, string[]>();
  const booleans = new Set<string>();
  const positionals: string[] = [];
  let failOnExplicit = false;

  for (let index = 1; index < cliArgs.length; index += 1) {
    const arg = cliArgs[index]!;
    if (!arg.startsWith("-") || arg === "-") {
      positionals.push(arg);
      continue;
    }

    const eq = arg.startsWith("--") ? arg.indexOf("=") : -1;
    const name = eq === -1 ? arg : arg.slice(0, eq);
    const inline = eq === -1 ? undefined : arg.slice(eq + 1);

    if (!BOOLEAN_FLAGS.has(name) && !VALUE_FLAGS.has(name)) {
      process.stderr.write(`Unknown flag: ${name}\n`);
      return 2;
    }
    if (!allowed.has(name)) {
      process.stderr.write(`Unknown flag: ${name}\n`);
      return 2;
    }

    if (BOOLEAN_FLAGS.has(name)) {
      if (inline !== undefined) {
        process.stderr.write(`Flag ${name} does not take a value.\n`);
        return 2;
      }
      booleans.add(name);
      continue;
    }

    let value = inline;
    if (value === undefined) {
      const next = cliArgs[index + 1];
      if (next === undefined || next.startsWith("-")) {
        process.stderr.write(`Missing value for ${name}.\n`);
        return 2;
      }
      value = next;
      index += 1;
    }
    if (value.length === 0) {
      process.stderr.write(`Missing value for ${name}.\n`);
      return 2;
    }

    const existing = flags.get(name) ?? [];
    if (existing.length > 0 && !REPEATABLE_VALUE_FLAGS.has(name)) {
      process.stderr.write(`Flag ${name} can be passed only once.\n`);
      return 2;
    }
    existing.push(value);
    flags.set(name, existing);
    if (name === "--fail-on") failOnExplicit = true;
  }

  if (booleans.has("--json") || booleans.has("--markdown") || booleans.has("--sarif")) {
    const formats = ["--json", "--markdown", "--sarif"].filter((flag) => booleans.has(flag));
    if (formats.length > 1) {
      process.stderr.write("Use only one of --json, --markdown, or --sarif.\n");
      return 2;
    }
  }

  return { command, flags, booleans, positionals, serverArgs, failOnExplicit };
}

function firstFlag(parsed: ParsedCli, name: string): string | undefined {
  return parsed.flags.get(name)?.[0];
}

function loadCatalogFromGit(spec: string, defaultPath: string): LoadedCatalog {
  const file = readFileFromGitRef(spec, { defaultPath, cwd: process.cwd() });
  return loadCatalogFromText(file.content, `${file.commitSha}:${file.path}`);
}

function loadCatalogFromText(content: string, source: string): LoadedCatalog {
  const dir = mkdtempSync(join(tmpdir(), "mcp-compat-git-catalog-"));
  const path = join(dir, "catalog.json");
  try {
    writeFileSync(path, content, "utf8");
    return loadCatalogFile(path);
  } catch (error) {
    if (error instanceof LoadError) {
      throw new LoadError(`${source}: ${error.message.replace(`${path}: `, "")}`);
    }
    throw error;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function gitDefaultPath(catalogPath: string): string {
  const resolved = resolve(catalogPath);
  const rel = relative(process.cwd(), resolved).replaceAll("\\", "/");
  if (rel.length > 0 && !rel.startsWith("../") && rel !== ".." && !rel.startsWith("/")) return rel;
  return catalogPath.replaceAll("\\", "/");
}

function hasLockfileHash(value: LoadedCatalog | CapturedCatalog): value is LoadedCatalog {
  return "hash" in value && typeof (value as LoadedCatalog).hash === "string";
}

function checkLockfileHashes(catalogs: LoadedCatalog[], strictHash: boolean): Finding[] | number {
  const findings: Finding[] = [];
  for (const catalog of catalogs) {
    if (typeof catalog.hash !== "string" || catalog.hash.length === 0) continue;
    const checked = verifyLockfileHash(catalog);
    if (checked.ok) continue;
    if (strictHash) {
      process.stderr.write(
        `Lockfile hash mismatch: stored ${checked.expected ?? "(missing)"}, computed ${checked.actual}.\n`,
      );
      return 2;
    }
    findings.push({
      severity: "review",
      code: "LOCKFILE_HASH_MISMATCH",
      path: "/hash",
      message: `Lockfile hash ${checked.expected ?? "(missing)"} does not match the catalog hash ${checked.actual}.`,
      proof: "proven",
      fix: "Recapture the lockfile, or pass --strict-hash to fail closed on a tampered baseline.",
    });
  }
  return findings;
}

function refuseCiWrite(command: string): boolean {
  for (const name of CI_ENV_VARS) {
    const value = readEnvVar(name);
    if (!isTruthyCiValue(value)) continue;
    process.stderr.write(
      `${command} refuses to write a baseline when ${name}=${value}. Capture locally and commit the file.\n`,
    );
    return true;
  }
  return false;
}

function readEnvVar(name: string): string | undefined {
  if (process.env[name] !== undefined) return process.env[name];
  const match = Object.keys(process.env).find((key) => key.toLowerCase() === name.toLowerCase());
  return match === undefined ? undefined : process.env[match];
}

function isTruthyCiValue(value: string | undefined): boolean {
  if (value === undefined) return false;
  const normalized = value.trim().toLowerCase();
  return normalized !== "" && normalized !== "false" && normalized !== "0";
}

function writeFailure(error: unknown, verbose: boolean): number {
  if (error instanceof CaptureError) {
    process.stderr.write(`${error.message}\n`);
    if (verbose && error.stderrTail) process.stderr.write(`${error.stderrTail}\n`);
    return 2;
  }
  if (
    error instanceof LoadError ||
    error instanceof ClientConfigError ||
    error instanceof McpLockError ||
    error instanceof GitRefError ||
    error instanceof PolicyError ||
    error instanceof HostCatalogError ||
    error instanceof BehaviorError ||
    error instanceof ReplayError ||
    error instanceof ExtractError
  ) {
    process.stderr.write(`${error.message}\n`);
    return 2;
  }
  if (error instanceof Error) {
    process.stderr.write(`${error.message}\n`);
    return 2;
  }
  process.stderr.write(`${String(error)}\n`);
  return 2;
}

export function isCliEntry(
  entry: string | undefined = process.argv[1],
  self: string = fileURLToPath(import.meta.url),
): boolean {
  if (!entry) return false;
  try {
    if (realpathSync(entry) === realpathSync(self)) return true;
  } catch {
    // Fall through to bin-shim names when the path cannot be resolved.
  }
  const normalized = entry.replaceAll("\\", "/");
  const base = normalized.split("/").pop() ?? "";
  return (
    base === "mcp-catalog-compat" ||
    base === "mcp-catalog-compat.cmd" ||
    base === "mcp-compat" ||
    base === "mcp-compat.cmd"
  );
}

interface RuleInfo {
  severity: string;
  direction: string;
  meaning: string;
}

const NARROW = "input: breaking; output: compatible";
const WIDEN = "input: compatible; output: review";

const RULES: Record<string, RuleInfo> = {
  TOOL_REMOVED: { severity: "breaking", direction: "catalog", meaning: "Baseline tool name is missing from the candidate. A rename is a remove plus an add." },
  TOOL_ADDED: { severity: "compatible", direction: "catalog", meaning: "Candidate lists a tool the baseline did not." },
  OUTPUT_SCHEMA_REMOVED: { severity: "breaking", direction: "output", meaning: "Baseline declared outputSchema; the candidate does not." },
  OUTPUT_SCHEMA_ADDED: { severity: "review", direction: "output", meaning: "Candidate now declares outputSchema. Clients that validate structuredContent may start rejecting old result shapes." },
  DESCRIPTION_CHANGED: { severity: "review", direction: "tool", meaning: "Tool description text changed. Omitted with --ignore-descriptions." },
  TITLE_CHANGED: { severity: "review", direction: "tool", meaning: "Tool title changed." },
  ICONS_CHANGED: { severity: "review", direction: "tool", meaning: "Tool icons JSON changed." },
  ANNOTATIONS_CHANGED: { severity: "review", direction: "tool", meaning: "Tool annotations JSON changed." },
  TOOL_META_CHANGED: { severity: "review", direction: "tool", meaning: "Tool _meta JSON changed after canonical comparison." },
  TASK_SUPPORT_REQUIRED: { severity: "breaking", direction: "tool", meaning: "execution.taskSupport moved to required. Yesterday's non-task callers cannot invoke the tool." },
  TASK_SUPPORT_CHANGED: { severity: "review", direction: "tool", meaning: "execution.taskSupport changed without moving to required, including forbidden / absent and optional." },
  SERVER_NOT_LOCKED: { severity: "review", direction: "catalog", meaning: "The client config declares a server the lock has no entry for." },
  SERVER_REMOVED: { severity: "review", direction: "catalog", meaning: "The lock has a server the client config no longer declares." },
  LAUNCH_PROFILE_CHANGED: { severity: "review", direction: "catalog", meaning: "The baseline records a launch profile and the candidate profile differs or is missing." },
  AUTH_CONTEXT_CHANGED: { severity: "review", direction: "catalog", meaning: "The baseline records auth context names and the candidate names differ or are missing. Values are not stored." },
  PROTOCOL_ERA_CHANGED: { severity: "review", direction: "catalog", meaning: "The baseline records a protocol era or version and the candidate era or version differs." },
  CAPABILITIES_CHANGED: { severity: "review", direction: "catalog", meaning: "Both catalogs record capabilities and the JSON differs." },
  INSTRUCTIONS_CHANGED: { severity: "review", direction: "catalog", meaning: "Both catalogs record instructions and the text differs." },
  CACHE_CONTRACT_CHANGED: { severity: "review", direction: "catalog", meaning: "ttlMs or cacheScope is not the same as the baseline." },
  LOCKFILE_HASH_MISMATCH: { severity: "review", direction: "catalog", meaning: "Stored lockfile hash does not match verifyLockfileHash. --strict-hash exits 2 instead." },
  WAIVER_EXPIRED: { severity: "breaking", direction: "catalog", meaning: "A policy waiver expired. CI fails closed until it is renewed or removed." },
  INVALID_SCHEMA: { severity: "review", direction: "input / output", meaning: "A schema is not a boolean or object, so compatibility is not proven." },
  SCHEMA_DEPTH_LIMIT: { severity: "review", direction: "input / output", meaning: "Schema nesting exceeded the depth limit, so compatibility is not proven." },
  SCHEMA_NOW_REJECTS_ALL: { severity: "breaking", direction: "input / output", meaning: "Candidate schema is false and the baseline was not." },
  SCHEMA_NOW_ACCEPTS_VALUES: { severity: "input: compatible; output: breaking", direction: "input / output", meaning: "Baseline was false and the candidate is not." },
  SCHEMA_NARROWED_FROM_TRUE: { severity: NARROW, direction: "input / output", meaning: "Baseline was true and the candidate adds constraints. Output tightening is a stronger guarantee." },
  SCHEMA_WIDENED_TO_TRUE: { severity: WIDEN, direction: "input / output", meaning: "Candidate is true." },
  TYPE_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate now requires a type. Output type addition is a stronger guarantee." },
  TYPE_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate no longer declares type." },
  TYPE_NARROWED: { severity: "input: breaking; output: compatible if the new type is a subtype, breaking if old readers see a different JSON type", direction: "input / output", meaning: "Input: candidate no longer accepts a type the baseline accepted. Output number → integer is a stronger guarantee; string → integer is breaking." },
  TYPE_WIDENED: { severity: WIDEN, direction: "input / output", meaning: "Candidate also accepts or produces a type the baseline did not." },
  ENUM_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate now restricts values to an enum or const finite set." },
  ENUM_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate no longer restricts values to the previous finite set." },
  ENUM_NARROWED: { severity: "input: breaking; output: compatible if values were only dropped, breaking if values were both dropped and added", direction: "input / output", meaning: "Candidate drops a previously listed finite value. Output drop-only is a stronger guarantee. A simultaneous drop and add without const is breaking in both directions." },
  ENUM_WIDENED: { severity: WIDEN, direction: "input / output", meaning: "Candidate enum adds values and drops none." },
  CONST_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate now requires a const value." },
  CONST_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate no longer requires the previous const." },
  CONST_CHANGED: { severity: "breaking", direction: "input / output", meaning: "Finite value set both dropped and added members, and const is involved." },
  FORMAT_ADDED: { severity: "input: breaking for a known format, review for an unknown format; output: review", direction: "input / output", meaning: "Candidate adds format." },
  FORMAT_REMOVED: { severity: "input: compatible; output: review", direction: "input / output", meaning: "Candidate removes format." },
  FORMAT_CHANGED: { severity: "review", direction: "input / output", meaning: "format string changed." },
  MINIMUM_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds a lower bound." },
  MINIMUM_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes the previous lower bound." },
  MINIMUM_RAISED: { severity: NARROW, direction: "input / output", meaning: "Lower bound moved up, or became exclusive at the same number." },
  MINIMUM_LOWERED: { severity: WIDEN, direction: "input / output", meaning: "Lower bound moved down, or became inclusive at the same number." },
  MAXIMUM_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds an upper bound." },
  MAXIMUM_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes the previous upper bound." },
  MAXIMUM_LOWERED: { severity: NARROW, direction: "input / output", meaning: "Upper bound moved down, or became exclusive at the same number." },
  MAXIMUM_RAISED: { severity: WIDEN, direction: "input / output", meaning: "Upper bound moved up, or became inclusive at the same number." },
  MIN_LENGTH_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds minLength." },
  MIN_LENGTH_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes minLength." },
  MIN_LENGTH_NARROWED: { severity: NARROW, direction: "input / output", meaning: "minLength increased." },
  MIN_LENGTH_WIDENED: { severity: WIDEN, direction: "input / output", meaning: "minLength decreased." },
  MAX_LENGTH_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds maxLength." },
  MAX_LENGTH_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes maxLength." },
  MAX_LENGTH_NARROWED: { severity: NARROW, direction: "input / output", meaning: "maxLength decreased." },
  MAX_LENGTH_WIDENED: { severity: WIDEN, direction: "input / output", meaning: "maxLength increased." },
  MIN_ITEMS_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds minItems." },
  MIN_ITEMS_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes minItems." },
  MIN_ITEMS_NARROWED: { severity: NARROW, direction: "input / output", meaning: "minItems increased." },
  MIN_ITEMS_WIDENED: { severity: WIDEN, direction: "input / output", meaning: "minItems decreased." },
  MAX_ITEMS_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds maxItems." },
  MAX_ITEMS_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes maxItems." },
  MAX_ITEMS_NARROWED: { severity: NARROW, direction: "input / output", meaning: "maxItems decreased." },
  MAX_ITEMS_WIDENED: { severity: WIDEN, direction: "input / output", meaning: "maxItems increased." },
  MIN_PROPERTIES_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds minProperties." },
  MIN_PROPERTIES_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes minProperties." },
  MIN_PROPERTIES_NARROWED: { severity: NARROW, direction: "input / output", meaning: "minProperties increased." },
  MIN_PROPERTIES_WIDENED: { severity: WIDEN, direction: "input / output", meaning: "minProperties decreased." },
  MAX_PROPERTIES_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds maxProperties." },
  MAX_PROPERTIES_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes maxProperties." },
  MAX_PROPERTIES_NARROWED: { severity: NARROW, direction: "input / output", meaning: "maxProperties decreased." },
  MAX_PROPERTIES_WIDENED: { severity: WIDEN, direction: "input / output", meaning: "maxProperties increased." },
  MIN_CONTAINS_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds minContains." },
  MIN_CONTAINS_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes minContains." },
  MIN_CONTAINS_NARROWED: { severity: NARROW, direction: "input / output", meaning: "minContains increased." },
  MIN_CONTAINS_WIDENED: { severity: WIDEN, direction: "input / output", meaning: "minContains decreased." },
  MAX_CONTAINS_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds maxContains." },
  MAX_CONTAINS_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes maxContains." },
  MAX_CONTAINS_NARROWED: { severity: NARROW, direction: "input / output", meaning: "maxContains decreased." },
  MAX_CONTAINS_WIDENED: { severity: WIDEN, direction: "input / output", meaning: "maxContains increased." },
  PATTERN_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds a pattern." },
  PATTERN_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes the previous pattern." },
  PATTERN_NARROWED: { severity: NARROW, direction: "input / output", meaning: "An NFA product automaton found a shortest string accepted by the baseline pattern and rejected by the candidate pattern. The breaking input witness is certified by Ajv. On output, the candidate pattern only produces strings the baseline accepted." },
  PATTERN_WIDENED: { severity: "input: compatible; output: breaking", direction: "input / output", meaning: "An NFA product automaton found a shortest string accepted by the candidate pattern and rejected by the baseline pattern. The breaking output witness is certified by Ajv. On input, the candidate pattern accepts every string the baseline accepted." },
  PATTERN_CHANGED: { severity: "review", direction: "input / output", meaning: "pattern string changed. Regex-language containment is not proven." },
  MULTIPLE_OF_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds multipleOf." },
  MULTIPLE_OF_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes multipleOf." },
  MULTIPLE_OF_NARROWED: { severity: NARROW, direction: "input / output", meaning: "multipleOf became stricter." },
  MULTIPLE_OF_WIDENED: { severity: WIDEN, direction: "input / output", meaning: "New multipleOf divides the old one." },
  UNIQUE_ITEMS_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate now requires uniqueItems." },
  UNIQUE_ITEMS_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate no longer requires uniqueItems." },
  CONTAINS_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds a contains constraint." },
  CONTAINS_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes contains." },
  PROPERTY_REMOVED: { severity: "breaking if required or extra properties are closed; otherwise review", direction: "input", meaning: "Input property left the candidate schema. Closed extras include additionalProperties: false and a flat object with unevaluatedProperties: false." },
  PROPERTY_NOW_REJECTED: { severity: "breaking", direction: "input", meaning: "Optional property is now schema false on an open baseline object." },
  REQUIRED_ADDED: { severity: "breaking", direction: "input", meaning: "Property is newly required, either added as required or changed from optional to required." },
  REQUIRED_REMOVED: { severity: "compatible", direction: "input", meaning: "Input property changed from required to optional." },
  OPTIONAL_PROPERTY_ADDED: { severity: "compatible", direction: "input", meaning: "Candidate adds an optional input property, unless that property schema is false." },
  OUTPUT_REQUIRED_REMOVED: { severity: "breaking", direction: "output", meaning: "Required output field is gone." },
  OUTPUT_PROPERTY_REMOVED: { severity: "review", direction: "output", meaning: "Optional output field was removed." },
  OUTPUT_REQUIRED_WEAKENED: { severity: "breaking", direction: "output", meaning: "Output field is no longer required." },
  OUTPUT_REQUIRED_ADDED: { severity: "compatible", direction: "output", meaning: "An existing output field changed from optional to required." },
  OUTPUT_PROPERTY_ADDED: { severity: "compatible", direction: "output", meaning: "Candidate adds an output property." },
  ADDITIONAL_PROPERTIES_CLOSED: { severity: "input: breaking; output: review", direction: "input / output", meaning: "Candidate now rejects undeclared properties." },
  ADDITIONAL_PROPERTIES_OPENED: { severity: "compatible", direction: "input", meaning: "Candidate now accepts undeclared properties." },
  ADDITIONAL_PROPERTIES_NARROWED: { severity: NARROW, direction: "input / output", meaning: "Open extras became a schema." },
  ADDITIONAL_PROPERTIES_WIDENED: { severity: WIDEN, direction: "input / output", meaning: "Extra-property schema was removed." },
  OUTPUT_ADDITIONAL_PROPERTIES_OPENED: { severity: "breaking", direction: "output", meaning: "Output additionalProperties opened, so the server may emit keys the baseline reader schema rejected." },
  UNEVALUATED_PROPERTIES_CLOSED: { severity: "input: breaking; output: review", direction: "input / output", meaning: "Candidate now rejects unevaluated properties." },
  UNEVALUATED_PROPERTIES_OPENED: { severity: "input: compatible; output: breaking", direction: "input / output", meaning: "Candidate no longer closes unevaluated properties." },
  UNEVALUATED_PROPERTIES_NARROWED: { severity: NARROW, direction: "input / output", meaning: "Open unevaluated properties became a schema." },
  UNEVALUATED_ITEMS_CLOSED: { severity: NARROW, direction: "input / output", meaning: "Candidate now rejects unevaluated items." },
  DEPENDENT_REQUIRED_ADDED: { severity: "breaking", direction: "input", meaning: "A property now requires another property when present." },
  DEPENDENT_REQUIRED_REMOVED: { severity: "compatible", direction: "input", meaning: "A property no longer requires another property when present." },
  OUTPUT_DEPENDENT_REQUIRED_ADDED: { severity: "compatible", direction: "output", meaning: "Output now guarantees a dependent required field." },
  OUTPUT_DEPENDENT_REQUIRED_REMOVED: { severity: "breaking", direction: "output", meaning: "Output no longer guarantees a dependent required field." },
  DEPENDENT_SCHEMA_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds dependentSchemas." },
  DEPENDENT_SCHEMA_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes dependentSchemas." },
  PATTERN_PROPERTIES_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds patternProperties." },
  PATTERN_PROPERTIES_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes patternProperties." },
  COMPOSITION_CHANGED: { severity: "review", direction: "input / output", meaning: "anyOf, allOf, oneOf, $ref, $dynamicRef, if, then, else, or not could not be proven." },
  UNKNOWN_KEYWORD_CHANGED: { severity: "review", direction: "input / output", meaning: "A keyword outside the compatibility subset changed." },
  MCP_HEADER_CHANGED: { severity: "review", direction: "input", meaning: "x-mcp-header mapping changed. Compared only on input." },
  NOT_ADDED: { severity: NARROW, direction: "input / output", meaning: "Candidate adds a not constraint that can reject previously accepted values." },
  NOT_REMOVED: { severity: WIDEN, direction: "input / output", meaning: "Candidate removes a not constraint." },
  CONDITIONAL_NARROWED: { severity: "breaking", direction: "input / output", meaning: "if / then / else changed and a certified witness distinguishes the schemas." },
  SCHEMA_CONTRAVENTION: { severity: "breaking", direction: "input", meaning: "A certified witness is accepted by the baseline input schema and rejected by the candidate. Also used when a $defs change certifies." },
  OUTPUT_GUARANTEE_WEAKENED: { severity: "breaking", direction: "output", meaning: "A certified witness is produced under the candidate output schema and rejected by the baseline reader schema." },
  ONE_OF_OVERLAP: { severity: "breaking", direction: "input / output", meaning: "A baseline value that matched exactly one oneOf branch matches zero or several candidate branches." },
  HOST_TOOL_DROPPED: { severity: "breaking", direction: "host", meaning: "Claude Code assembled name is longer than 128 characters, so the tool is omitted." },
  HOST_NAME_BUDGET: { severity: "review", direction: "host", meaning: "Cursor combined server-key plus tool-name length is over 60, or a VS Code rewritten name is over 64. The assembled catalog keeps the tool." },
  HOST_NAME_COLLISION: { severity: "breaking", direction: "host", meaning: "Two tools rewrite to the same host-visible name. Later tools are omitted from the assembled catalog." },
  HOST_SANITIZER_UNPROVEN: { severity: "review", direction: "host", meaning: "A named host schema still has $ref, $defs, or definitions." },
  BEHAVIOR_TOOL_MISSING: { severity: "breaking", direction: "behavior", meaning: "Allowlisted tool name is not in the captured catalog." },
  BEHAVIOR_ARGS_UNPROVEN: { severity: "review", direction: "behavior", meaning: "A minimal argument object could not be generated from inputSchema." },
  BEHAVIOR_CALL_FAILED: { severity: "breaking", direction: "behavior", meaning: "A proven argument object failed tools/call, or the result set isError: true." },
  BEHAVIOR_OUTPUT_MISMATCH: { severity: "breaking", direction: "behavior", meaning: "structuredContent does not satisfy the declared outputSchema." },
  BEHAVIOR_INVALID_ARGS_ACCEPTED: { severity: "breaking", direction: "behavior", meaning: "The tool succeeded when a required argument was omitted." },
  BEHAVIOR_PROCESS_CRASHED: { severity: "breaking", direction: "behavior", meaning: "The server process ended during or after tools/call." },
  BEHAVIOR_CONTENT_MISMATCH: { severity: "review", direction: "behavior", meaning: "A single JSON text content entry disagrees with structuredContent." },
  BEHAVIOR_CONTENT_MISSING: { severity: "breaking", direction: "behavior", meaning: "Successful call returned no content array." },
  BEHAVIOR_STRUCTURED_CONTENT_MISSING: { severity: "breaking", direction: "behavior", meaning: "Tool declares outputSchema and a successful call returned no structuredContent." },
};

if (isCliEntry()) {
  void main(process.argv).then((code) => {
    process.exitCode = code;
  });
}
