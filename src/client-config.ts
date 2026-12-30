/** Read the MCP servers a client config declares (Claude, Cursor, VS Code). */
import { existsSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, resolve, sep } from "node:path";
import { homedir } from "node:os";

/** Project files read without --config, in order. */
export const PROJECT_CONFIG_FILES = [".mcp.json", ".cursor/mcp.json", ".vscode/mcp.json"] as const;

const MAX_CONFIG_BYTES = 1_048_576;
const VARIABLE = /\$\{([^}]*)\}/g;

export interface ConfiguredServer {
  name: string;
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  cwd?: string;
  url?: string;
  headers?: Record<string, string>;
  /** Set when the entry uses something that cannot be reproduced; such a server is not captured. */
  unsupported?: string;
}

export interface ClientConfig {
  path: string;
  projectDir: string;
  servers: ConfiguredServer[];
}

export class ClientConfigError extends Error {}

export function findClientConfig(dir: string): string | undefined {
  return PROJECT_CONFIG_FILES.map((file) => join(dir, file)).find((path) => existsSync(path));
}

export function loadClientConfig(path: string): ClientConfig {
  const absolute = resolve(path);
  let parsed: unknown;
  try {
    if (statSync(absolute).size > MAX_CONFIG_BYTES) throw new ClientConfigError(`${path} is larger than 1 MiB.`);
    parsed = JSON.parse(stripJsonComments(readFileSync(absolute, "utf8")));
  } catch (error) {
    if (error instanceof ClientConfigError) throw error;
    throw new ClientConfigError(`Cannot read ${path}: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (!isRecord(parsed)) throw new ClientConfigError(`${path} is not a JSON object.`);
  const block = parsed.mcpServers ?? parsed.servers;
  if (block !== undefined && !isRecord(block)) throw new ClientConfigError(`${path}: the server list is not an object.`);

  const servers: ConfiguredServer[] = [];
  for (const [name, raw] of Object.entries(block ?? {})) {
    if (isRecord(raw) && raw.disabled === true) continue;
    servers.push(readServer(path, name, raw));
  }

  const folder = dirname(absolute);
  const projectDir = [".cursor", ".vscode"].includes(basename(folder)) ? dirname(folder) : folder;
  return { path: absolute, projectDir, servers };
}

function readServer(path: string, name: string, raw: unknown): ConfiguredServer {
  const fail = (why: string): never => {
    throw new ClientConfigError(`${path}: server "${name}" ${why}.`);
  };
  if (!isRecord(raw)) return fail("is not an object");
  const server: ConfiguredServer = { name };
  if (typeof raw.url === "string") server.url = raw.url;
  if (typeof raw.command === "string") server.command = raw.command;
  if (!server.url === !server.command) return fail("needs exactly one of command or url");
  if (typeof raw.cwd === "string") server.cwd = raw.cwd;
  if (raw.args !== undefined) {
    if (!Array.isArray(raw.args) || !raw.args.every((arg) => typeof arg === "string")) return fail("has args that are not strings");
    server.args = [...raw.args];
  }
  for (const key of ["env", "headers"] as const) {
    const map = raw[key];
    if (map === undefined) continue;
    // VS Code also allows numbers, and null for "leave unset".
    if (!isRecord(map) || !Object.values(map).every((value) => value === null || ["string", "number"].includes(typeof value))) {
      return fail(`has ${key} values that are not strings`);
    }
    server[key] = Object.fromEntries(
      Object.entries(map).flatMap(([name, value]) => (value === null ? [] : [[name, String(value)] as const])),
    );
  }
  if (raw.envFile !== undefined) server.unsupported = "uses envFile, which is not supported; list the variables in env";
  return server;
}

/**
 * Expand `${VAR}`, `${VAR:-default}`, `${env:VAR}`, `${workspaceFolder}` and `${userHome}`.
 * `onValue` receives each value taken from the environment so callers can keep it out of output.
 */
export function expandVariables(
  text: string,
  env: Record<string, string | undefined>,
  projectDir: string,
  onValue?: (value: string) => void,
): string {
  return text.replace(VARIABLE, (match, body: string) => {
    if (body === "workspaceFolder") return projectDir;
    if (body === "userHome") return homedir();
    if (body === "workspaceFolderBasename") return basename(projectDir);
    if (body === "pathSeparator" || body === "/") return sep;
    const split = body.indexOf(":-");
    const fallback = split === -1 ? undefined : body.slice(split + 2);
    let name = split === -1 ? body : body.slice(0, split);
    if (name.startsWith("env:")) name = name.slice(4);
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) {
      throw new ClientConfigError(`${match} cannot be resolved outside the editor. Use an environment variable.`);
    }
    const value = env[name];
    if (value !== undefined && value !== "") {
      onValue?.(value);
      return value;
    }
    if (fallback !== undefined) return fallback;
    throw new ClientConfigError(`Environment variable ${name} is not set.`);
  });
}

/** Drop `//` and block comments and trailing commas, which VS Code allows, without touching strings. */
function stripJsonComments(text: string): string {
  const token = /"(?:\\.|[^"\\])*"|\/\/[^\n]*|\/\*[\s\S]*?\*\//g;
  const uncommented = text.replace(token, (part) => (part.startsWith('"') ? part : ""));
  return uncommented.replace(/"(?:\\.|[^"\\])*"|,(?=\s*[}\]])/g, (part) => (part.startsWith('"') ? part : ""));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
