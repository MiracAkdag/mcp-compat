import { existsSync } from "node:fs";
import { delimiter, dirname, isAbsolute, join, resolve } from "node:path";

const WINDOWS_CMD_SHIMS = new Set(["npx", "npm", "pnpm", "yarn", "bunx"]);

// Node 20.12+ refuses to spawn .cmd/.bat files unless shell is true (CVE-2024-27980).
// These shims are launched as the Node process plus the JS entry the .cmd would run.
const WINDOWS_SHIM_SCRIPTS: Record<string, string[]> = {
  npx: ["node_modules/npm/bin/npx-cli.js"],
  npm: ["node_modules/npm/bin/npm-cli.js"],
  pnpm: ["node_modules/pnpm/bin/pnpm.cjs", "node_modules/corepack/dist/pnpm.js"],
  yarn: ["node_modules/yarn/bin/yarn.js", "node_modules/corepack/dist/yarn.js"],
};

// Child stdio processes receive only this allowlist from the parent environment,
// plus variables passed explicitly through --env. NODE_PATH is not copied from
// the parent so a parent module path cannot hijack the child. PATH, PATHEXT,
// SYSTEMROOT, WINDIR, COMSPEC, HOME, USERPROFILE, APPDATA, LOCALAPPDATA, TEMP,
// TMP, LANG, LC_ALL.
const CHILD_ENV_ALLOWLIST = [
  "PATH",
  "PATHEXT",
  "SYSTEMROOT",
  "WINDIR",
  "COMSPEC",
  "HOME",
  "USERPROFILE",
  "APPDATA",
  "LOCALAPPDATA",
  "TEMP",
  "TMP",
  "LANG",
  "LC_ALL",
] as const;

const CHILD_ENV_ALLOWLIST_SET = new Set<string>(CHILD_ENV_ALLOWLIST);

const SECRET_ARGV_FLAGS = new Set([
  "--api-key",
  "--token",
  "--secret",
  "--password",
  "--auth",
  "--bearer",
  "-k",
]);

const SECRET_ARGV_PREFIXES = [
  "--api-key=",
  "--token=",
  "--secret=",
  "--password=",
  "--auth=",
  "--bearer=",
  "-k=",
];

const SECRET_ENV_KEY = /(^|_)(API_KEY|TOKEN|SECRET|PASSWORD|PASS|AUTH|BEARER|CREDENTIAL)(_|$)/i;
const SECRET_QUERY_KEY = /^(token|access_token|api_key|api-key|apikey|key|password|secret|auth|bearer)$/i;
const SECRET_PATH_PREV = new Set([
  "token",
  "tokens",
  "bearer",
  "access_token",
  "api_key",
  "api-key",
  "apikey",
  "key",
]);

export interface SpawnTarget {
  command: string;
  args: string[];
}

export function resolveExecutable(command: string, platform = process.platform): string {
  if (platform !== "win32") return command;

  const base = command.replaceAll("\\", "/").split("/").pop() ?? command;
  if (/\.(exe|cmd|bat|com)$/i.test(base)) return command;
  if (WINDOWS_CMD_SHIMS.has(base.toLowerCase())) return `${command}.cmd`;
  return command;
}

export function resolveSpawn(
  command: string,
  args: string[],
  platform = process.platform,
): SpawnTarget {
  if (platform !== "win32") return { command, args };

  const name = shimName(command);
  if (!name) return { command: resolveExecutable(command, platform), args };

  if (name === "bunx") {
    const bunx = findCommandFile(command) ?? findCommandFile("bunx.exe") ?? findCommandFile("bun.exe");
    if (bunx && /\.exe$/i.test(bunx)) return { command: bunx, args };
  }

  const commandFile = findCommandFile(command) ?? findCommandFile(`${name}.cmd`);
  const script =
    (commandFile ? findShimScript(commandFile, name) : undefined) ??
    findShimScript(join(dirname(process.execPath), `${name}.cmd`), name);
  if (script && /\.(cjs|mjs|js)$/i.test(script)) {
    return { command: process.execPath, args: [script, ...args] };
  }

  return { command: resolveExecutable(command, platform), args };
}

export function buildChildEnv(
  extra: Record<string, string>,
  source: NodeJS.ProcessEnv = process.env,
): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {};
  for (const [key, value] of Object.entries(source)) {
    if (typeof value !== "string") continue;
    if (CHILD_ENV_ALLOWLIST_SET.has(key.toUpperCase())) env[key] = value;
  }
  for (const [key, value] of Object.entries(extra)) {
    env[key] = value;
  }
  return env;
}

/** Any flag whose name says it carries a credential, such as --access-token or --apiKey. */
const SECRET_FLAG_NAME = /^--?[a-z0-9_-]*(token|key|secret|password|passwd|auth|bearer|cookie)[a-z0-9_-]*$/i;
const HEADER_FLAGS = new Set(["--header", "-h"]);

export function redactArgv(args: string[]): string[] {
  const redacted: string[] = [];
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index] ?? "";
    const prefix = SECRET_ARGV_PREFIXES.find((item) => arg.toLowerCase().startsWith(item));
    if (prefix) {
      redacted.push(`${arg.slice(0, prefix.length)}[redacted]`);
      continue;
    }
    const eq = arg.indexOf("=");
    if (eq > 0 && SECRET_FLAG_NAME.test(arg.slice(0, eq))) {
      redacted.push(`${arg.slice(0, eq + 1)}${hidden(arg.slice(eq + 1))}`);
      continue;
    }
    if (HEADER_FLAGS.has(arg.toLowerCase()) && args[index + 1]?.includes(":")) {
      const header = args[index + 1]!;
      const colon = header.indexOf(":");
      redacted.push(arg, `${header.slice(0, colon + 1)} ${hidden(header.slice(colon + 1).trim())}`);
      index += 1;
      continue;
    }
    if (SECRET_ARGV_FLAGS.has(arg.toLowerCase()) || SECRET_FLAG_NAME.test(arg)) {
      redacted.push(arg);
      const next = args[index + 1];
      if (next !== undefined && !next.startsWith("-")) {
        redacted.push(hidden(next));
        index += 1;
      }
      continue;
    }
    const envRedacted = redactEnvStyleArg(arg);
    if (envRedacted !== undefined) {
      redacted.push(envRedacted);
      continue;
    }
    redacted.push(redactArgValue(arg));
  }
  return redacted;
}

/** A value that is only a `${VAR}` reference names a secret without containing it. */
function hidden(value: string): string {
  return /^(Bearer |Basic |Token )?\$\{[^}]*\}$/.test(value) ? value : "[redacted]";
}

function redactEnvStyleArg(arg: string): string | undefined {
  if (arg.includes("://")) return undefined;
  const eq = arg.indexOf("=");
  if (eq <= 0) return undefined;
  const key = arg.slice(0, eq);
  if (!SECRET_ENV_KEY.test(key)) return undefined;
  return `${key}=[redacted]`;
}

function redactUrlPath(pathname: string): string {
  const parts = pathname.split("/");
  return parts
    .map((segment, index) => {
      const prev = (parts[index - 1] ?? "").toLowerCase();
      if (segment && SECRET_PATH_PREV.has(prev)) return "[redacted]";
      return segment;
    })
    .join("/");
}

function redactArgValue(value: string): string {
  if (!value.includes("://") && !value.includes("?")) return value;
  try {
    const parsed = new URL(value);
    for (const key of [...parsed.searchParams.keys()]) {
      if (SECRET_QUERY_KEY.test(key)) {
        parsed.searchParams.set(key, "[redacted]");
      }
    }
    parsed.pathname = redactUrlPath(parsed.pathname);
    let redacted = parsed.toString();
    if (parsed.username || parsed.password) {
      redacted = redacted.replace(/:\/\/[^/@]*@/, "://[redacted]@");
    }
    return redacted;
  } catch {
    return value
      .replace(/:\/\/([^/@\s]+):([^/@\s]+)@/g, "://[redacted]:[redacted]@")
      .replace(
        /([?&](?:access_token|api_key|api-key|apikey|token|key|password|secret|auth|bearer)=)[^&]*/gi,
        "$1[redacted]",
      )
      .replace(
        /\/(tokens?|apikey|api-key|api_key|key|bearer|access_token)\/[^/?#\s]+/gi,
        "/$1/[redacted]",
      );
  }
}

function shimName(command: string): string | undefined {
  const base = command.replaceAll("\\", "/").split("/").pop() ?? command;
  const name = base.replace(/\.(cmd|bat|exe)$/i, "").toLowerCase();
  return WINDOWS_CMD_SHIMS.has(name) ? name : undefined;
}

function pathDirs(source: NodeJS.ProcessEnv = process.env): string[] {
  const raw = source.PATH ?? source.Path ?? "";
  return raw.split(delimiter).filter((dir) => dir.length > 0);
}

function findCommandFile(command: string): string | undefined {
  if (isAbsolute(command) || command.includes("/") || command.includes("\\")) {
    const resolved = resolve(command);
    if (existsSync(resolved)) return resolved;
    if (!/\.(cmd|bat|exe|com)$/i.test(resolved) && existsSync(`${resolved}.cmd`)) {
      return `${resolved}.cmd`;
    }
    if (!/\.(cmd|bat|exe|com)$/i.test(resolved) && existsSync(`${resolved}.exe`)) {
      return `${resolved}.exe`;
    }
    return undefined;
  }

  const names = /\.(cmd|bat|exe|com)$/i.test(command)
    ? [command]
    : [`${command}.cmd`, `${command}.exe`, command, `${command}.bat`];
  for (const dir of pathDirs()) {
    for (const name of names) {
      const candidate = join(dir, name);
      if (existsSync(candidate)) return candidate;
    }
  }
  return undefined;
}

function findShimScript(commandFile: string, name: string): string | undefined {
  const dir = dirname(commandFile);
  for (const relative of WINDOWS_SHIM_SCRIPTS[name] ?? []) {
    const candidate = join(dir, relative);
    if (existsSync(candidate)) return candidate;
  }
  const besideNode = WINDOWS_SHIM_SCRIPTS[name]?.[0];
  if (!besideNode) return undefined;
  const fallback = join(dirname(process.execPath), besideNode);
  return existsSync(fallback) ? fallback : undefined;
}
