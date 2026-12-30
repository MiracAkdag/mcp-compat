/**
 * Thin GitHub Action runner for mcp-catalog-compat.
 * Invokes `check` only: list tools, compare to a committed baseline, report.
 * Never calls tools. Never runs snapshot or update.
 * Prefers the committed self-contained dist/cli.js (no npm registry contact).
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync, appendFileSync, writeFileSync } from "node:fs";
import { delimiter, dirname, isAbsolute, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const FAIL_ON = new Set(["breaking", "review", "never"]);
const VERSION_RE = /^[A-Za-z0-9._+-]+$/;
const FLOATING_REFS = new Set(["main", "master", "latest", "head"]);
const ENV_NAME_RE = /^[A-Za-z_][A-Za-z0-9_]*$/;
const HEADER_NAME_RE = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const SECRET_ENV_NAMES = new Set([
  "GITHUB_TOKEN",
  "GH_TOKEN",
  "ACTIONS_RUNTIME_TOKEN",
  "ACTIONS_ID_TOKEN_REQUEST_TOKEN",
  "NPM_TOKEN",
  "NODE_AUTH_TOKEN",
]);
const TOKEN_PATH_PARENTS = new Set([
  "token",
  "tokens",
  "secret",
  "secrets",
  "key",
  "keys",
  "password",
  "auth",
  "bearer",
]);

export const STICKY_COMMENT_MARKER = "<!-- mcp-catalog-compat-sticky -->";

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
    .replaceAll(">", "&gt;")
    .replaceAll("[", "\\[")
    .replaceAll("]", "\\]")
    .replaceAll("`", "\\`")
    .replaceAll("@", "@\u200b");
}

export function escapeMarkdownFence(value) {
  return String(value ?? "").replaceAll("```", "'''");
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

export function parseCommandArgs(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === "") return null;
  let parsed;
  try {
    parsed = JSON.parse(String(raw));
  } catch {
    throw new Error("command-args must be a JSON array of non-empty strings.");
  }
  if (!Array.isArray(parsed) || parsed.length === 0) {
    throw new Error("command-args must be a JSON array of non-empty strings.");
  }
  for (const item of parsed) {
    if (typeof item !== "string" || item.length === 0) {
      throw new Error("command-args must be a JSON array of non-empty strings.");
    }
  }
  return parsed;
}

export function parseEnvAllow(raw) {
  const names = [];
  for (const part of String(raw ?? "").split(",")) {
    const name = part.trim();
    if (!name) continue;
    if (!ENV_NAME_RE.test(name)) {
      throw new Error(`Invalid env-allow name: ${name}`);
    }
    names.push(name);
  }
  return names;
}

export function parseHeaderEnv(raw, env = process.env) {
  const headers = [];
  for (const part of String(raw ?? "").split(",")) {
    const spec = part.trim();
    if (!spec) continue;
    const split = spec.indexOf("=");
    if (split <= 0 || split === spec.length - 1) {
      throw new Error("header-env entries must be Header-Name=ENV_VAR.");
    }
    const header = spec.slice(0, split).trim();
    const envName = spec.slice(split + 1).trim();
    if (!HEADER_NAME_RE.test(header) || !ENV_NAME_RE.test(envName)) {
      throw new Error("header-env entries must be Header-Name=ENV_VAR.");
    }
    const value = env[envName];
    if (value === undefined) continue;
    headers.push({ header, envName, value });
  }
  return headers;
}

export function resolveWorkingDirectory(input, { workspace, cwd } = {}) {
  const workspaceRoot = workspace ? resolve(workspace) : "";
  const base = workspaceRoot || resolve(cwd ?? process.cwd());
  const resolved = resolve(base, input && String(input).trim() ? String(input) : ".");
  if (workspaceRoot) {
    const rel = relative(workspaceRoot, resolved);
    if (rel.startsWith("..") || isAbsolute(rel)) {
      throw new Error("working-directory cannot escape GITHUB_WORKSPACE.");
    }
  }
  return resolved;
}

export function allowCliOverride(env = process.env) {
  if (String(env.INPUT_ALLOW_CLI_OVERRIDE ?? "").toLowerCase() === "true") return true;
  return env.GITHUB_ACTIONS !== "true";
}

export function buildCliEnv(source = process.env, { strip = [] } = {}) {
  const blocked = new Set(
    [...SECRET_ENV_NAMES, ...strip].map((name) => String(name).toUpperCase()),
  );
  const env = {};
  for (const [key, value] of Object.entries(source)) {
    if (value === undefined) continue;
    if (blocked.has(key.toUpperCase())) continue;
    env[key] = value;
  }
  return env;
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

export function isPinnedVersion(version) {
  return (
    /^v?\d+\.\d+\.\d+([.+-][A-Za-z0-9._+-]+)?$/.test(version) || /^[0-9a-f]{40}$/i.test(version)
  );
}

export function resolveCliLaunch({
  env = process.env,
  cwd = process.cwd(),
  actionPath = env.GITHUB_ACTION_PATH ?? "",
  platform = process.platform,
  exists = existsSync,
  warn = (message) => process.stderr.write(`${message}\n`),
} = {}) {
  const override = env.MCP_CATALOG_COMPAT_CLI?.trim();
  if (override && allowCliOverride(env)) {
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

  const version = (env.INPUT_VERSION ?? "0.8.0").trim() || "0.8.0";
  if (!VERSION_RE.test(version)) {
    throw new Error(`Invalid version input: ${version}`);
  }
  if (FLOATING_REFS.has(version.toLowerCase())) {
    throw new Error(`Refusing floating version ref: ${version}`);
  }
  if (!isPinnedVersion(version)) {
    warn(`version ${version} is not a release tag or commit SHA; prefer a pinned tag.`);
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

export function buildCheckArgs({
  baseline,
  failOn,
  command,
  url,
  commandArgs,
  baseRef,
  policy,
  envAllow,
  headers,
  strictHash,
} = {}) {
  const args = ["check", baseline, "--json", "--fail-on", failOn];
  if (baseRef) args.push("--against", baseRef);
  if (policy) args.push("--policy", policy);
  if (strictHash === true || strictHash === "true") args.push("--strict-hash");
  for (const name of envAllow ?? []) {
    args.push("--env", name);
  }
  for (const entry of headers ?? []) {
    args.push("--header", `${entry.header}:${entry.value}`);
  }
  if (url) {
    args.push("--http", url);
    return args;
  }
  const stdio = commandArgs ?? splitCommand(command);
  if (stdio.length === 0) {
    throw new Error("Provide command (stdio) or url (http).");
  }
  args.push("--", ...stdio);
  return args;
}

function witnessText(witness) {
  if (typeof witness === "string") return witness;
  try {
    return JSON.stringify(witness, null, 2);
  } catch {
    return String(witness);
  }
}

function waivedCount(result) {
  if (typeof result?.waived === "number") return result.waived;
  if (Array.isArray(result?.waived)) return result.waived.length;
  return undefined;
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
  const waived = waivedCount(result);

  let headline =
    `${result?.baselineTools ?? "?"} baseline tools, ${result?.candidateTools ?? "?"} candidate tools. ` +
    `${breaking} breaking, ${review} review, ${compatible} compatible.`;
  if (waived !== undefined) headline += ` ${waived} waived.`;
  headline += ` Verdict: **${verdict}**.`;
  lines.push(headline);
  lines.push("");

  const expired = Array.isArray(result?.expiredWaivers) ? result.expiredWaivers : [];
  if (expired.length > 0) {
    lines.push("Expired waivers:");
    for (const item of expired) {
      const text = typeof item === "string" ? item : witnessText(item);
      lines.push(`- ${escapeMarkdownCell(text)}`);
    }
    lines.push("");
  }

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

  const witnessed = ordered.filter((finding) => finding.witness !== undefined);
  if (witnessed.length > 0) {
    lines.push("### Witness payloads");
    lines.push("");
    for (const finding of witnessed) {
      const label = [finding.code, finding.tool, finding.path].filter(Boolean).join(" ");
      lines.push(`**${escapeMarkdownCell(label)}**`);
      lines.push("");
      lines.push("```json");
      lines.push(escapeMarkdownFence(witnessText(finding.witness)));
      lines.push("```");
      lines.push("");
    }
  }

  return `${lines.join("\n")}\n`;
}

function sarifLevel(severity) {
  if (severity === "breaking") return "error";
  if (severity === "review") return "warning";
  return "note";
}

export function buildSarifFromJson(report, baselinePath) {
  const findings = Array.isArray(report?.findings) ? report.findings : [];
  const ordered = [...findings].sort((a, b) => rank(a.severity) - rank(b.severity));
  const artifact = String(baselinePath && baselinePath.length > 0 ? baselinePath : "mcp-tools.json").replaceAll(
    "\\",
    "/",
  );
  const rulesById = new Map();
  for (const finding of ordered) {
    if (!finding?.code || rulesById.has(finding.code)) continue;
    rulesById.set(finding.code, {
      id: finding.code,
      shortDescription: { text: finding.code },
      defaultConfiguration: { level: sarifLevel(finding.severity) },
    });
  }
  const rules = [...rulesById.values()].sort((a, b) => a.id.localeCompare(b.id));
  const document = {
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    version: "2.1.0",
    runs: [
      {
        tool: {
          driver: {
            name: "mcp-catalog-compat",
            informationUri: "https://github.com/MiracAkdag/mcp-compat",
            rules,
          },
        },
        results: ordered.map((finding) => {
          const locationName = finding.tool ? `${finding.tool}:${finding.path}` : finding.path;
          const properties = {
            severity: finding.severity,
            path: finding.path,
          };
          if (finding.tool !== undefined) properties.tool = finding.tool;
          if (finding.fix !== undefined) properties.fix = finding.fix;
          if (finding.witness !== undefined) properties.witness = finding.witness;
          const parts = [finding.message ?? "", `JSON path: ${finding.path ?? ""}`];
          if (finding.tool) parts.splice(1, 0, `Tool: ${finding.tool}`);
          if (finding.fix) parts.push(`Fix: ${finding.fix}`);
          return {
            ruleId: finding.code,
            level: sarifLevel(finding.severity),
            message: { text: parts.join(" ") },
            locations: [
              {
                physicalLocation: { artifactLocation: { uri: artifact } },
                logicalLocations: [{ fullyQualifiedName: locationName ?? "", kind: "member" }],
              },
            ],
            properties,
          };
        }),
      },
    ],
  };
  return `${JSON.stringify(document, null, 2)}\n`;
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

function looksLikeTokenSegment(segment) {
  if (!segment || segment.length < 24) return false;
  if (/^[0-9a-f]{24,}$/i.test(segment)) return true;
  return /^[A-Za-z0-9._~+/-]+=*$/.test(segment) && /[A-Za-z]/.test(segment) && /\d/.test(segment);
}

export function redactUrl(url) {
  try {
    const parsed = new URL(url);
    if (parsed.username) parsed.username = "***";
    if (parsed.password) parsed.password = "***";
    if (parsed.search) parsed.search = "?***";
    if (parsed.hash) parsed.hash = "#***";
    const parts = parsed.pathname.split("/");
    parsed.pathname = parts
      .map((segment, index) => {
        const prev = (parts[index - 1] ?? "").toLowerCase();
        if (segment && TOKEN_PATH_PARENTS.has(prev)) return "***";
        if (looksLikeTokenSegment(segment)) return "***";
        return segment;
      })
      .join("/");
    return parsed.toString();
  } catch {
    return "(url)";
  }
}

export function redactSecrets(text, secrets = []) {
  let out = String(text ?? "");
  for (const secret of secrets) {
    if (!secret) continue;
    out = out.split(String(secret)).join("***");
  }
  return out;
}

export function findStickyComment(comments) {
  if (!Array.isArray(comments)) return undefined;
  return comments.find(
    (comment) => typeof comment?.body === "string" && comment.body.includes(STICKY_COMMENT_MARKER),
  );
}

function githubHeaders(token) {
  return {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "mcp-catalog-compat-action",
  };
}

function nextPageUrl(linkHeader) {
  if (!linkHeader) return "";
  for (const part of String(linkHeader).split(",")) {
    const match = part.match(/<([^>]+)>;\s*rel="next"/);
    if (match) return match[1];
  }
  return "";
}

export async function listIssueComments({ token, repo, number, fetchImpl = fetch }) {
  const comments = [];
  let url = `https://api.github.com/repos/${repo}/issues/${number}/comments?per_page=100`;
  while (url) {
    const response = await fetchImpl(url, { method: "GET", headers: githubHeaders(token) });
    if (!response.ok) {
      const error = new Error(`Could not list pull request comments (HTTP ${response.status}).`);
      error.status = response.status;
      throw error;
    }
    const page = await response.json();
    if (Array.isArray(page)) comments.push(...page);
    url = nextPageUrl(response.headers?.get?.("link"));
  }
  return comments;
}

export async function upsertStickyComment({
  token,
  repo,
  number,
  body,
  fetchImpl = fetch,
} = {}) {
  const marked = body.includes(STICKY_COMMENT_MARKER) ? body : `${STICKY_COMMENT_MARKER}\n${body}`;
  const comments = await listIssueComments({ token, repo, number, fetchImpl });
  const existing = findStickyComment(comments);
  const url = existing
    ? `https://api.github.com/repos/${repo}/issues/comments/${existing.id}`
    : `https://api.github.com/repos/${repo}/issues/${number}/comments`;
  const response = await fetchImpl(url, {
    method: existing ? "PATCH" : "POST",
    headers: { ...githubHeaders(token), "Content-Type": "application/json" },
    body: JSON.stringify({ body: marked }),
  });
  return { method: existing ? "PATCH" : "POST", ok: response.ok, status: response.status };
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

function setOutput(name, value) {
  const path = process.env.GITHUB_OUTPUT;
  if (!path) return;
  const safe = String(value ?? "").replace(/\r\n|\n|\r/g, "");
  appendFileSync(path, `${name}=${safe}\n`);
}

function annotate(level, title, message) {
  const safeTitle = escapeWorkflowData(title);
  const safeMessage = escapeWorkflowData(message);
  process.stdout.write(`::${level} title=${safeTitle}::${safeMessage}\n`);
}

function logUntrusted(text, secrets) {
  for (const line of redactSecrets(text, secrets).split(/\r\n|\n|\r/)) {
    if (line.length === 0) continue;
    process.stdout.write(`${wrapUntrustedLine(line)}\n`);
  }
}

function runProcess(command, args, cwd, env) {
  return new Promise((resolvePromise) => {
    const child = spawn(command, args, {
      cwd,
      env,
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

async function commentOnPullRequest({ token, event, body, fetchImpl = fetch }) {
  const repo = process.env.GITHUB_REPOSITORY;
  const number = event?.pull_request?.number;
  if (!repo || typeof number !== "number") return;
  try {
    const result = await upsertStickyComment({ token, repo, number, body, fetchImpl });
    if (!result.ok) {
      process.stdout.write(
        wrapUntrustedLine(`Could not write a pull request comment (HTTP ${result.status}).`) + "\n",
      );
    }
  } catch (error) {
    const status = error && typeof error === "object" && "status" in error ? error.status : "";
    process.stdout.write(
      wrapUntrustedLine(
        `Could not write a pull request comment${status ? ` (HTTP ${status})` : ""}.`,
      ) + "\n",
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

function failCouldNotRun(message, secrets) {
  const safe = redactSecrets(message, secrets);
  annotate("error", "MCP catalog compat", safe);
  writeSummary(formatSummaryTable(null, { couldNotRun: true, errorMessage: safe }));
  return 2;
}

export async function main() {
  const baseline = readInput("baseline", "mcp-tools.json");
  const command = readInput("command");
  const commandArgsRaw = readInput("command-args");
  const url = readInput("url");
  const failOn = readInput("fail-on", "breaking");
  const commentEnabled = readInput("comment", "false").toLowerCase() === "true";
  const token = commentEnabled ? (process.env.GITHUB_TOKEN ?? "") : "";
  const secrets = [process.env.GITHUB_TOKEN, process.env.GH_TOKEN].filter(Boolean);

  if (!FAIL_ON.has(failOn)) {
    return failCouldNotRun(`Invalid fail-on value: ${failOn}`, secrets);
  }

  let commandArgs = null;
  let envAllow = [];
  let headers = [];
  try {
    commandArgs = parseCommandArgs(commandArgsRaw);
    envAllow = parseEnvAllow(readInput("env-allow"));
    headers = parseHeaderEnv(readInput("header-env"), process.env);
    for (const entry of headers) secrets.push(entry.value);
  } catch (error) {
    return failCouldNotRun(error instanceof Error ? error.message : String(error), secrets);
  }

  const hasStdio = Boolean(command) || Boolean(commandArgs);
  if (hasStdio && url) {
    return failCouldNotRun("Use either command or url, not both.", secrets);
  }
  if (!hasStdio && !url) {
    return failCouldNotRun("Provide command (stdio) or url (http).", secrets);
  }

  let cwd;
  let launch;
  let checkArgs;
  try {
    cwd = resolveWorkingDirectory(readInput("working-directory", "."), {
      workspace: process.env.GITHUB_WORKSPACE,
      cwd: process.cwd(),
    });
    launch = resolveCliLaunch({ cwd });
    checkArgs = buildCheckArgs({
      baseline,
      failOn,
      command,
      url,
      commandArgs,
      baseRef: readInput("base-ref"),
      policy: readInput("policy"),
      envAllow,
      headers,
      strictHash: readInput("strict-hash", "false"),
    });
  } catch (error) {
    return failCouldNotRun(error instanceof Error ? error.message : String(error), secrets);
  }

  const target = url ? redactUrl(url) : (commandArgs ?? splitCommand(command))[0] ?? "stdio";
  process.stdout.write(`Checking ${baseline} against ${target} with ${launch.source} CLI.\n`);

  const childEnv = buildCliEnv(process.env, { strip: headers.map((entry) => entry.envName) });
  const ran = await runProcess(launch.command, [...launch.prefixArgs, ...checkArgs], cwd, childEnv);
  if (ran.stderr) logUntrusted(ran.stderr, secrets);

  if (ran.code === 2 || (ran.code !== 0 && ran.code !== 1)) {
    return failCouldNotRun(ran.stderr.trim() || `check exited ${ran.code}`, secrets);
  }

  const result = parseResult(ran.stdout);
  if (!result) {
    writeSummary(
      formatSummaryTable(null, {
        couldNotRun: true,
        errorMessage: "check did not return JSON findings.",
      }),
    );
    logUntrusted(ran.stdout, secrets);
    annotate("error", "MCP catalog compat", "could not run");
    return 2;
  }

  const resultJsonPath = readInput("result-json");
  if (resultJsonPath) {
    writeFileSync(resolve(cwd, resultJsonPath), ran.stdout.endsWith("\n") ? ran.stdout : `${ran.stdout}\n`);
    setOutput("result-json", resultJsonPath);
  } else {
    setOutput("result-json", "");
  }

  const sarifFile = readInput("sarif-file");
  if (sarifFile) {
    writeFileSync(resolve(cwd, sarifFile), buildSarifFromJson(result, baseline));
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
    commentEnabled &&
    canCommentOnPullRequest({
      token,
      eventName: process.env.GITHUB_EVENT_NAME,
      event,
    })
  ) {
    await commentOnPullRequest({
      token,
      event,
      body: `${STICKY_COMMENT_MARKER}\n${summary}`,
    });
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
