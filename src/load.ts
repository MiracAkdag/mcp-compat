import { readFileSync } from "node:fs";
import type { ToolDef } from "./types.js";

export class LoadError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LoadError";
  }
}

export function loadToolsFromUnknown(value: unknown, source: string): ToolDef[] {
  const tools = extractTools(value);
  if (!tools) {
    throw new LoadError(
      `${source}: expected a tools/list result, { "tools": [...] }, or a bare tool array.`,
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

  return loadToolsFromUnknown(parsed, path);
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
