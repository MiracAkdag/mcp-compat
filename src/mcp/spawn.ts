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
// plus variables passed explicitly through --env. NODE_PATH is copied when present.
// PATH, PATHEXT, SYSTEMROOT, WINDIR, COMSPEC, HOME, USERPROFILE, APPDATA,
// LOCALAPPDATA, TEMP, TMP, LANG, LC_ALL, NODE_PATH.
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
  "NODE_PATH",
] as const;

const CHILD_ENV_ALLOWLIST_SET = new Set<string>(CHILD_ENV_ALLOWLIST);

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
