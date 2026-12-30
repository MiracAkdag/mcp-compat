/**
 * Follow a finding path into both schemas, and put a value found at a nested node back into a root instance.
 * Only `properties`, `items` and `prefixItems` are followed: under those a nested value has one place in the root.
 */
import type { Schema, SchemaDialect } from "../types.js";
import { generateMinimalValid } from "./witness.js";

export type Step = { kind: "property"; name: string } | { kind: "item"; index?: number };

export interface Node {
  baseline: Schema;
  candidate: Schema;
  /** Steps from the root to this node. */
  steps: Step[];
}

/** Every node along `path` below the root, deepest first. */
export function nodesAlong(baseline: Schema, candidate: Schema, path: string): Node[] {
  const tokens = path.split("/").filter(Boolean).map((token) => token.replaceAll("~1", "/").replaceAll("~0", "~"));
  const nodes: Node[] = [];
  let current: Node = { baseline, candidate, steps: [] };
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index]!;
    const next = tokens[index + 1];
    let step: Step;
    if (token === "properties" && next !== undefined) {
      step = { kind: "property", name: next };
      index += 1;
    } else if ((token === "prefixItems" || token === "items") && next !== undefined && /^\d+$/.test(next)) {
      step = { kind: "item", index: Number(next) };
      index += 1;
    } else if (token === "items") {
      step = { kind: "item" };
    } else {
      break;
    }
    const before = child(current.baseline, step);
    const after = child(current.candidate, step);
    if (before === undefined || after === undefined) break;
    current = { baseline: before, candidate: after, steps: [...current.steps, step] };
    nodes.unshift(current);
  }
  return nodes;
}

function child(schema: Schema, step: Step): Schema | undefined {
  if (!isRecord(schema)) return undefined;
  let found: unknown;
  if (step.kind === "property") {
    found = isRecord(schema.properties) ? schema.properties[step.name] : undefined;
  } else if (step.index === undefined) {
    found = schema.items;
  } else {
    const tuple = Array.isArray(schema.prefixItems) ? schema.prefixItems : schema.items;
    found = Array.isArray(tuple) ? tuple[step.index] : undefined;
  }
  return typeof found === "boolean" || isRecord(found) ? (found as Schema) : undefined;
}

/** A root instance of `root` with `value` at the end of `steps`. The caller still has to validate it. */
export function placeAt(root: Schema, steps: Step[], value: unknown, dialect: SchemaDialect): unknown {
  const [step, ...rest] = steps;
  if (!step) return value;
  const minimal = (schema: Schema): unknown => generateMinimalValid(schema, { dialect, rootSchema: root }) ?? "a";
  const node: Record<string, unknown> = isRecord(root) ? root : {};
  const nested = placeAt(child(root, step) ?? true, rest, value, dialect);

  if (step.kind === "property") {
    const properties = isRecord(node.properties) ? node.properties : {};
    const object: Record<string, unknown> = {};
    for (const name of Array.isArray(node.required) ? (node.required as string[]) : []) {
      object[name] = minimal((properties[name] ?? true) as Schema);
    }
    object[step.name] = nested;
    return object;
  }

  const minItems = typeof node.minItems === "number" ? Math.min(node.minItems, 64) : 0;
  if (step.index === undefined) return Array.from({ length: Math.max(1, minItems) }, () => nested);
  const length = Math.max(step.index + 1, minItems);
  return Array.from({ length }, (_, index) => {
    if (index === step.index) return nested;
    const item = child(root, { kind: "item", index }) ?? child(root, { kind: "item" });
    return minimal(item ?? true);
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
