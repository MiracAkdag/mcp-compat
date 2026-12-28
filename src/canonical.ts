import { createHash } from "node:crypto";

/** Deterministic, locale-independent string order by UTF-16 code units. */
export function compareCodeUnits(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    // Null prototype so a key named "__proto__" is stored as a normal own
    // data property and never mutates Object.prototype or this object's proto.
    const sorted = Object.create(null) as Record<string, unknown>;
    for (const key of Object.keys(record).sort(compareCodeUnits)) {
      Object.defineProperty(sorted, key, {
        value: sortKeys(record[key]),
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    return sorted;
  }
  return value;
}

export function stableStringify(value: unknown): string {
  return `${JSON.stringify(sortKeys(value), null, 2)}\n`;
}

export function sha256Hex(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}
