import { createHash } from "node:crypto";
export function sortKeys(value) {
    if (Array.isArray(value))
        return value.map(sortKeys);
    if (value && typeof value === "object") {
        const record = value;
        const sorted = {};
        for (const key of Object.keys(record).sort()) {
            sorted[key] = sortKeys(record[key]);
        }
        return sorted;
    }
    return value;
}
export function stableStringify(value) {
    return `${JSON.stringify(sortKeys(value), null, 2)}\n`;
}
export function sha256Hex(text) {
    return createHash("sha256").update(text, "utf8").digest("hex");
}
