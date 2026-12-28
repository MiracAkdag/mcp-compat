import { lstatSync, readFileSync, statSync } from "node:fs";
import { verifyLockfileHash } from "./lock.js";
import type { ToolDef } from "./types.js";

export const DEFAULT_CATALOG_MAX_BYTES = 20 * 1024 * 1024;

export interface CatalogCacheFields {
  ttlMs?: number;
  cacheScope?: string;
}

export class LoadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LoadError";
  }
}

export interface LaunchProfileFields {
  transport: "stdio" | "http";
  command?: string;
  args?: string[];
  cwd?: string;
  url?: string;
}

export interface AuthContextFields {
  envNames?: string[];
  headerNames?: string[];
}

export interface LoadedCatalog {
  tools: ToolDef[];
  format?: string;
  protocolVersion?: string;
  era?: "modern" | "legacy";
  serverInfo?: { name: string; version?: string };
  capabilities?: Record<string, unknown>;
  instructions?: string;
  pagination?: { pages: number; complete: boolean };
  cache?: CatalogCacheFields;
  launch?: LaunchProfileFields;
  auth?: AuthContextFields;
  hash?: string;
  hashValid?: boolean;
}

export interface LoadCatalogOptions {
  rejectSymlinks?: boolean;
  maxBytes?: number;
}

export function loadToolsFromUnknown(value: unknown, source: string): ToolDef[] {
  const tools = extractTools(value);
  if (!tools) {
    throw new LoadError(
      `${source}: expected a lockfile, a tools/list result, { "tools": [...] }, or a bare tool array.`,
    );
  }

  const seen = new Set<string>();
  for (const [index, tool] of tools.entries()) {
    if (!tool || typeof tool !== "object" || Array.isArray(tool)) {
      throw new LoadError(`${source}: tools[${index}] is not an object.`);
    }
    const name = (tool as ToolDef).name;
    if (typeof name !== "string" || name.length === 0) {
      throw new LoadError(`${source}: tools[${index}] is missing a name.`);
    }
    if (seen.has(name)) {
      throw new LoadError(`${source}: duplicate tool name "${name}".`);
    }
    seen.add(name);
  }

  return tools as ToolDef[];
}

export function loadToolsFile(path: string): ToolDef[] {
  return loadCatalogFile(path).tools;
}

export function loadCatalogFile(path: string, options: LoadCatalogOptions = {}): LoadedCatalog {
  const maxBytes = options.maxBytes ?? DEFAULT_CATALOG_MAX_BYTES;
  let linkStat;
  try {
    linkStat = lstatSync(path);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new LoadError(`Cannot read ${path}: ${message}`);
  }

  if (options.rejectSymlinks && linkStat.isSymbolicLink()) {
    throw new LoadError(`${path}: refusing to load a symlink.`);
  }

  const sizeStat = linkStat.isSymbolicLink() ? statSync(path) : linkStat;
  if (sizeStat.size > maxBytes) {
    throw new LoadError(`${path}: file exceeds the ${maxBytes}-byte catalog size limit.`);
  }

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

  const tools = loadToolsFromUnknown(parsed, path);
  return catalogFromUnknown(parsed, tools);
}

export function verifyLoadedHash(loaded: LoadedCatalog): { ok: boolean; expected?: string; actual: string } {
  return verifyLockfileHash(loaded);
}

function catalogFromUnknown(value: unknown, tools: ToolDef[]): LoadedCatalog {
  const loaded: LoadedCatalog = { tools };
  if (!value || typeof value !== "object" || Array.isArray(value)) return loaded;

  const record = value as Record<string, unknown>;
  if (typeof record.format === "string") loaded.format = record.format;
  if (typeof record.protocolVersion === "string") loaded.protocolVersion = record.protocolVersion;
  if (record.era === "modern" || record.era === "legacy") loaded.era = record.era;
  if (typeof record.hash === "string") loaded.hash = record.hash;

  const serverInfo = readServerInfo(record.serverInfo);
  if (serverInfo) loaded.serverInfo = serverInfo;

  const capabilities = readCapabilities(record.capabilities);
  if (capabilities) loaded.capabilities = capabilities;

  if (typeof record.instructions === "string") loaded.instructions = record.instructions;

  const pagination = readPagination(record.pagination);
  if (pagination) loaded.pagination = pagination;

  const cache = readCache(record.cache);
  if (cache) loaded.cache = cache;

  const launch = readLaunch(record.launch);
  if (launch) loaded.launch = launch;

  const auth = readAuth(record.auth);
  if (auth) loaded.auth = auth;

  if (loaded.hash !== undefined) {
    loaded.hashValid = verifyLockfileHash(loaded).ok;
  }

  return loaded;
}

function readServerInfo(value: unknown): { name: string; version?: string } | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  if (typeof record.name !== "string" || record.name.length === 0) return undefined;
  const info: { name: string; version?: string } = { name: record.name };
  if (typeof record.version === "string") info.version = record.version;
  return info;
}

function readCapabilities(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  return value as Record<string, unknown>;
}

function readPagination(value: unknown): { pages: number; complete: boolean } | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  if (typeof record.pages !== "number" || !Number.isFinite(record.pages)) return undefined;
  if (typeof record.complete !== "boolean") return undefined;
  return { pages: record.pages, complete: record.complete };
}

function readLaunch(value: unknown): LaunchProfileFields | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  if (record.transport !== "stdio" && record.transport !== "http") return undefined;
  const launch: LaunchProfileFields = { transport: record.transport };
  if (typeof record.command === "string") launch.command = record.command;
  if (Array.isArray(record.args) && record.args.every((item) => typeof item === "string")) {
    launch.args = record.args;
  }
  if (typeof record.cwd === "string") launch.cwd = record.cwd;
  if (typeof record.url === "string") launch.url = record.url;
  return launch;
}

function readAuth(value: unknown): AuthContextFields | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  const auth: AuthContextFields = {};
  if (Array.isArray(record.envNames) && record.envNames.every((item) => typeof item === "string")) {
    auth.envNames = record.envNames;
  }
  if (Array.isArray(record.headerNames) && record.headerNames.every((item) => typeof item === "string")) {
    auth.headerNames = record.headerNames;
  }
  if (auth.envNames === undefined && auth.headerNames === undefined) return undefined;
  return auth;
}

function readCache(value: unknown): CatalogCacheFields | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  const cache: CatalogCacheFields = {};
  if (typeof record.ttlMs === "number" && Number.isFinite(record.ttlMs)) cache.ttlMs = record.ttlMs;
  if (typeof record.cacheScope === "string") cache.cacheScope = record.cacheScope;
  if (cache.ttlMs === undefined && cache.cacheScope === undefined) return undefined;
  return cache;
}

function extractTools(value: unknown): unknown[] | null {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== "object") return null;

  const record = value as Record<string, unknown>;
  if (Array.isArray(record.tools)) return record.tools;

  const result = record.result;
  if (result && typeof result === "object" && !Array.isArray(result)) {
    const nested = (result as Record<string, unknown>).tools;
    if (Array.isArray(nested)) return nested;
  }

  return null;
}
