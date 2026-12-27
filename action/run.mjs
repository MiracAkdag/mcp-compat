/**
 * Thin GitHub Action runner for mcp-catalog-compat.
 * Invokes `check` only: list tools, compare to a committed baseline, report.
 * Never calls tools. Never runs snapshot or update.
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync, appendFileSync } from "node:fs";
import { delimiter, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const FAIL_ON = new Set(["breaking", "review", "never"]);
const VERSION_RE = /^[A-Za-z0-9._+-]+$/;

export function escapeWorkflowData(value) {
  return String(value ?? "")
    .replace(/\r\n|\n|\r/g, " ")
    .replaceAll("%", "%25")
    .replaceAll("::", ": :");
}

/** Prefix so untrusted text cannot start a workflow-command line. */
export function wrapUntrustedLine(value) {
  return ` ${escapeWorkflowData(value)}`;
}

export function escapeMarkdownCell(value) {
  return String(value ?? "")
    .replace(/\r\n|\n|\r/g, " ")
    .replaceAll("|", "\\|")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export function splitCommand(command) {
  const args = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let match;
  while ((match = re.exec(String(command ?? "")))) {
    args.push(match[1] ?? match[2] ?? match[3]);
  }
  return args;
}

export function resolveNpx(platform = process.platform) {
  return platform === "win32" ? "npx.cmd" : "npx";
}

function findNpxCli({
  execPath = process.execPath,
  env = process.env,
  exists = existsSync,
} = {}) {
  const besideNode = join(dirname(execPath), "node_modules", "npm", "bin", "npx-cli.js");
  if (exists(besideNode)) return besideNode;
  const rawPath = env.PATH ?? env.Path ?? "";
  for (const dir of rawPath.split(delimiter)) {
    if (!dir) continue;
    const candidate = join(dir, "node_modules", "npm", "bin", "npx-cli.js");
    if (exists(candidate)) return candidate;
  }
  return undefined;
}

export function resolveNpxLaunch({
  platform = process.platform,
  execPath = process.execPath,
  env = process.env,
  exists = existsSync,
} = {}) {
  if (platform !== "win32") {
    return { command: "npx", prefixArgs: [] };
  }
  const npxCli = findNpxCli({ execPath, env, exists });
  if (npxCli) {
    return { command: execPath, prefixArgs: [npxCli] };
  }
  return { command: "npx.cmd", prefixArgs: [] };
}

export function resolveCliLaunch({
  env = process.env,
  cwd = process.cwd(),
  actionPath = env.GITHUB_ACTION_PATH ?? "",
  platform = process.platform,
  exists = existsSync,
} = {}) {
  const override = env.MCP_CATALOG_COMPAT_CLI?.trim();
  if (override) {
    if (/\.(cjs|mjs|js)$/i.test(override)) {
      return { command: process.execPath, prefixArgs: [override], source: "env" };
    }
    const parts = splitCommand(override);
    if (parts.length === 0) {
      throw new Error("MCP_CATALOG_COMPAT_CLI is empty.");
    }
    return { command: parts[0], prefixArgs: parts.slice(1), source: "env" };
  }

  const localCandidates = [];
  if (actionPath) localCandidates.push(resolve(actionPath, "dist/cli.js"));
  localCandidates.push(resolve(cwd, "dist/cli.js"));
  for (const candidate of localCandidates) {
    if (exists(candidate)) {
      return { command: process.execPath, prefixArgs: [candidate], source: "local" };
    }
  }

  const version = (env.INPUT_VERSION ?? "0.3.2").trim() || "0.3.2";
  if (!VERSION_RE.test(version)) {
    throw new Error(`Invalid version input: ${version}`);
  }
  const ref = /^[0-9]/.test(version) ? `v${version}` : version;
  const npx = resolveNpxLaunch({ platform, env, exists });
  return {
    command: npx.command,
    prefixArgs: [
      ...npx.prefixArgs,
      "--yes",
      `--package=github:MiracAkdag/mcp-compat#${ref}`,
      "mcp-catalog-compat",
    ],
    source: "npx",
  };
}

export function buildCheckArgs({ baseline, failOn, command, url }) {
  const args = ["check", baseline, "--json", "--fail-on", failOn];
  if (url) {
    args.push("--http", url);
    return args;
  }
  const stdio = splitCommand(command);
  if (stdio.length === 0) {
    throw new Error("Provide command (stdio) or url (http).");
  }
  args.push("--", ...stdio);
  return args;
}

export function formatSummaryTable(result, { exitCode, couldNotRun, errorMessage } = {}) {
  const lines = ["## MCP catalog compatibility", ""];

  if (couldNotRun) {
    lines.push("**Could not run.** The checker did not produce a verdict.");
    if (errorMessage) {
      lines.push("");
      lines.push(escapeMarkdownCell(errorMessage));
    }
    lines.push("");
    return `${lines.join("\n")}\n`;
  }

  const findings = Array.isArray(result?.findings) ? result.findings : [];
  const breaking = findings.filter((finding) => finding.severity === "breaking").length;
  const review = findings.filter((finding) => finding.severity === "review").length;
  const compatible = findings.filter((finding) => finding.severity === "compatible").length;
  const verdict = exitCode === 1 ? "fail" : "pass";

  lines.push(
    `${result?.baselineTools ?? "?"} baseline tools, ${result?.candidateTools ?? "?"} candidate tools. ` +
      `${breaking} breaking, ${review} review, ${compatible} compatible. Verdict: **${verdict}**.`,
  );
  lines.push("");

  if (findings.length === 0) {
    lines.push("No differences.");
    lines.push("");
    return `${lines.join("\n")}\n`;
  }

  lines.push("| Severity | Code | Tool | Path | Message | Fix |");
  lines.push("| --- | --- | --- | --- | --- | --- |");
  const ordered = [...findings].sort((a, b) => rank(a.severity) - rank(b.severity));
  for (const finding of ordered) {
    lines.push(
      `| ${escapeMarkdownCell(finding.severity)} | ${escapeMarkdownCell(finding.code)} | ` +
        `${escapeMarkdownCell(finding.tool ?? "")} | ${escapeMarkdownCell(finding.path ?? "")} | ` +
        `${escapeMarkdownCell(finding.message ?? "")} | ${escapeMarkdownCell(finding.fix ?? "")} |`,
    );
  }
  lines.push("");
  return `${lines.join("\n")}\n`;
}

export function canCommentOnPullRequest({ token, eventName, event }) {
  if (!token) return false;
  if (eventName !== "pull_request") return false;
  const pr = event?.pull_request;
  if (!pr || typeof pr.number !== "number") return false;
  const head = pr.head?.repo;
  const base = pr.base?.repo;
  if (!head || !base) return false;
  if (head.fork === true) return false;
  if (head.full_name && base.full_name && head.full_name !== base.full_name) return false;
  return true;
}

export function redactUrl(url) {
  try {
    const parsed = new URL(url);
    if (parsed.username) parsed.username = "***";
    if (parsed.password) parsed.password = "***";
    if (parsed.search) parsed.search = "?***";
    return parsed.toString();
  } catch {
    return "(url)";
  }
}

function rank(severity) {
  if (severity === "breaking") return 0;
  if (severity === "review") return 1;
  return 2;
}

function readInput(name, fallback = "") {
  const key = `INPUT_${name.replaceAll("-", "_").toUpperCase()}`;
  const value = process.env[key];
  return value === undefined || value === "" ? fallback : value;
}

function readEvent() {
  const path = process.env.GITHUB_EVENT_PATH;
  if (!path || !existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

function writeSummary(markdown) {
  const path = process.env.GITHUB_STEP_SUMMARY;
  if (path) appendFileSync(path, markdown);
}

function annotate(level, title, message) {
  const safeTitle = escapeWorkflowData(title);
  const safeMessage = escapeWorkflowData(message);
  process.stdout.write(`::${level} title=${safeTitle}::${safeMessage}\n`);
}

function logUntrusted(text) {
  for (const line of String(text ?? "").split(/\r\n|\n|\r/)) {
    if (line.length === 0) continue;
    process.stdout.write(`${wrapUntrustedLine(line)}\n`);
  }
}

function runProcess(command, args, cwd) {
  return new Promise((resolvePromise) => {
    const child = spawn(command, args, {
      cwd,
      env: process.env,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString("utf8");
    });
    child.on("error", (error) => {
      resolvePromise({ code: 2, stdout, stderr: `${stderr}${error.message}\n` });
    });
    child.on("close", (code) => {
      resolvePromise({ code: code ?? 2, stdout, stderr });
    });
  });
}

async function commentOnPullRequest({ token, event, body }) {
  const repo = process.env.GITHUB_REPOSITORY;
  const number = event?.pull_request?.number;
  if (!repo || typeof number !== "number") return;
  const url = `https://api.github.com/repos/${repo}/issues/${number}/comments`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "mcp-catalog-compat-action",
    },
    body: JSON.stringify({ body }),
  });
  if (!response.ok) {
    process.stdout.write(
      wrapUntrustedLine(`Could not write a pull request comment (HTTP ${response.status}).`) + "\n",
    );
  }
}

function parseResult(stdout) {
  const trimmed = stdout.trim();
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}

export async function main() {
  const baseline = readInput("baseline", "mcp-tools.json");
  const command = readInput("command");
  const url = readInput("url");
  const failOn = readInput("fail-on", "breaking");
  const token = process.env.GITHUB_TOKEN ?? "";

  if (!FAIL_ON.has(failOn)) {
    const message = `Invalid fail-on value: ${failOn}`;
    annotate("error", "MCP catalog compat", message);
    writeSummary(formatSummaryTable(null, { couldNotRun: true, errorMessage: message }));
    return 2;
  }
  if (command && url) {
    const message = "Use either command or url, not both.";
    annotate("error", "MCP catalog compat", message);
    writeSummary(formatSummaryTable(null, { couldNotRun: true, errorMessage: message }));
    return 2;
  }
  if (!command && !url) {
    const message = "Provide command (stdio) or url (http).";
    annotate("error", "MCP catalog compat", message);
    writeSummary(formatSummaryTable(null, { couldNotRun: true, errorMessage: message }));
    return 2;
  }

  let launch;
  let checkArgs;
  try {
    launch = resolveCliLaunch();
    checkArgs = buildCheckArgs({ baseline, failOn, command, url });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    annotate("error", "MCP catalog compat", message);
    writeSummary(formatSummaryTable(null, { couldNotRun: true, errorMessage: message }));
    return 2;
  }

  const target = url ? redactUrl(url) : splitCommand(command)[0] ?? "stdio";
  process.stdout.write(`Checking ${baseline} against ${target} with ${launch.source} CLI.\n`);

  const ran = await runProcess(launch.command, [...launch.prefixArgs, ...checkArgs], process.cwd());
  if (ran.stderr) logUntrusted(ran.stderr);

  if (ran.code === 2 || (ran.code !== 0 && ran.code !== 1)) {
    const message = "could not run";
    annotate("error", "MCP catalog compat", message);
    writeSummary(
      formatSummaryTable(null, {
        couldNotRun: true,
        errorMessage: ran.stderr.trim() || `check exited ${ran.code}`,
      }),
    );
    return 2;
  }

  const result = parseResult(ran.stdout);
  if (!result) {
    const message = "could not run";
    annotate("error", "MCP catalog compat", message);
    writeSummary(
      formatSummaryTable(null, {
        couldNotRun: true,
        errorMessage: "check did not return JSON findings.",
      }),
    );
    logUntrusted(ran.stdout);
    return 2;
  }

  const summary = formatSummaryTable(result, { exitCode: ran.code });
  writeSummary(summary);
  process.stdout.write(
    ran.code === 1
      ? "MCP catalog compatibility failed. See the job summary for findings.\n"
      : "MCP catalog compatibility passed. See the job summary for findings.\n",
  );

  for (const finding of result.findings ?? []) {
    if (finding.severity === "compatible") continue;
    const level = finding.severity === "breaking" ? "error" : "warning";
    const tool = finding.tool ? ` ${finding.tool}` : "";
    annotate(
      level,
      `${finding.severity} ${finding.code}`,
      `${tool} ${finding.path ?? ""} ${finding.message ?? ""}`.trim(),
    );
  }

  const event = readEvent();
  if (
    canCommentOnPullRequest({
      token,
      eventName: process.env.GITHUB_EVENT_NAME,
      event,
    })
  ) {
    await commentOnPullRequest({ token, event, body: summary });
  }

  if (ran.code === 1) {
    annotate("error", "MCP catalog compat", "Findings at or above the fail-on level.");
    return 1;
  }
  return 0;
}

function isDirectRun() {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return import.meta.url === pathToFileURL(resolve(entry)).href;
  } catch {
    return false;
  }
}

if (isDirectRun()) {
  void main().then((code) => {
    process.exitCode = code;
  });
}
