import { lstatSync, writeFileSync } from "node:fs";
import { compareCodeUnits, sha256Hex, stableStringify } from "./canonical.js";
import type { AuthContext, CapturedCatalog, CatalogCache, LaunchProfile } from "./mcp/client.js";
import type { Finding, ToolDef } from "./types.js";

export const LOCKFILE_FORMAT = "mcp-catalog-compat.lock.v1";

export interface Lockfile {
  format: typeof LOCKFILE_FORMAT;
  protocolVersion: string;
  era: "modern" | "legacy";
  serverInfo?: { name: string; version?: string };
  capabilities?: Record<string, unknown>;
  instructions?: string;
  pagination: { pages: number; complete: true };
  cache?: CatalogCache;
  launch?: LaunchProfile;
  auth?: AuthContext;
  tools: ToolDef[];
  hash: string;
}

export interface CaptureContextFields {
  launch?: LaunchProfile;
  auth?: AuthContext;
  era?: "modern" | "legacy";
  protocolVersion?: string;
  capabilities?: Record<string, unknown>;
  instructions?: string;
  cache?: CatalogCache;
}

export interface LockfileHashCheck {
  ok: boolean;
  expected?: string;
  actual: string;
}

export function hashCatalogFields(catalog: {
  protocolVersion: string;
  era: "modern" | "legacy";
  serverInfo?: { name: string; version?: string };
  tools: ToolDef[];
}): string {
  const payload: {
    protocolVersion: string;
    era: "modern" | "legacy";
    serverInfo?: { name: string; version?: string };
    tools: ToolDef[];
  } = {
    protocolVersion: catalog.protocolVersion,
    era: catalog.era,
    tools: catalog.tools,
  };
  if (catalog.serverInfo) payload.serverInfo = catalog.serverInfo;
  return sha256Hex(stableStringify(payload));
}

export function verifyLockfileHash(loaded: {
  protocolVersion?: string;
  era?: "modern" | "legacy";
  serverInfo?: { name: string; version?: string };
  tools: ToolDef[];
  hash?: string;
}): LockfileHashCheck {
  const actual = hashCatalogFields({
    protocolVersion: loaded.protocolVersion ?? "",
    era: loaded.era ?? "legacy",
    tools: loaded.tools,
    ...(loaded.serverInfo ? { serverInfo: loaded.serverInfo } : {}),
  });
  if (typeof loaded.hash !== "string" || loaded.hash.length === 0) {
    return { ok: false, actual };
  }
  return {
    ok: loaded.hash === actual,
    expected: loaded.hash,
    actual,
  };
}

export function toLockfile(catalog: CapturedCatalog): Lockfile {
  const tools = [...catalog.tools].sort((a, b) => compareCodeUnits(a.name, b.name));
  const lock: Lockfile = {
    format: LOCKFILE_FORMAT,
    protocolVersion: catalog.protocolVersion,
    era: catalog.era,
    pagination: catalog.pagination,
    tools,
    hash: hashCatalogFields({
      protocolVersion: catalog.protocolVersion,
      era: catalog.era,
      tools,
      ...(catalog.serverInfo ? { serverInfo: catalog.serverInfo } : {}),
    }),
  };
  if (catalog.serverInfo) lock.serverInfo = catalog.serverInfo;
  if (catalog.capabilities) lock.capabilities = catalog.capabilities;
  if (catalog.instructions) lock.instructions = catalog.instructions;
  if (catalog.cache) lock.cache = catalog.cache;
  if (catalog.launch) lock.launch = catalog.launch;
  if (catalog.auth) lock.auth = catalog.auth;
  return lock;
}

export function compareCaptureContext(baseline: CaptureContextFields, candidate: CaptureContextFields): Finding[] {
  const findings: Finding[] = [];
  if (baseline.launch && stableStringify(baseline.launch) !== stableStringify(candidate.launch ?? {})) {
    findings.push({
      severity: "review",
      code: "LAUNCH_PROFILE_CHANGED",
      path: "/launch",
      message: "Launch profile changed. The two catalogs may not have been listed the same way.",
      fix: "Recapture the baseline with the same command, arguments, working directory, or URL.",
    });
  }
  if (baseline.auth && stableStringify(baseline.auth) !== stableStringify(candidate.auth ?? {})) {
    findings.push({
      severity: "review",
      code: "AUTH_CONTEXT_CHANGED",
      path: "/auth",
      message: "Auth context changed. A scoped tools/list can differ when header or environment names change.",
      fix: "Check with the same --header or --env names used to capture the baseline. Values are not stored.",
    });
  }
  if (
    (baseline.era !== undefined || baseline.protocolVersion !== undefined) &&
    (baseline.era !== candidate.era || baseline.protocolVersion !== candidate.protocolVersion)
  ) {
    findings.push({
      severity: "review",
      code: "PROTOCOL_ERA_CHANGED",
      path: "/era",
      message: "Protocol era or version changed. The two catalogs may not have been listed under the same handshake.",
      fix: "Recapture both catalogs against servers that share a protocol era, or review the era change explicitly.",
    });
  }
  if (
    baseline.capabilities !== undefined &&
    candidate.capabilities !== undefined &&
    stableStringify(baseline.capabilities) !== stableStringify(candidate.capabilities)
  ) {
    findings.push({
      severity: "review",
      code: "CAPABILITIES_CHANGED",
      path: "/capabilities",
      message: "Server capabilities changed between the two catalogs.",
      fix: "Review whether the capability change affects which tools callers can use.",
    });
  }
  if (
    baseline.instructions !== undefined &&
    candidate.instructions !== undefined &&
    baseline.instructions !== candidate.instructions
  ) {
    findings.push({
      severity: "review",
      code: "INSTRUCTIONS_CHANGED",
      path: "/instructions",
      message: "Server instructions changed between the two catalogs.",
      fix: "Review the updated instructions before treating the catalogs as interchangeable.",
    });
  }
  if (cacheContractChanged(baseline.cache, candidate.cache)) {
    findings.push({
      severity: "review",
      code: "CACHE_CONTRACT_CHANGED",
      path: "/cache",
      message: "Cache contract changed. ttlMs or cacheScope is not the same as the baseline.",
      fix: "Recapture with the same cache contract, or review whether callers rely on ttlMs or cacheScope.",
    });
  }
  return findings;
}

export function serializeLockfile(catalog: CapturedCatalog): string {
  return stableStringify(toLockfile(catalog));
}

export function writeLockfile(path: string, catalog: CapturedCatalog): void {
  try {
    const stat = lstatSync(path);
    if (stat.isSymbolicLink()) {
      throw new Error(`Refusing to overwrite symlink ${path}.`);
    }
  } catch (error) {
    if (!isNotFound(error)) throw error;
  }
  writeFileSync(path, serializeLockfile(catalog), "utf8");
}

function cacheContractChanged(baseline: CatalogCache | undefined, candidate: CatalogCache | undefined): boolean {
  if (baseline === undefined && candidate === undefined) return false;
  return stableStringify(baseline ?? {}) !== stableStringify(candidate ?? {});
}

function isNotFound(error: unknown): boolean {
  return !!error && typeof error === "object" && "code" in error && (error as { code?: string }).code === "ENOENT";
}
