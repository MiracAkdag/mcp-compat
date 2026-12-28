import { lstatSync, readFileSync, statSync } from "node:fs";
import type {
  CompareResult,
  Finding,
  PolicyConfig,
  Severity,
  WaivedFinding,
  WaiverEntry,
} from "./types.js";

/** Default policy filename convention used by the CLI. */
export const DEFAULT_POLICY_FILENAME = "mcp-compat.policy.json";

/** Maximum policy file size: 1 MiB. */
export const POLICY_MAX_BYTES = 1 * 1024 * 1024;

const TOP_LEVEL_KEYS = new Set(["version", "failOn", "reportDescriptions", "waivers"]);
const WAIVER_KEYS = new Set(["rule", "tool", "path", "owner", "expires", "reason", "adr"]);
const FAIL_ON_VALUES = new Set(["breaking", "review", "never"]);
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const ISO_TIMESTAMP =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?(Z|[+-]\d{2}:\d{2})$/;
const DANGEROUS_JSON_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export class PolicyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PolicyError";
  }
}

export interface LoadPolicyFileOptions {
  /** When true (the default), refuse policy files that are symbolic links. */
  rejectSymlinks?: boolean;
}

export function loadPolicyFile(path: string, options?: LoadPolicyFileOptions): PolicyConfig {
  const rejectSymlinks = options?.rejectSymlinks ?? true;

  let lst;
  try {
    lst = lstatSync(path);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new PolicyError(`Cannot read policy ${path}: ${message}`);
  }

  if (rejectSymlinks && lst.isSymbolicLink()) {
    throw new PolicyError(
      `Policy file ${path} is a symbolic link. Pass rejectSymlinks: false only if you trust the target.`,
    );
  }

  let size = lst.size;
  if (lst.isSymbolicLink()) {
    try {
      size = statSync(path).size;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new PolicyError(`Cannot read policy ${path}: ${message}`);
    }
  } else if (!lst.isFile()) {
    throw new PolicyError(`Policy path ${path} is not a regular file.`);
  }

  if (size > POLICY_MAX_BYTES) {
    throw new PolicyError(
      `Policy file ${path} is ${size} bytes, which exceeds the ${POLICY_MAX_BYTES}-byte (1 MiB) limit.`,
    );
  }

  let raw: string;
  try {
    raw = readFileSync(path, "utf8");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new PolicyError(`Cannot read policy ${path}: ${message}`);
  }

  if (Buffer.byteLength(raw, "utf8") > POLICY_MAX_BYTES) {
    throw new PolicyError(
      `Policy file ${path} exceeds the ${POLICY_MAX_BYTES}-byte (1 MiB) limit.`,
    );
  }

  return parsePolicyJson(raw, path);
}

export function applyPolicy(
  result: CompareResult,
  policy: PolicyConfig,
  now: Date = new Date(),
): CompareResult {
  const waivers = policy.waivers ?? [];
  const expiredWaivers: WaiverEntry[] = [];
  const activeWaivers: WaiverEntry[] = [];

  for (const waiver of waivers) {
    if (isWaiverExpired(waiver, now)) {
      expiredWaivers.push(waiver);
    } else {
      activeWaivers.push(waiver);
    }
  }

  const waived: WaivedFinding[] = [];
  const remaining: Finding[] = [];

  for (const finding of result.findings) {
    const waiver = activeWaivers.find((entry) => waiverMatchesFinding(entry, finding));
    if (waiver) {
      waived.push({
        finding: { ...finding, waivedBy: waiver.owner },
        waiver,
      });
    } else {
      remaining.push(finding);
    }
  }

  for (const waiver of expiredWaivers) {
    remaining.push(expiredWaiverFinding(waiver));
  }

  return {
    ...result,
    findings: remaining,
    waived,
    expiredWaivers,
  };
}

function parsePolicyJson(raw: string, source: string): PolicyConfig {
  const text = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text, reviveSafeJson) as unknown;
  } catch (error) {
    if (error instanceof PolicyError) throw error;
    throw new PolicyError(`${source}: file is not valid JSON.`);
  }
  return validatePolicy(parsed, source);
}

function reviveSafeJson(key: string, value: unknown): unknown {
  if (DANGEROUS_JSON_KEYS.has(key)) {
    throw new PolicyError(`Policy JSON contains a forbidden key "${key}".`);
  }
  return value;
}

function validatePolicy(value: unknown, source: string): PolicyConfig {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new PolicyError(`${source}: policy must be a JSON object.`);
  }

  const record = value as Record<string, unknown>;
  rejectUnknownKeys(record, TOP_LEVEL_KEYS, source);

  if (record.version !== 1) {
    throw new PolicyError(`${source}: "version" must be 1.`);
  }

  const policy: PolicyConfig = { version: 1 };

  if (record.failOn !== undefined) {
    if (typeof record.failOn !== "string" || !FAIL_ON_VALUES.has(record.failOn)) {
      throw new PolicyError(`${source}: "failOn" must be "breaking", "review", or "never".`);
    }
    policy.failOn = record.failOn as Severity | "never";
  }

  if (record.reportDescriptions !== undefined) {
    if (typeof record.reportDescriptions !== "boolean") {
      throw new PolicyError(`${source}: "reportDescriptions" must be a boolean.`);
    }
    policy.reportDescriptions = record.reportDescriptions;
  }

  if (record.waivers !== undefined) {
    if (!Array.isArray(record.waivers)) {
      throw new PolicyError(`${source}: "waivers" must be an array.`);
    }
    policy.waivers = record.waivers.map((entry, index) =>
      validateWaiver(entry, `${source}: waivers[${index}]`),
    );
  }

  return policy;
}

function validateWaiver(value: unknown, source: string): WaiverEntry {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new PolicyError(`${source} must be an object.`);
  }

  const record = value as Record<string, unknown>;
  rejectUnknownKeys(record, WAIVER_KEYS, source);

  const rule = requireNonEmptyString(record.rule, `${source}.rule`);
  if (rule === "*") {
    throw new PolicyError(
      `${source}.rule must name a specific finding code. Wildcard "*" is not allowed.`,
    );
  }

  const waiver: WaiverEntry = {
    rule,
    owner: requireNonEmptyString(record.owner, `${source}.owner`),
    expires: validateExpires(record.expires, `${source}.expires`),
    reason: requireNonEmptyString(record.reason, `${source}.reason`),
  };

  if (record.tool !== undefined) {
    waiver.tool = requireNonEmptyString(record.tool, `${source}.tool`);
  }
  if (record.path !== undefined) {
    waiver.path = requireNonEmptyString(record.path, `${source}.path`);
  }
  if (record.adr !== undefined) {
    waiver.adr = validateAdr(record.adr, `${source}.adr`);
  }

  return waiver;
}

function rejectUnknownKeys(
  record: Record<string, unknown>,
  allowed: Set<string>,
  source: string,
): void {
  for (const key of Object.keys(record)) {
    if (!allowed.has(key)) {
      throw new PolicyError(`${source}: unknown key "${key}".`);
    }
  }
}

function requireNonEmptyString(value: unknown, source: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new PolicyError(`${source} must be a non-empty string.`);
  }
  return value;
}

function validateExpires(value: unknown, source: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new PolicyError(`${source} must be an ISO date (YYYY-MM-DD) or a full ISO timestamp.`);
  }
  if (DATE_ONLY.test(value)) {
    if (!isValidDateOnly(value)) {
      throw new PolicyError(`${source} is not a valid calendar date.`);
    }
    return value;
  }
  if (ISO_TIMESTAMP.test(value)) {
    const parsed = Date.parse(value);
    if (Number.isNaN(parsed)) {
      throw new PolicyError(`${source} is not a valid ISO timestamp.`);
    }
    const datePart = value.slice(0, 10);
    if (!isValidDateOnly(datePart)) {
      throw new PolicyError(`${source} is not a valid calendar date.`);
    }
    return value;
  }
  throw new PolicyError(`${source} must be an ISO date (YYYY-MM-DD) or a full ISO timestamp.`);
}

function isValidDateOnly(value: string): boolean {
  const year = Number(value.slice(0, 4));
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  const utc = new Date(Date.UTC(year, month - 1, day));
  return (
    utc.getUTCFullYear() === year && utc.getUTCMonth() === month - 1 && utc.getUTCDate() === day
  );
}

function validateAdr(value: unknown, source: string): string {
  const adr = requireNonEmptyString(value, source);
  if (/^https?:\/\//i.test(adr)) {
    try {
      const url = new URL(adr);
      if (url.protocol !== "http:" && url.protocol !== "https:") {
        throw new PolicyError(`${source} must be an http(s) URL or a relative document path.`);
      }
    } catch (error) {
      if (error instanceof PolicyError) throw error;
      throw new PolicyError(`${source} must be a valid http(s) URL.`);
    }
    return adr;
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(adr)) {
    throw new PolicyError(`${source} must be an http(s) URL or a relative document path.`);
  }
  if (adr.startsWith("/") || adr.startsWith("\\") || /^[A-Za-z]:[\\/]/.test(adr)) {
    throw new PolicyError(`${source} must be an http(s) URL or a relative document path.`);
  }
  const segments = adr.split(/[\\/]/);
  if (segments.some((segment) => segment === ".." || segment === ".")) {
    throw new PolicyError(`${source} must not contain "." or ".." path segments.`);
  }
  if (adr.includes("\0")) {
    throw new PolicyError(`${source} must not contain null bytes.`);
  }
  return adr;
}

function isWaiverExpired(waiver: WaiverEntry, now: Date): boolean {
  return expiryInstant(waiver.expires).getTime() < now.getTime();
}

function expiryInstant(expires: string): Date {
  if (DATE_ONLY.test(expires)) {
    const year = Number(expires.slice(0, 4));
    const month = Number(expires.slice(5, 7));
    const day = Number(expires.slice(8, 10));
    return new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999));
  }
  return new Date(expires);
}

function waiverMatchesFinding(waiver: WaiverEntry, finding: Finding): boolean {
  if (waiver.rule !== finding.code) return false;
  if (waiver.tool !== undefined && waiver.tool !== finding.tool) return false;
  if (waiver.path !== undefined && !pathMatches(waiver.path, finding.path)) return false;
  return true;
}

function pathMatches(waiverPath: string, findingPath: string): boolean {
  if (findingPath === waiverPath) return true;
  const prefix = waiverPath.endsWith("/") ? waiverPath : `${waiverPath}/`;
  return findingPath.startsWith(prefix);
}

function expiredWaiverFinding(waiver: WaiverEntry): Finding {
  const finding: Finding = {
    severity: "breaking",
    code: "WAIVER_EXPIRED",
    path: `/policy/waivers/${waiver.rule}`,
    message: `Waiver for rule "${waiver.rule}" owned by ${waiver.owner} expired on ${waiver.expires}. Renew or remove it so CI fails closed.`,
    proof: "proven",
    fix: "Renew the waiver with a future expires date, or remove it and fix the underlying finding.",
  };
  if (waiver.tool !== undefined) finding.tool = waiver.tool;
  return finding;
}
