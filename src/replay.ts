import { lstatSync, readFileSync, statSync } from "node:fs";
import { compareCodeUnits } from "./canonical.js";
import { createValidator, type ValidatorHandle } from "./compat/certify.js";
import { detectDialect } from "./compat/dialect.js";
import { DEFAULT_CATALOG_MAX_BYTES } from "./load.js";
import type { Schema, SchemaDialect, ToolDef } from "./types.js";

export type TraceEntry = {
  id?: string;
  tool: string;
  arguments: Record<string, unknown>;
  timestamp?: string;
};

export type TraceStatus = "ok" | "broken" | "unvalidated";

export type TraceOutcome = {
  id?: string;
  tool: string;
  status: TraceStatus;
  reason?: string;
  code?: "TOOL_REMOVED" | "TASK_SUPPORT_REQUIRED" | "INVALID_ARGUMENTS" | "SCHEMA_UNCOMPILABLE";
  dialect?: SchemaDialect;
};

export type ReplaySummary = {
  total: number;
  ok: number;
  broken: number;
  unvalidated: number;
  uniqueTools: number;
  brokenTools: string[];
};

export type ReplayResult = {
  schemaVersion: "mcp-catalog-compat.replay.v1";
  summary: ReplaySummary;
  outcomes: TraceOutcome[];
};

export const REPLAY_SCHEMA_VERSION = "mcp-catalog-compat.replay.v1" as const;
export const DEFAULT_TRACES_MAX_BYTES = DEFAULT_CATALOG_MAX_BYTES;

const DANGEROUS_JSON_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export class ReplayError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ReplayError";
  }
}

export interface LoadTracesFileOptions {
  maxBytes?: number;
  rejectSymlinks?: boolean;
}

export function loadTracesFile(path: string, options?: LoadTracesFileOptions): TraceEntry[] {
  const maxBytes = options?.maxBytes ?? DEFAULT_TRACES_MAX_BYTES;
  const rejectSymlinks = options?.rejectSymlinks ?? true;

  let linkStat;
  try {
    linkStat = lstatSync(path);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new ReplayError(`Cannot read ${path}: ${message}`);
  }

  if (rejectSymlinks && linkStat.isSymbolicLink()) {
    throw new ReplayError(`${path}: refusing to load a symlink.`);
  }

  let sizeStat = linkStat;
  if (linkStat.isSymbolicLink()) {
    try {
      sizeStat = statSync(path);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new ReplayError(`Cannot read ${path}: ${message}`);
    }
  } else if (!linkStat.isFile()) {
    throw new ReplayError(`${path}: trace path is not a regular file.`);
  }

  if (sizeStat.size > maxBytes) {
    throw new ReplayError(`${path}: file exceeds the ${maxBytes}-byte trace size limit.`);
  }

  let raw: string;
  try {
    raw = readFileSync(path, "utf8");
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new ReplayError(`Cannot read ${path}: ${message}`);
  }

  if (Buffer.byteLength(raw, "utf8") > maxBytes) {
    throw new ReplayError(`${path}: file exceeds the ${maxBytes}-byte trace size limit.`);
  }

  return parseTraces(raw, path);
}

export function replayTraces(tools: ToolDef[], traces: TraceEntry[]): ReplayResult {
  const toolMap = indexTools(tools);
  const validators = new Map<string, CompiledTool>();
  const outcomes: TraceOutcome[] = [];
  const brokenNames = new Set<string>();
  const uniqueNames = new Set<string>();
  let ok = 0;
  let broken = 0;
  let unvalidated = 0;

  for (const [index, rawTrace] of traces.entries()) {
    const trace = normalizeTrace(rawTrace, `traces[${index}]`);
    uniqueNames.add(trace.tool);
    const outcome = replayOne(trace, toolMap, validators);
    outcomes.push(outcome);
    if (outcome.status === "ok") ok += 1;
    else if (outcome.status === "unvalidated") unvalidated += 1;
    else {
      broken += 1;
      brokenNames.add(trace.tool);
    }
  }

  const brokenTools = [...brokenNames].sort(compareCodeUnits);
  return {
    schemaVersion: REPLAY_SCHEMA_VERSION,
    summary: {
      total: traces.length,
      ok,
      broken,
      unvalidated,
      uniqueTools: uniqueNames.size,
      brokenTools,
    },
    outcomes,
  };
}

export function formatReplayText(result: ReplayResult): string {
  const { summary } = result;
  const lines = [
    `mcp-catalog-compat replay  ${summary.total} traces, ${summary.uniqueTools} unique tools`,
    `${summary.ok} ok, ${summary.broken} broken, ${summary.unvalidated} unvalidated`,
  ];

  if (summary.brokenTools.length > 0) {
    lines.push(`broken tools: ${summary.brokenTools.join(", ")}`);
  }

  lines.push("");

  if (result.outcomes.length === 0) {
    lines.push("No traces.");
    return lines.join("\n");
  }

  const notable = result.outcomes.filter((outcome) => outcome.status !== "ok");
  if (notable.length === 0) {
    lines.push("All recorded calls still match the catalog.");
    return lines.join("\n");
  }

  for (const outcome of notable) {
    const label = outcome.id ? `${outcome.tool} (${outcome.id})` : outcome.tool;
    const code = outcome.code ? ` ${outcome.code}` : "";
    lines.push(`${outcome.status.toUpperCase()}${code} ${label}`);
    if (outcome.reason) lines.push(`  ${outcome.reason}`);
    if (outcome.dialect) lines.push(`  dialect: ${outcome.dialect}`);
  }

  return lines.join("\n");
}

export function formatReplayJson(result: ReplayResult): string {
  return `${JSON.stringify(result, null, 2)}\n`;
}

type CompiledTool = {
  dialect: SchemaDialect;
  validator: ValidatorHandle;
};

function replayOne(
  trace: TraceEntry,
  toolMap: Map<string, ToolDef>,
  validators: Map<string, CompiledTool>,
): TraceOutcome {
  const tool = toolMap.get(trace.tool);
  if (!tool) {
    return withTrace(trace, {
      status: "broken",
      code: "TOOL_REMOVED",
      reason: `Tool "${trace.tool}" is not present in the catalog.`,
    });
  }

  if (taskSupportOf(tool) === "required") {
    return withTrace(trace, {
      status: "broken",
      code: "TASK_SUPPORT_REQUIRED",
      reason: `Tool "${trace.tool}" requires task-based execution (execution.taskSupport is "required").`,
    });
  }

  if (tool.inputSchema === undefined) {
    return withTrace(trace, { status: "ok" });
  }

  const compiled = compiledFor(tool, validators);
  if (!compiled.validator.ok) {
    return withTrace(trace, {
      status: "unvalidated",
      code: "SCHEMA_UNCOMPILABLE",
      reason: `inputSchema of tool "${trace.tool}" could not be compiled.`,
      dialect: compiled.dialect,
    });
  }

  let valid = false;
  try {
    valid = compiled.validator.validate(trace.arguments) === true;
  } catch {
    return withTrace(trace, {
      status: "unvalidated",
      code: "SCHEMA_UNCOMPILABLE",
      reason: `inputSchema of tool "${trace.tool}" could not be compiled.`,
      dialect: compiled.dialect,
    });
  }

  if (valid) {
    return withTrace(trace, { status: "ok", dialect: compiled.dialect });
  }

  return withTrace(trace, {
    status: "broken",
    code: "INVALID_ARGUMENTS",
    reason: invalidArgumentsReason(trace.tool, tool.inputSchema, trace.arguments),
    dialect: compiled.dialect,
  });
}

function compiledFor(tool: ToolDef, validators: Map<string, CompiledTool>): CompiledTool {
  const cached = validators.get(tool.name);
  if (cached) return cached;
  const schema = tool.inputSchema as Schema;
  const dialect = detectDialect(schema);
  const compiled: CompiledTool = {
    dialect,
    validator: createValidator(schema, dialect),
  };
  validators.set(tool.name, compiled);
  return compiled;
}

function indexTools(tools: ToolDef[]): Map<string, ToolDef> {
  const map = new Map<string, ToolDef>();
  for (const [index, tool] of tools.entries()) {
    if (!tool || typeof tool !== "object" || Array.isArray(tool)) {
      throw new ReplayError(`tools[${index}] is not an object.`);
    }
    if (typeof tool.name !== "string" || tool.name.length === 0) {
      throw new ReplayError(`tools[${index}] is missing a name.`);
    }
    if (map.has(tool.name)) {
      throw new ReplayError(`Duplicate tool name "${tool.name}".`);
    }
    map.set(tool.name, tool);
  }
  return map;
}

function taskSupportOf(tool: ToolDef): string | undefined {
  const execution = tool.execution;
  if (!execution || typeof execution !== "object" || Array.isArray(execution)) return undefined;
  const support = (execution as Record<string, unknown>).taskSupport;
  return typeof support === "string" ? support : undefined;
}

function invalidArgumentsReason(tool: string, schema: Schema, args: Record<string, unknown>): string {
  if (schema && typeof schema === "object" && !Array.isArray(schema)) {
    const required = schema.required;
    if (Array.isArray(required)) {
      const missing = required.filter(
        (key): key is string => typeof key === "string" && !Object.prototype.hasOwnProperty.call(args, key),
      );
      if (missing.length === 1) {
        return `Tool "${tool}" arguments are missing required property "${missing[0]}".`;
      }
      if (missing.length > 1) {
        return `Tool "${tool}" arguments are missing required properties ${missing.map((key) => `"${key}"`).join(", ")}.`;
      }
    }
  }
  return `Tool "${tool}" arguments do not match inputSchema.`;
}

function parseTraces(raw: string, source: string): TraceEntry[] {
  const text = raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw;
  if (text.trim().length === 0) return [];

  try {
    const parsed = JSON.parse(text, reviveSafeJson) as unknown;
    return tracesFromUnknown(parsed, source);
  } catch (error) {
    if (error instanceof ReplayError) throw error;
    return tracesFromJsonl(text, source);
  }
}

function tracesFromUnknown(value: unknown, source: string): TraceEntry[] {
  if (Array.isArray(value)) {
    return value.map((entry, index) => normalizeTrace(entry, `${source}: traces[${index}]`));
  }
  if (isPlainObject(value) && Object.prototype.hasOwnProperty.call(value, "traces")) {
    if (!Array.isArray(value.traces)) {
      throw new ReplayError(`${source}: "traces" must be an array.`);
    }
    return value.traces.map((entry, index) => normalizeTrace(entry, `${source}: traces[${index}]`));
  }
  if (isPlainObject(value) && Object.prototype.hasOwnProperty.call(value, "tool")) {
    return [normalizeTrace(value, `${source}: trace`)];
  }
  throw new ReplayError(
    `${source}: expected a JSON array of traces, { "traces": [...] }, or JSONL with one trace object per line.`,
  );
}

function tracesFromJsonl(text: string, source: string): TraceEntry[] {
  const traces: TraceEntry[] = [];
  const lines = text.split(/\r?\n/);
  for (const [index, line] of lines.entries()) {
    if (line.trim().length === 0) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(line, reviveSafeJson) as unknown;
    } catch (error) {
      if (error instanceof ReplayError) throw error;
      throw new ReplayError(`${source}: line ${index + 1} is not valid JSON.`);
    }
    traces.push(normalizeTrace(parsed, `${source}: line ${index + 1}`));
  }
  return traces;
}

function normalizeTrace(value: unknown, source: string): TraceEntry {
  if (!isPlainObject(value)) {
    throw new ReplayError(`${source}: trace must be a JSON object.`);
  }
  const tool = value.tool;
  if (typeof tool !== "string" || tool.length === 0) {
    throw new ReplayError(`${source}: "tool" must be a non-empty string.`);
  }
  if (!isPlainObject(value.arguments)) {
    throw new ReplayError(`${source}: "arguments" must be a plain object.`);
  }

  const entry: TraceEntry = {
    tool,
    arguments: clonePlainObject(value.arguments),
  };
  if (value.id !== undefined) {
    if (typeof value.id !== "string") {
      throw new ReplayError(`${source}: "id" must be a string when present.`);
    }
    entry.id = value.id;
  }
  if (value.timestamp !== undefined) {
    if (typeof value.timestamp !== "string") {
      throw new ReplayError(`${source}: "timestamp" must be a string when present.`);
    }
    entry.timestamp = value.timestamp;
  }
  return entry;
}

function reviveSafeJson(_key: string, value: unknown): unknown {
  if (!isPlainObject(value)) return value;
  return clonePlainObject(value);
}

function clonePlainObject(value: Record<string, unknown>): Record<string, unknown> {
  const cloned = Object.create(null) as Record<string, unknown>;
  for (const key of Object.keys(value)) {
    if (DANGEROUS_JSON_KEYS.has(key)) {
      // Keep the key as an own data property so prototype chains stay intact.
    }
    Object.defineProperty(cloned, key, {
      value: cloneJsonValue(value[key]),
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return cloned;
}

function cloneJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(cloneJsonValue);
  if (isPlainObject(value)) return clonePlainObject(value);
  return value;
}

function withTrace(
  trace: TraceEntry,
  fields: Omit<TraceOutcome, "id" | "tool">,
): TraceOutcome {
  const outcome: TraceOutcome = {
    tool: trace.tool,
    status: fields.status,
  };
  if (trace.id !== undefined) outcome.id = trace.id;
  if (fields.reason !== undefined) outcome.reason = fields.reason;
  if (fields.code !== undefined) outcome.code = fields.code;
  if (fields.dialect !== undefined) outcome.dialect = fields.dialect;
  return outcome;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}
