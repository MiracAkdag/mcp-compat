#!/usr/bin/env node
/**
 * Compare consecutive releases of popular MCP servers.
 *
 *   node scripts/release-scan.mjs capture [dir]   start each pinned release and save its tools/list
 *   node scripts/release-scan.mjs report [dir]    write docs/release-scan.md from the saved catalogs
 *
 * `capture` runs third-party packages from npm. Run it in a throwaway machine or container.
 * It gives them an empty HOME and placeholder credentials and only lists tools.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { captureCatalog, compareTools } from "../dist/index.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const [mode, dirArg] = process.argv.slice(2);
const dir = resolve(dirArg ?? join(root, ".release-scan"));
const { measured, packages } = JSON.parse(readFileSync(join(root, "scripts/release-scan.packages.json"), "utf8"));
const catalogFile = (name, version) => join(dir, "cat", `${name.replaceAll("/", "__")}@${version}.json`);

if (mode === "capture") await capture();
else if (mode === "report") report();
else {
  console.error("Usage: release-scan.mjs capture|report [dir]");
  process.exit(2);
}

async function capture() {
  for (const sub of ["cat", "home", "work"]) mkdirSync(join(dir, sub), { recursive: true });
  const base = { HOME: join(dir, "home"), npm_config_cache: join(dir, "home", ".npm"), DO_NOT_TRACK: "1" };
  for (const key of ["HTTPS_PROXY", "https_proxy", "NODE_EXTRA_CA_CERTS"]) {
    if (process.env[key]) base[key] = process.env[key];
  }
  const jobs = packages.flatMap((entry) => entry.versions.map((version) => [entry, version]));
  const worker = async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const [entry, version] = job;
      const file = catalogFile(entry.name, version);
      if (existsSync(file)) continue;
      const stdio = {
        command: "npx",
        args: ["-y", `${entry.name}@${version}`, ...(entry.args ?? [])],
        env: { ...base, ...entry.env },
        cwd: join(dir, "work"),
      };
      try {
        const catalog = await captureCatalog({ transport: "stdio", stdio }, { timeoutMs: 120_000 });
        writeFileSync(file, JSON.stringify({ tools: catalog.tools }));
        console.log("ok", entry.name, version, catalog.tools.length);
      } catch (error) {
        console.log("FAIL", entry.name, version, String(error.message).slice(0, 160));
      }
    }
  };
  await Promise.all([1, 2, 3, 4].map(worker));
}

function report() {
  const scanned = [];
  const skipped = [];
  for (const entry of packages) {
    const have = entry.versions.filter((version) => existsSync(catalogFile(entry.name, version)));
    if (have.length < 2) {
      skipped.push(`\`${entry.name}\` (${entry.versions.length === 0 ? "no release in the window" : "did not start"})`);
      continue;
    }
    const tools = (version) => JSON.parse(readFileSync(catalogFile(entry.name, version), "utf8")).tools;
    const hops = have.slice(1).map((to, index) => {
      const from = have[index];
      const breaking = compareTools(tools(from), tools(to)).findings.filter((finding) => finding.severity === "breaking");
      const calls = breaking.filter((f) => f.code === "TOOL_REMOVED" || f.witnessDirection === "input-rejected");
      return { from, to, calls, outputs: breaking.filter((f) => !calls.includes(f)) };
    });
    scanned.push({ ...entry, hops });
  }

  const hopCount = scanned.reduce((sum, entry) => sum + entry.hops.length, 0);
  const callBroke = scanned.filter((entry) => entry.hops.some((hop) => hop.calls.length));
  const callHops = scanned.reduce((sum, entry) => sum + entry.hops.filter((hop) => hop.calls.length).length, 0);
  const outputOnly = scanned.filter((entry) => !callBroke.includes(entry) && entry.hops.some((hop) => hop.outputs.length));

  const lines = [
    "# Which MCP server updates broke calls",
    "",
    `Measured ${measured}. Consecutive stable npm releases of popular MCP servers, at most the last seven of each.`,
    "",
    `- **${scanned.length}** servers compared, **${hopCount}** upgrades.`,
    `- **${callBroke.length}** servers had at least one upgrade that removed a tool or narrowed what a tool accepts (${callHops} upgrades).`,
    `- ${outputOnly.length} more only changed an output schema in a way that violates the old one.`,
    "",
    "## Read this before quoting it",
    "",
    "- This compares **declared schemas** from `tools/list`. No tool was called. A server may accept more than it declares, for example by ignoring an unknown argument.",
    "- Most MCP clients list tools again each session, so a model adapts to many of these. They hurt saved calls, scripts, workflows, allowlists and prompts that name a tool or argument.",
    "- A payload containing `__mcp_compat_extra__` only affects callers that send arguments the tool never declared.",
    "- The server list was picked by hand from well-known packages; it is not a ranking of all MCP servers. Releases that did not start are left out, so an upgrade can span more than one version.",
    "- Servers were started with placeholder credentials. A server that shows different tools to a real account may differ.",
    "- Each payload shown is confirmed by Ajv against the whole tool schema. When one upgrade has several changes, a payload can be rejected because of another of them.",
    "",
    "## Upgrades that break calls",
  ];
  for (const entry of callBroke.sort((a, b) => b.weeklyDownloads - a.weeklyDownloads)) {
    lines.push("", `### \`${entry.name}\` (${entry.weeklyDownloads.toLocaleString("en-US")} weekly downloads)`);
    for (const hop of entry.hops.filter((h) => h.calls.length)) {
      lines.push("", `**${hop.from} → ${hop.to}**`, "");
      const removed = hop.calls.filter((f) => f.code === "TOOL_REMOVED").map((f) => `\`${f.tool}\``);
      if (removed.length) lines.push(`- Tools removed or renamed: ${removed.join(", ")}`);
      const byTool = new Map();
      for (const f of hop.calls.filter((f) => f.code !== "TOOL_REMOVED")) byTool.set(f.tool, [...(byTool.get(f.tool) ?? []), f]);
      for (const [tool, findings] of byTool) {
        const codes = [...new Set(findings.map((f) => f.code))].join(", ");
        const payload = JSON.stringify(findings[0].witness);
        const shown = payload.length > 160 ? `${payload.slice(0, 157)}...` : payload;
        lines.push(`- \`${tool}\`: ${codes}. Rejected now: \`${shown}\``);
      }
    }
  }
  lines.push("", "## Output schema changes", "", "A reader validating results against the schema it saw before would reject some new results. Adding a field to a closed object counts.", "");
  lines.push("| Server | Upgrade | Tools |", "| --- | --- | --- |");
  for (const entry of scanned) {
    for (const hop of entry.hops.filter((h) => h.outputs.length)) {
      const names = [...new Set(hop.outputs.map((f) => `\`${f.tool}\``))];
      const shown = names.length > 6 ? `${names.slice(0, 6).join(", ")} and ${names.length - 6} more` : names.join(", ");
      lines.push(`| \`${entry.name}\` | ${hop.from} → ${hop.to} | ${shown} |`);
    }
  }
  const quiet = scanned.filter((entry) => entry.hops.every((hop) => !hop.calls.length && !hop.outputs.length));
  lines.push("", "## No breaking change found", "", quiet.map((entry) => `\`${entry.name}\``).join(", "), "");
  lines.push("## Not compared", "", skipped.join(", "), "");
  lines.push("## Reproduce", "", "In a throwaway container, because this runs third-party packages:", "", "```bash", "node scripts/release-scan.mjs capture", "```", "", "```bash", "node scripts/release-scan.mjs report", "```", "");
  writeFileSync(join(root, "docs/release-scan.md"), lines.join("\n"));
  console.log(`servers=${scanned.length} upgrades=${hopCount} callBreakingServers=${callBroke.length} callBreakingUpgrades=${callHops} outputOnly=${outputOnly.length} quiet=${quiet.length} skipped=${skipped.length}`);
}
