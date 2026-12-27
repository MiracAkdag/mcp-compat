#!/usr/bin/env node
/**
 * Capture pinned public MCP tools/list catalogs into corpus/.
 * Lists tools only. Never calls a tool. Never scrapes a registry.
 */
import { spawn } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const corpusDir = join(root, "corpus");
const cliPath = join(root, "dist", "cli.js");
const TIMEOUT_MS = 20_000;

const CANDIDATES = [
  {
    name: "@modelcontextprotocol/server-filesystem",
    version: "2.6.0",
    extraArgs: ["."],
  },
  {
    name: "@modelcontextprotocol/server-memory",
    version: "2.2.4",
    extraArgs: [],
  },
  {
    name: "@modelcontextprotocol/server-everything",
    version: "2.5.1",
    extraArgs: [],
  },
  {
    name: "@upstash/context7-mcp",
    version: "4.9.20",
    extraArgs: [],
  },
  {
    name: "@playwright/mcp",
    version: "0.0.88",
    extraArgs: [],
  },
  {
    name: "chrome-devtools-mcp",
    version: "1.17.0",
    extraArgs: [],
  },
];

function snapshotFileName(name, version) {
  return `${name.replaceAll("/", "-")}@${version}.json`;
}

function launchCommand(candidate) {
  return ["npx", "-y", `${candidate.name}@${candidate.version}`, ...candidate.extraArgs];
}

function findNpxCli() {
  const besideNode = join(dirname(process.execPath), "node_modules", "npm", "bin", "npx-cli.js");
  if (existsSync(besideNode)) return besideNode;
  return undefined;
}

function npxCliArgs(candidate) {
  const spec = `${candidate.name}@${candidate.version}`;
  const npxCli = findNpxCli();
  if (!npxCli) return undefined;
  return [process.execPath, npxCli, "-y", spec, ...candidate.extraArgs];
}

function serverArgs(candidate) {
  // Pass npx to the CLI. On Windows the client launches node plus npx-cli.js
  // and still spawns without shell:true.
  return ["npx", "-y", `${candidate.name}@${candidate.version}`, ...candidate.extraArgs];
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

function runSnapshot(outFile, serverCommand, deadlineMs) {
  return new Promise((resolvePromise) => {
    const remaining = Math.max(1, deadlineMs - Date.now());
    const args = [
      cliPath,
      "snapshot",
      "--timeout",
      String(TIMEOUT_MS),
      "--verbose",
      "--out",
      outFile,
      "--",
      ...serverCommand,
    ];
    const child = spawn(process.execPath, args, {
      cwd: root,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
      shell: false,
    });
    let stderr = "";
    child.stderr.setEncoding("utf8");
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      killTree(child);
      resolvePromise({
        ok: snapshotLooksValid(outFile),
        timedOut: true,
        stderr: stderr.trim() || `Timed out after ${TIMEOUT_MS} ms.`,
      });
    }, remaining);
    child.on("error", (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolvePromise({ ok: false, timedOut: false, stderr: error.message });
    });
    child.on("exit", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const ok = (code === 0 || snapshotLooksValid(outFile)) && snapshotLooksValid(outFile);
      resolvePromise({
        ok,
        timedOut: false,
        stderr: stderr.trim() || (ok ? "" : `snapshot exited ${code ?? "unknown"}`),
      });
    });
  });
}

async function captureCandidate(outFile, candidate) {
  const deadlineMs = Date.now() + TIMEOUT_MS;
  const first = await runSnapshot(outFile, serverArgs(candidate), deadlineMs);
  if (first.ok) return first;
  const einval = /EINVAL|npx\.cmd/i.test(first.stderr);
  const fallback = process.platform === "win32" ? npxCliArgs(candidate) : undefined;
  if (!einval || !fallback || Date.now() >= deadlineMs) return first;
  if (existsSync(outFile)) rmSync(outFile);
  return runSnapshot(outFile, fallback, deadlineMs);
}

function snapshotLooksValid(path) {
  if (!existsSync(path)) return false;
  try {
    const parsed = JSON.parse(readFileSync(path, "utf8"));
    return Array.isArray(parsed.tools);
  } catch {
    return false;
  }
}

function skipReason(result) {
  const text = result.stderr.replace(/\s+/g, " ").trim();
  if (result.timedOut) return `Timed out after ${TIMEOUT_MS} ms.`;
  if (/browser/i.test(text) && /install|executable|chrome|chromium/i.test(text)) {
    return `tools/list required a browser install: ${text.slice(0, 240)}`;
  }
  if (/chrome/i.test(text) && /not found|install|executable/i.test(text)) {
    return `tools/list required Chrome: ${text.slice(0, 240)}`;
  }
  if (/401|403|api key|unauthorized|credential/i.test(text)) {
    return `tools/list required credentials: ${text.slice(0, 240)}`;
  }
  return text.slice(0, 300) || "Package start or tools/list failed.";
}

function writeSyntheticFixture(indexServers, capturedAt) {
  const source = join(root, "examples", "baseline.json");
  const file = "synthetic-baseline.json";
  copyFileSync(source, join(corpusDir, file));
  const example = JSON.parse(readFileSync(source, "utf8"));
  indexServers.push({
    name: "synthetic-example",
    version: "0.0.0",
    file,
    era: "legacy",
    protocolVersion: "example",
    toolCount: Array.isArray(example.tools) ? example.tools.length : 0,
    capturedAt,
    launch: [],
    synthetic: true,
    skipped: "Copied from examples/baseline.json so offline tests have a tools array.",
  });
}

async function ensureCli() {
  if (existsSync(cliPath)) return;
  process.stderr.write("dist/cli.js is missing. Run npm run build first.\n");
  process.exit(2);
}

async function main() {
  await ensureCli();
  mkdirSync(corpusDir, { recursive: true });
  const workDir = mkdtempSync(join(tmpdir(), "mcp-corpus-"));
  const capturedAt = new Date().toISOString();
  const servers = [];
  let captured = 0;

  for (const candidate of CANDIDATES) {
    const file = snapshotFileName(candidate.name, candidate.version);
    const tmpOut = join(workDir, file);
    const launch = launchCommand(candidate);
    process.stderr.write(`Capturing ${candidate.name}@${candidate.version}...\n`);
    const result = await captureCandidate(tmpOut, candidate);
    if (result.ok) {
      const snapshot = JSON.parse(readFileSync(tmpOut, "utf8"));
      writeFileSync(join(corpusDir, file), readFileSync(tmpOut));
      servers.push({
        name: candidate.name,
        version: candidate.version,
        file,
        era: snapshot.era,
        protocolVersion: snapshot.protocolVersion,
        toolCount: snapshot.tools.length,
        capturedAt,
        launch,
      });
      captured += 1;
      process.stderr.write(`  captured ${snapshot.tools.length} tools (${snapshot.era} ${snapshot.protocolVersion})\n`);
    } else {
      const reason = skipReason(result);
      servers.push({
        name: candidate.name,
        version: candidate.version,
        capturedAt,
        launch,
        skipped: reason,
      });
      process.stderr.write(`  skipped: ${reason}\n`);
    }
  }

  if (captured === 0) {
    writeSyntheticFixture(servers, capturedAt);
  }

  const index = {
    capturedAt,
    timeoutMs: TIMEOUT_MS,
    servers,
  };
  writeFileSync(join(corpusDir, "index.json"), `${JSON.stringify(index, null, 2)}\n`, "utf8");
  rmSync(workDir, { recursive: true, force: true });
  process.stderr.write(`Wrote corpus/index.json (${captured} captured, ${servers.length - captured} skipped or synthetic).\n`);
}

await main();
