/**
 * Live drift observatory for the pinned tools/list corpus.
 * Reads corpus/index.json and re-checks each selected pin with `mcp-catalog-compat check`.
 * Never calls a tool. Never rewrites a committed baseline. Never writes under corpus/.
 */
import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const corpusDir = join(root, "corpus");
const indexPath = join(corpusDir, "index.json");
const cliPath = join(root, "dist", "cli.js");
const TIMEOUT_MS = 20_000;
const CHECK_DEADLINE_MS = 90_000;
const ERROR_CAP = 400;

const HELP = `drift-check — re-check pinned corpus catalogs against live public servers

Usage:
  node scripts/drift-check.mjs [--http|--all] [--filter <substring>] [--dry-run]
                              [--out <report.md>] [--json-out <report.json>]

  --http           Check public Streamable HTTP pins only (default)
  --all            Check HTTP pins plus pinned npm/Python stdio servers
  --filter <text>  Limit to servers whose name, file, package, or URL contains text
  --dry-run        List targets and check commands without hitting the network
  --out <file>     Write a Markdown report
  --json-out <file> Write a JSON report

Exit codes:
  0  every selected server was checked and none drifted breaking
  1  at least one server has breaking drift
  2  usage, missing index, or missing dist/cli.js
`;

export function selectTargets(index, options = {}) {
  const mode = options.all === true || options.mode === "all" ? "all" : "http";
  const filter = typeof options.filter === "string" ? options.filter.trim() : "";
  const servers = Array.isArray(index?.servers) ? index.servers : [];
  const targets = [];

  for (const server of servers) {
    if (!server || typeof server !== "object") continue;
    if (server.skipped) continue;
    if (typeof server.file !== "string" || server.file.length === 0) continue;

    const transport = pinTransport(server);
    if (transport !== "http" && transport !== "stdio") continue;
    if (mode === "http" && transport !== "http") continue;
    if (filter && !matchesFilter(server, filter)) continue;

    const target = toTarget(server, transport);
    if (target) targets.push(target);
  }

  return targets;
}

export function classifyResult(result) {
  if (!result || typeof result !== "object") {
    return captureError("check produced no result");
  }
  if (result.captureError === true || result.ok === false) {
    return captureError(stringifyError(result.error ?? result.message ?? "capture failed"));
  }
  if (result.exitCode === 2 || result.status === 2) {
    return captureError(stringifyError(result.error ?? result.stderr ?? "check exited 2"));
  }

  const report = reportFromResult(result);
  if (!report) {
    if (typeof result.exitCode === "number" && result.exitCode !== 0 && result.exitCode !== 1) {
      return captureError(stringifyError(result.error ?? result.stderr ?? `check exited ${result.exitCode}`));
    }
    if (result.summary || Array.isArray(result.findings)) {
      return classifyReport(result);
    }
    return captureError(stringifyError(result.error ?? result.stderr ?? "check produced no JSON report"));
  }
  return classifyReport(report);
}

export function formatDriftMarkdown(report) {
  const servers = Array.isArray(report?.servers)
    ? report.servers
    : Array.isArray(report)
      ? report
      : [];
  const mode = report?.mode === "all" ? "all" : "http";
  const checkedAt = typeof report?.checkedAt === "string" ? report.checkedAt : "";
  const dryRun = report?.dryRun === true;
  const counts = countVerdicts(servers);

  const lines = [
    "# Corpus drift report",
    "",
    "Live `check` against committed `corpus/` baselines. This job never rewrites a snapshot.",
    "",
  ];
  if (checkedAt) lines.push(`Checked at: ${markdownCell(checkedAt)}`);
  lines.push(`Mode: ${mode === "all" ? "HTTP + npm/Python stdio" : "HTTP only"}`);
  if (dryRun) lines.push("Dry run: commands were listed; no server was contacted.");
  lines.push(
    `Summary: ${counts.UNCHANGED} unchanged, ${counts.REVIEW} review, ${counts.BREAKING} breaking, ${counts.CAPTURE_ERROR} capture error`,
  );
  lines.push("");
  lines.push("| Server | Verdict | Breaking | Review |");
  lines.push("| --- | --- | --- | --- |");

  for (const server of servers) {
    lines.push(
      `| ${markdownCell(server.name ?? "")} | ${markdownCell(server.verdict ?? "")} | ${Number(server.breaking ?? 0)} | ${Number(server.review ?? 0)} |`,
    );
  }

  if (servers.length === 0) {
    lines.push("| *(none selected)* |  |  |  |");
  }

  const breaking = servers.filter((server) => server.verdict === "BREAKING");
  if (breaking.length > 0) {
    lines.push("");
    lines.push("## Breaking drift");
    for (const server of breaking) {
      lines.push("");
      lines.push(`### ${markdownCell(server.name ?? "unknown")}`);
      lines.push("");
      const witnesses = certifiedWitnesses(server);
      if (witnesses.length === 0) {
        lines.push("Breaking findings were reported, but none carried a certified witness payload.");
        continue;
      }
      lines.push("Certified witness payloads:");
      for (const witness of witnesses) {
        const label = [witness.code, witness.tool, witness.path].filter(Boolean).join(" ");
        lines.push("");
        lines.push(`**${markdownCell(label || "certified witness")}**`);
        lines.push("");
        lines.push("```json");
        lines.push(escapeMarkdownFence(witnessJson(witness.witness)));
        lines.push("```");
      }
    }
  }

  const errors = servers.filter((server) => server.verdict === "CAPTURE_ERROR");
  if (errors.length > 0) {
    lines.push("");
    lines.push("## Capture errors");
    for (const server of errors) {
      lines.push("");
      lines.push(`### ${markdownCell(server.name ?? "unknown")}`);
      lines.push("");
      lines.push(markdownCell(server.error ?? "capture failed"));
    }
  }

  const review = servers.filter((server) => server.verdict === "REVIEW");
  if (review.length > 0) {
    lines.push("");
    lines.push("## Review drift");
    for (const server of review) {
      lines.push(
        `- ${markdownCell(server.name ?? "unknown")}: ${Number(server.review ?? 0)} review finding(s), 0 breaking`,
      );
    }
  }

  if (dryRun) {
    lines.push("");
    lines.push("## Commands");
    for (const server of servers) {
      const command = Array.isArray(server.command) ? server.command.join(" ") : "";
      lines.push(`- ${markdownCell(server.name ?? "unknown")}: \`${markdownCell(command)}\``);
    }
  }

  return `${lines.join("\n")}\n`;
}

export function parseArgs(argv) {
  const args = {
    http: true,
    all: false,
    dryRun: false,
    filter: "",
    out: undefined,
    jsonOut: undefined,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--http") {
      args.http = true;
      continue;
    }
    if (token === "--all") {
      args.all = true;
      args.http = false;
      continue;
    }
    if (token === "--dry-run") {
      args.dryRun = true;
      continue;
    }
    if (token === "--help" || token === "-h") {
      args.help = true;
      continue;
    }
    if (token === "--filter") {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith("-")) {
        return { error: "--filter needs a substring." };
      }
      args.filter = value;
      i += 1;
      continue;
    }
    if (token === "--out") {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith("-")) {
        return { error: "--out needs a file path." };
      }
      args.out = value;
      i += 1;
      continue;
    }
    if (token === "--json-out") {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith("-")) {
        return { error: "--json-out needs a file path." };
      }
      args.jsonOut = value;
      i += 1;
      continue;
    }
    return { error: `Unknown argument: ${token}` };
  }

  if (args.all && argv.includes("--http")) {
    return { error: "Use either --http or --all, not both." };
  }
  return { args };
}

function pinTransport(server) {
  if (server.transport === "http" || server.transport === "stdio") return server.transport;
  if (server.launch && typeof server.launch === "object" && server.launch.transport === "http") {
    return "http";
  }
  if (Array.isArray(server.launch)) return "stdio";
  if (typeof server.url === "string") return "http";
  return undefined;
}

function matchesFilter(server, filter) {
  const needle = filter.toLowerCase();
  const haystacks = [server.name, server.file, server.package, server.url, server.version];
  if (server.launch && typeof server.launch === "object" && typeof server.launch.url === "string") {
    haystacks.push(server.launch.url);
  }
  if (Array.isArray(server.launch)) {
    haystacks.push(server.launch.join(" "));
  }
  return haystacks.some((value) => typeof value === "string" && value.toLowerCase().includes(needle));
}

function toTarget(server, transport) {
  const baseline = join("corpus", server.file).replaceAll("\\", "/");
  const command = ["node", "dist/cli.js", "check", baseline, "--json", "--timeout", String(TIMEOUT_MS)];

  if (transport === "http") {
    const url =
      typeof server.url === "string"
        ? server.url
        : server.launch && typeof server.launch === "object"
          ? server.launch.url
          : undefined;
    if (typeof url !== "string" || url.length === 0) return undefined;
    command.push("--http", url);
    return {
      name: server.name,
      version: server.version,
      file: server.file,
      baseline,
      transport,
      language: server.language,
      url,
      command,
    };
  }

  if (!Array.isArray(server.launch) || server.launch.length === 0) return undefined;
  const launch = server.launch.map((part) => String(part));
  command.push("--", ...launch);
  return {
    name: server.name,
    version: server.version,
    file: server.file,
    baseline,
    transport,
    language: server.language,
    launch,
    command,
  };
}

function reportFromResult(result) {
  if (result.report && typeof result.report === "object") return result.report;
  if (typeof result.stdout === "string" && result.stdout.trim().startsWith("{")) {
    try {
      return JSON.parse(result.stdout);
    } catch {
      return undefined;
    }
  }
  if (result.summary || Array.isArray(result.findings)) return result;
  return undefined;
}

function classifyReport(report) {
  const findings = Array.isArray(report.findings) ? report.findings : [];
  const breaking = Number(
    report.summary?.breaking ?? findings.filter((finding) => finding?.severity === "breaking").length,
  );
  const review = Number(
    report.summary?.review ?? findings.filter((finding) => finding?.severity === "review").length,
  );
  const witnesses = certifiedWitnesses({ findings });
  const verdict = breaking >= 1 ? "BREAKING" : review >= 1 ? "REVIEW" : "UNCHANGED";
  return {
    verdict,
    breaking: Number.isFinite(breaking) ? breaking : 0,
    review: Number.isFinite(review) ? review : 0,
    witnesses,
    findings,
  };
}

function captureError(message) {
  return {
    verdict: "CAPTURE_ERROR",
    breaking: 0,
    review: 0,
    witnesses: [],
    findings: [],
    error: sanitizeError(message),
  };
}

function certifiedWitnesses(server) {
  if (Array.isArray(server.witnesses) && server.witnesses.length > 0) {
    return server.witnesses.filter(
      (entry) => entry && entry.witness !== undefined && entry.witnessCertified !== false,
    );
  }
  const findings = Array.isArray(server.findings) ? server.findings : [];
  return findings
    .filter(
      (finding) =>
        finding &&
        finding.severity === "breaking" &&
        finding.witness !== undefined &&
        finding.witnessCertified === true,
    )
    .map((finding) => ({
      code: finding.code,
      tool: finding.tool,
      path: finding.path,
      message: finding.message,
      witness: finding.witness,
      witnessCertified: true,
      witnessDirection: finding.witnessDirection,
    }));
}

function countVerdicts(servers) {
  const counts = { UNCHANGED: 0, REVIEW: 0, BREAKING: 0, CAPTURE_ERROR: 0 };
  for (const server of servers) {
    if (server?.verdict && counts[server.verdict] !== undefined) counts[server.verdict] += 1;
  }
  return counts;
}

function markdownCell(value) {
  return String(value ?? "")
    .replaceAll("\\", "\\\\")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("|", "\\|")
    .replaceAll("[", "\\[")
    .replaceAll("]", "\\]")
    .replaceAll("`", "\\`")
    .replaceAll("@", "@\u200b")
    .replaceAll("\r\n", " ")
    .replaceAll("\n", " ")
    .replaceAll("\r", " ");
}

function escapeMarkdownFence(value) {
  return value.replaceAll("```", "'''");
}

function witnessJson(value) {
  try {
    return JSON.stringify(value, null, 2) ?? String(value);
  } catch {
    return String(value);
  }
}

function stringifyError(value) {
  if (value instanceof Error) return value.message;
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function sanitizeError(value) {
  const text = stringifyError(value)
    .replace(/\s+/g, " ")
    .trim()
    .replace(/(authorization|bearer|token|password|secret|api[-_]?key)\s*[:=]\s*\S+/gi, "$1=[redacted]")
    .replace(/Bearer\s+[A-Za-z0-9._\-+=/]+/gi, "Bearer [redacted]");
  if (text.length <= ERROR_CAP) return text || "capture failed";
  return `${text.slice(0, ERROR_CAP - 1)}…`;
}

function isInsideCorpus(filePath) {
  const resolved = resolve(filePath);
  const corpus = resolve(corpusDir);
  const rel = relative(corpus, resolved);
  return rel === "" || (!rel.startsWith("..") && !rel.startsWith(`..${sep}`) && !rel.includes(`..${sep}`));
}

function assertWritableReport(filePath) {
  if (isInsideCorpus(filePath)) {
    throw new Error(`Refusing to write ${filePath}: corpus/ is read-only for drift checks.`);
  }
}

function loadIndex() {
  if (!existsSync(indexPath)) {
    throw new Error("corpus/index.json is missing.");
  }
  return JSON.parse(readFileSync(indexPath, "utf8"));
}

function killTree(child) {
  if (!child.pid) return;
  if (process.platform === "win32") {
    spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], {
      stdio: "ignore",
      windowsHide: true,
      shell: false,
    });
    return;
  }
  try {
    child.kill("SIGKILL");
  } catch {
    // already exited
  }
}

function runCheck(target) {
  return new Promise((resolvePromise) => {
    if (!existsSync(cliPath)) {
      resolvePromise({
        captureError: true,
        error: "dist/cli.js is missing. Run npm run build first.",
      });
      return;
    }

    const args = target.command.slice(1);
    const child = spawn(process.execPath, [cliPath, ...args.slice(1)], {
      cwd: root,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
      shell: false,
      env: process.env,
    });

    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });

    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      killTree(child);
      resolvePromise({
        captureError: true,
        error: `Timed out after ${CHECK_DEADLINE_MS} ms.`,
        stdout,
        stderr,
      });
    }, CHECK_DEADLINE_MS);

    child.on("error", (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolvePromise({ captureError: true, error: error.message, stdout, stderr });
    });

    child.on("exit", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const exitCode = code ?? 2;
      if (exitCode === 2) {
        resolvePromise({
          captureError: true,
          exitCode,
          error: stderr.trim() || stdout.trim() || "check exited 2",
          stdout,
          stderr,
        });
        return;
      }
      resolvePromise({ exitCode, stdout, stderr });
    });
  });
}

function emptyServerRow(target, classified, extra = {}) {
  return {
    name: target.name,
    version: target.version,
    file: target.file,
    transport: target.transport,
    language: target.language,
    url: target.url,
    command: target.command,
    verdict: classified.verdict,
    breaking: classified.breaking,
    review: classified.review,
    witnesses: classified.witnesses,
    error: classified.error,
    ...extra,
  };
}

function buildReport({ mode, filter, dryRun, servers }) {
  const counts = countVerdicts(servers);
  return {
    schemaVersion: "mcp-catalog-compat.drift.v1",
    checkedAt: new Date().toISOString(),
    mode,
    filter: filter || null,
    dryRun,
    summary: {
      checked: servers.length,
      unchanged: counts.UNCHANGED,
      review: counts.REVIEW,
      breaking: counts.BREAKING,
      captureError: counts.CAPTURE_ERROR,
    },
    servers,
  };
}

async function main() {
  const parsed = parseArgs(process.argv.slice(2));
  if (parsed.error) {
    process.stderr.write(`${parsed.error}\n\n${HELP}`);
    process.exitCode = 2;
    return;
  }
  const args = parsed.args;
  if (args.help) {
    process.stdout.write(HELP);
    process.exitCode = 0;
    return;
  }

  let index;
  try {
    index = loadIndex();
  } catch (error) {
    process.stderr.write(`${stringifyError(error)}\n`);
    process.exitCode = 2;
    return;
  }

  const mode = args.all ? "all" : "http";
  const targets = selectTargets(index, { mode, filter: args.filter });
  const servers = [];

  if (args.dryRun) {
    for (const target of targets) {
      servers.push({
        name: target.name,
        version: target.version,
        file: target.file,
        transport: target.transport,
        language: target.language,
        url: target.url,
        command: target.command,
        verdict: "DRY_RUN",
        breaking: 0,
        review: 0,
        witnesses: [],
      });
      process.stdout.write(`${target.name}\n  ${target.command.join(" ")}\n`);
    }
    if (targets.length === 0) {
      process.stdout.write("No matching corpus pins.\n");
    }
  } else {
    if (!existsSync(cliPath)) {
      process.stderr.write("dist/cli.js is missing. Run npm run build first.\n");
      process.exitCode = 2;
      return;
    }
    for (const target of targets) {
      process.stderr.write(`Checking ${target.name}...\n`);
      let classified;
      try {
        const raw = await runCheck(target);
        classified = classifyResult(raw);
      } catch (error) {
        classified = classifyResult({ captureError: true, error });
      }
      servers.push(emptyServerRow(target, classified));
      process.stderr.write(`  ${classified.verdict}\n`);
    }
  }

  const report = buildReport({
    mode,
    filter: args.filter,
    dryRun: args.dryRun,
    servers,
  });
  const markdown = formatDriftMarkdown(report);
  const json = `${JSON.stringify(report, null, 2)}\n`;

  try {
    if (args.out) {
      assertWritableReport(args.out);
      writeFileSync(args.out, markdown, "utf8");
    }
    if (args.jsonOut) {
      assertWritableReport(args.jsonOut);
      writeFileSync(args.jsonOut, json, "utf8");
    }
  } catch (error) {
    process.stderr.write(`${stringifyError(error)}\n`);
    process.exitCode = 2;
    return;
  }

  if (!args.dryRun && !args.out) {
    process.stdout.write(markdown);
  }

  const breaking = report.summary.breaking;
  process.exitCode = breaking > 0 ? 1 : 0;
}

function isMain() {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return import.meta.url === pathToFileURL(resolve(entry)).href;
  } catch {
    return false;
  }
}

if (isMain()) {
  await main();
}
