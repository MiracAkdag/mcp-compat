/** Lock every server a client config declares, and later check each one against that lock. */
import { lstatSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { compareCodeUnits, stableStringify } from "./canonical.js";
import { expandVariables, type ClientConfig, type ConfiguredServer } from "./client-config.js";
import { compareTools } from "./compat/tools.js";
import { compareCaptureContext, toLockfile, verifyLockfileHash, type Lockfile } from "./lock.js";
import type { LaunchProfile } from "./mcp/client.js";
import { redactUrl } from "./mcp/http.js";
import { redactArgv } from "./mcp/spawn.js";
import { captureCatalog, type SnapshotTarget } from "./snapshot.js";
import type { CompareResult, Finding } from "./types.js";

export const MCP_LOCK_FORMAT = "mcp-catalog-compat.mcplock.v1";
export const DEFAULT_LOCK_FILE = "mcp.lock.json";

const CONCURRENCY = 4;
/** What `npx` and `uvx` need behind a proxy. The single-server commands keep these out of the child. */
const NETWORK_ENV = [
  "HTTP_PROXY",
  "HTTPS_PROXY",
  "NO_PROXY",
  "http_proxy",
  "https_proxy",
  "no_proxy",
  "NODE_EXTRA_CA_CERTS",
  "SSL_CERT_FILE",
];
/** Shorter values ("1", "true") would match ordinary catalog text. */
const MIN_SECRET_LENGTH = 6;
const SECRET_NAME = /(key|token|secret|password|passwd|auth|credential|cookie)/i;

export interface McpLock {
  format: typeof MCP_LOCK_FORMAT;
  servers: Record<string, Lockfile>;
}

export interface CaptureRun {
  captured: Record<string, Lockfile>;
  failed: Record<string, string>;
}

export interface VerifyOptions {
  timeoutMs: number;
  reportDescriptions: boolean;
  env?: Record<string, string | undefined>;
}

export interface VerifyReport {
  servers: Record<string, CompareResult>;
  failed: Record<string, string>;
}

export class McpLockError extends Error {}

export async function captureServers(
  config: ClientConfig,
  servers: ConfiguredServer[],
  options: VerifyOptions,
): Promise<CaptureRun> {
  const run: CaptureRun = { captured: byName(), failed: byName() };
  const queue = [...servers];
  const worker = async (): Promise<void> => {
    for (let server = queue.shift(); server; server = queue.shift()) {
      const secrets = new Set<string>();
      try {
        run.captured[server.name] = await captureServer(config, server, options, secrets);
      } catch (error) {
        run.failed[server.name] = scrub(error instanceof Error ? error.message : String(error), secrets);
      }
    }
  };
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  return run;
}

async function captureServer(
  config: ClientConfig,
  server: ConfiguredServer,
  options: VerifyOptions,
  secrets: Set<string>,
): Promise<Lockfile> {
  if (server.unsupported) throw new McpLockError(`The config entry ${server.unsupported}.`);
  const env = options.env ?? process.env;
  const expand = (text: string): string =>
    expandVariables(text, env, config.projectDir, (value) => {
      if (value.length >= MIN_SECRET_LENGTH) secrets.add(value);
    });
  const expandMap = (map: Record<string, string> | undefined): Record<string, string> =>
    Object.fromEntries(Object.entries(map ?? {}).map(([key, value]) => [key, expand(value)]));

  const remember = (value: string): void => {
    if (value.length >= MIN_SECRET_LENGTH && !value.includes("${")) secrets.add(value);
  };
  // Credentials typed straight into the config are as private as ones taken from the environment.
  for (const [name, value] of Object.entries(server.env ?? {})) {
    if (SECRET_NAME.test(name)) remember(value);
  }
  for (const value of Object.values(server.headers ?? {})) {
    remember(value);
    remember(value.replace(/^(Bearer|Basic|Token) /i, ""));
  }
  const configEnv = Object.keys(server.env ?? {}).sort(compareCodeUnits);
  const network = Object.fromEntries(
    NETWORK_ENV.flatMap((name) => (env[name] === undefined ? [] : [[name, env[name]!] as const])),
  );
  for (const [name, value] of Object.entries(network)) {
    if (/proxy/i.test(name) && value.includes("@")) secrets.add(value);
  }
  let target: SnapshotTarget;
  let launch: LaunchProfile;
  if (server.url !== undefined) {
    target = { transport: "http", http: { url: expand(server.url), headers: expandMap(server.headers) } };
    launch = { transport: "http", url: redactTemplate(server.url, redactUrl) };
  } else {
    const command = server.command!;
    const args = server.args ?? [];
    target = {
      transport: "stdio",
      stdio: {
        command: expand(command),
        args: args.map(expand),
        env: { ...network, ...expandMap(server.env) },
        cwd: resolve(config.projectDir, expand(server.cwd ?? ".")),
      },
    };
    launch = { transport: "stdio", command, args: redactArgv([...args]) };
    if (server.cwd !== undefined) launch.cwd = server.cwd;
  }

  const catalog = await captureCatalog(target, { timeoutMs: options.timeoutMs });
  // The config as written is stored, never the expanded values or the network settings added above.
  const lock = toLockfile({ ...catalog, launch });
  if (server.url === undefined) {
    if (configEnv.length > 0) lock.auth = { envNames: configEnv };
    else delete lock.auth;
  }
  const text = stableStringify(lock);
  if (spellings(secrets).some((secret) => text.includes(JSON.stringify(secret).slice(1, -1)))) {
    throw new McpLockError("The server echoed the value of an environment variable in its catalog, so it was not recorded.");
  }
  return lock;
}

export function writeMcpLock(path: string, servers: Record<string, Lockfile>): void {
  if (lstatSync(path, { throwIfNoEntry: false })?.isSymbolicLink()) {
    throw new McpLockError(`Refusing to overwrite the symlink ${path}.`);
  }
  const sorted = Object.fromEntries(
    Object.keys(servers)
      .sort(compareCodeUnits)
      .map((name) => [name, servers[name]!]),
  );
  writeFileSync(path, stableStringify({ format: MCP_LOCK_FORMAT, servers: sorted }), "utf8");
}

export function loadMcpLock(path: string): McpLock {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    const missing = (error as NodeJS.ErrnoException).code === "ENOENT";
    throw new McpLockError(
      missing
        ? `${path} does not exist. Run \`mcp-catalog-compat lock\` first and commit the file.`
        : `Cannot read ${path}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  const lock = parsed as Partial<McpLock> | null;
  if (lock?.format !== MCP_LOCK_FORMAT || !lock.servers || typeof lock.servers !== "object") {
    throw new McpLockError(`${path} is not a ${MCP_LOCK_FORMAT} file.`);
  }
  for (const [name, entry] of Object.entries(lock.servers)) {
    if (!Array.isArray(entry?.tools)) throw new McpLockError(`${path}: server "${name}" has no tools list.`);
  }
  return lock as McpLock;
}

export async function verifyServers(config: ClientConfig, lock: McpLock, options: VerifyOptions): Promise<VerifyReport> {
  const locked = config.servers.filter((server) => Object.hasOwn(lock.servers, server.name));
  const run = await captureServers(config, locked, options);
  const report: VerifyReport = { servers: byName(), failed: run.failed };

  for (const server of config.servers) {
    if (!Object.hasOwn(lock.servers, server.name)) {
      report.servers[server.name] = notice(
        "SERVER_NOT_LOCKED",
        server.name,
        `Server "${server.name}" is in the config and has no entry in the lock. Run \`lock\` to record it.`,
      );
      continue;
    }
    const current = run.captured[server.name];
    if (!current) continue;
    const previous = lock.servers[server.name]!;
    const result = compareTools(previous.tools, current.tools, { reportDescriptions: options.reportDescriptions });
    result.findings.push(...compareCaptureContext(previous, current));
    if (!verifyLockfileHash(previous).ok) {
      result.findings.push({
        severity: "review",
        code: "LOCKFILE_HASH_MISMATCH",
        path: `/servers/${server.name}/hash`,
        message: `The lock entry for "${server.name}" was edited after it was written.`,
      });
    }
    report.servers[server.name] = result;
  }

  for (const name of Object.keys(lock.servers)) {
    if (config.servers.some((server) => server.name === name)) continue;
    report.servers[name] = notice(
      "SERVER_REMOVED",
      name,
      `Server "${name}" is in the lock and no longer in the config, so its tools are gone.`,
    );
  }
  return report;
}

/** A server may be called `constructor` or `__proto__`. */
function byName<T>(): Record<string, T> {
  return Object.create(null) as Record<string, T>;
}

function notice(code: string, name: string, message: string): CompareResult {
  const finding: Finding = { severity: "review", code, path: `/servers/${name}`, message };
  return { findings: [finding], baselineTools: 0, candidateTools: 0 };
}

/** Apply a redactor to the literal parts of a config value while keeping its `${...}` placeholders. */
function redactTemplate(template: string, redact: (text: string) => string): string {
  const placeholders: string[] = [];
  const masked = template.replace(/\$\{[^}]*\}/g, (match) => `mcpvar${placeholders.push(match) - 1}x`);
  if (placeholders.length === 0) return redact(template);
  // `${BASE_URL}/mcp` is not a URL until expanded: keep the path as written, without any query.
  if (!URL.canParse(masked)) return template.split("?")[0]!;
  return redact(masked).replace(/mcpvar(\d+)x/g, (_, index: string) => placeholders[Number(index)]!);
}

function scrub(text: string, secrets: Set<string>): string {
  return spellings(secrets).reduce((out, secret) => out.replaceAll(secret, "[redacted]"), text);
}

/** Each secret as written and as it appears inside a URL, longest first. */
function spellings(secrets: Set<string>): string[] {
  const all = [...secrets].flatMap((secret) => [
    secret,
    encodeURIComponent(secret),
    encodeURI(secret),
    new URLSearchParams({ v: secret }).toString().slice(2),
  ]);
  return [...new Set(all)].sort((a, b) => b.length - a.length);
}
