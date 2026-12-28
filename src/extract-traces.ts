import { closeSync, constants, fstatSync, lstatSync, openSync, readSync } from "node:fs";
import { stableStringify } from "./canonical.js";
import type { TraceEntry } from "./replay.js";

export type ExtractOptions = {
  stripKeys?: string[];
  dedupe?: boolean;
  maxBytes?: number;
  rejectSymlinks?: boolean;
};

export type ExtractResult = {
  traces: TraceEntry[];
  scannedLines: number;
  skippedLines: number;
  duplicatesRemoved: number;
};

export const DEFAULT_EXTRACT_MAX_BYTES = 20 * 1024 * 1024;
export const REDACTED_VALUE = "[redacted]";

const MAX_DEPTH = 128;
const MAX_EMBEDDED_ATTEMPTS = 8;
const TRANSCRIPT_CONTAINERS = ["messages", "message", "content", "input", "output"] as const;
const LOG_WRAPPERS = ["request", "payload", "rpc", "body"] as const;

export class ExtractError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ExtractError";
  }
}

type Collector = {
  stripKeys: string[];
  dedupe: boolean;
  seen: Set<string>;
  traces: TraceEntry[];
  duplicatesRemoved: number;
};

/**
 * Extracts tool calls from JSONL, a JSON array, `{ messages: [...] }`, or mixed
 * server logs. Recognizes JSON-RPC `tools/call` requests, Anthropic `tool_use`
 * blocks, OpenAI `function_call` items, and `request` / `payload` / `rpc` /
 * `body` wrappers around them. Blank lines are ignored. A line is skipped when
 * it yields no valid tool call.
 */
export function extractTracesFromText(
  text: string,
  options?: Omit<ExtractOptions, "maxBytes" | "rejectSymlinks">,
): ExtractResult {
  const collector: Collector = {
    stripKeys: (options?.stripKeys ?? []).filter((key) => key.length > 0).map((key) => key.toLowerCase()),
    dedupe: options?.dedupe !== false,
    seen: new Set(),
    traces: [],
    duplicatesRemoved: 0,
  };

  const body = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
  const lines = body
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const scannedLines = lines.length;
  let skippedLines = 0;

  const document = lines.length > 1 ? parseJsonContainer(body.trim()) : undefined;
  if (document !== undefined) {
    if (collect(document, collector, 0) === 0) skippedLines = scannedLines;
  } else {
    for (const line of lines) {
      if (collectLine(line, collector) === 0) skippedLines += 1;
    }
  }

  return {
    traces: collector.traces,
    scannedLines,
    skippedLines,
    duplicatesRemoved: collector.duplicatesRemoved,
  };
}

export function extractTracesFromFile(path: string, options?: ExtractOptions): ExtractResult {
  const maxBytes = options?.maxBytes ?? DEFAULT_EXTRACT_MAX_BYTES;
  const rejectSymlinks = options?.rejectSymlinks ?? true;
  if (!Number.isFinite(maxBytes) || maxBytes < 0) {
    throw new ExtractError(`maxBytes must be a non-negative finite number.`);
  }

  let linkStat;
  try {
    linkStat = lstatSync(path);
  } catch (error) {
    throw cannotRead(path, error);
  }

  if (rejectSymlinks && linkStat.isSymbolicLink()) {
    throw new ExtractError(`${path}: refusing to load a symlink.`);
  }
  if (!linkStat.isSymbolicLink()) {
    if (!linkStat.isFile()) throw new ExtractError(`${path}: log path is not a regular file.`);
    if (linkStat.size > maxBytes) throw tooLarge(path, maxBytes);
  }

  const noFollow = rejectSymlinks && typeof constants.O_NOFOLLOW === "number" ? constants.O_NOFOLLOW : 0;
  let fd: number;
  try {
    fd = openSync(path, constants.O_RDONLY | noFollow);
  } catch (error) {
    throw cannotRead(path, error);
  }

  let raw: Buffer;
  try {
    const stat = fstatSync(fd);
    if (!stat.isFile()) throw new ExtractError(`${path}: log path is not a regular file.`);
    if (stat.size > maxBytes) throw tooLarge(path, maxBytes);

    // Read one byte past the limit so a file that grows after stat is still caught.
    const limit = Math.floor(maxBytes);
    const buffer = Buffer.alloc(Math.min(stat.size, limit) + 1);
    let offset = 0;
    while (offset < buffer.length) {
      const read = readSync(fd, buffer, offset, buffer.length - offset, null);
      if (read === 0) break;
      offset += read;
    }
    if (offset > limit) throw tooLarge(path, maxBytes);
    if (offset === buffer.length) {
      throw new ExtractError(`${path}: file changed while reading.`);
    }
    raw = buffer.subarray(0, offset);
  } catch (error) {
    if (error instanceof ExtractError) throw error;
    throw cannotRead(path, error);
  } finally {
    closeSync(fd);
  }

  return extractTracesFromText(raw.toString("utf8"), options);
}

export function formatTracesJsonl(traces: TraceEntry[]): string {
  return traces.map((trace) => `${JSON.stringify(trace)}\n`).join("");
}

function collectLine(line: string, collector: Collector): number {
  const direct = parseJsonContainer(line);
  if (direct !== undefined) return collect(direct, collector, 0);
  if (line.startsWith("{")) return 0;

  // Accept log lines that prefix a trailing JSON payload, e.g. `recv: {...}`.
  if (!line.endsWith("}") && !line.endsWith("]")) return 0;
  let attempts = 0;
  for (let index = 1; index < line.length && attempts < MAX_EMBEDDED_ATTEMPTS; index += 1) {
    const char = line[index];
    if (char !== "{" && char !== "[") continue;
    attempts += 1;
    const embedded = parseJsonContainer(line.slice(index));
    if (embedded !== undefined) return collect(embedded, collector, 0);
  }
  return 0;
}

/** Returns the number of valid tool calls found, including duplicates. */
function collect(value: unknown, collector: Collector, depth: number): number {
  if (depth > MAX_DEPTH) return 0;
  if (Array.isArray(value)) {
    let found = 0;
    for (const item of value) found += collect(item, collector, depth + 1);
    return found;
  }
  if (!isPlainObject(value)) return 0;

  if (own(value, "method") === "tools/call") return record(toTrace(value, collector.stripKeys), collector);

  const type = own(value, "type");
  if (type === "tool_use") {
    return record(
      buildTrace(own(value, "name"), own(value, "input"), optionalId(own(value, "id")), collector.stripKeys),
      collector,
    );
  }
  if (type === "function_call") {
    return record(
      buildTrace(
        own(value, "name"),
        parseFunctionArguments(own(value, "arguments")),
        optionalId(own(value, "call_id")),
        collector.stripKeys,
      ),
      collector,
    );
  }

  let found = 0;
  for (const key of TRANSCRIPT_CONTAINERS) {
    const child = own(value, key);
    if (Array.isArray(child) || isPlainObject(child)) found += collect(child, collector, depth + 1);
  }
  for (const key of LOG_WRAPPERS) {
    const raw = own(value, key);
    const child = typeof raw === "string" ? parseJsonContainer(raw.trim()) : raw;
    if (Array.isArray(child) || isPlainObject(child)) found += collect(child, collector, depth + 1);
  }
  return found;
}

function record(entry: TraceEntry | undefined, collector: Collector): number {
  if (!entry) return 0;
  if (collector.dedupe) {
    const signature = stableStringify([entry.tool, entry.arguments]);
    if (collector.seen.has(signature)) {
      collector.duplicatesRemoved += 1;
      return 1;
    }
    collector.seen.add(signature);
  }
  collector.traces.push(entry);
  return 1;
}

function optionalId(id: unknown): string | undefined {
  if (typeof id === "string") return id;
  if (typeof id === "number" && Number.isFinite(id)) return String(id);
  return undefined;
}

function parseFunctionArguments(raw: unknown): unknown {
  if (typeof raw !== "string") return raw;
  if (raw.trim().length === 0) return {};
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function toTrace(message: Record<string, unknown>, stripKeys: string[]): TraceEntry | undefined {
  const params = own(message, "params");
  if (!isPlainObject(params)) return undefined;

  const id = own(message, "id");
  let traceId: string | undefined;
  if (typeof id === "string") traceId = id;
  else if (typeof id === "number" && Number.isFinite(id)) traceId = String(id);
  else if (id !== undefined && id !== null) return undefined;

  return buildTrace(own(params, "name"), own(params, "arguments"), traceId, stripKeys);
}

function buildTrace(
  name: unknown,
  rawArgs: unknown,
  traceId: string | undefined,
  stripKeys: string[],
): TraceEntry | undefined {
  if (typeof name !== "string" || name.length === 0) return undefined;

  const args = rawArgs === undefined ? {} : rawArgs;
  if (!isPlainObject(args)) return undefined;

  let cloned: Record<string, unknown>;
  try {
    cloned = cloneObject(args, stripKeys, 0);
  } catch (error) {
    if (error instanceof TooDeepError) return undefined;
    throw error;
  }

  const entry: TraceEntry = { tool: name, arguments: cloned };
  if (traceId !== undefined) entry.id = traceId;
  return entry;
}

class TooDeepError extends Error {}

function cloneObject(
  value: Record<string, unknown>,
  stripKeys: string[],
  depth: number,
): Record<string, unknown> {
  if (depth > MAX_DEPTH) throw new TooDeepError();
  const cloned = Object.create(null) as Record<string, unknown>;
  for (const key of Object.keys(value)) {
    Object.defineProperty(cloned, key, {
      value: shouldRedact(key, stripKeys) ? REDACTED_VALUE : cloneValue(value[key], stripKeys, depth + 1),
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return cloned;
}

function cloneValue(value: unknown, stripKeys: string[], depth: number): unknown {
  if (Array.isArray(value)) {
    if (depth > MAX_DEPTH) throw new TooDeepError();
    return value.map((item) => cloneValue(item, stripKeys, depth + 1));
  }
  if (isPlainObject(value)) return cloneObject(value, stripKeys, depth);
  return value;
}

function shouldRedact(key: string, stripKeys: string[]): boolean {
  if (stripKeys.length === 0) return false;
  const lower = key.toLowerCase();
  const segments = keySegments(key);
  return stripKeys.some((needle) => lower === needle || segments.includes(needle));
}

/** Splits camelCase, PascalCase, snake_case, and kebab-case keys into lowercase words. */
function keySegments(key: string): string[] {
  return key
    .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, "$1_$2")
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, "$1_$2")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((segment) => segment.length > 0)
    .map((segment) => segment.toLowerCase());
}

function parseJsonContainer(text: string): unknown[] | Record<string, unknown> | undefined {
  if (!text.startsWith("{") && !text.startsWith("[")) return undefined;
  try {
    const parsed = JSON.parse(text) as unknown;
    return Array.isArray(parsed) || isPlainObject(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

function own(value: Record<string, unknown>, key: string): unknown {
  return Object.prototype.hasOwnProperty.call(value, key) ? value[key] : undefined;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function cannotRead(path: string, error: unknown): ExtractError {
  const message = error instanceof Error ? error.message : String(error);
  return new ExtractError(`Cannot read ${path}: ${message}`);
}

function tooLarge(path: string, maxBytes: number): ExtractError {
  return new ExtractError(`${path}: file exceeds the ${maxBytes}-byte log size limit.`);
}
