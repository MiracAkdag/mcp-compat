#!/usr/bin/env node
/**
 * Public tools/list corpus report.
 * Reads committed snapshots. Never starts a server. Never calls a tool.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const corpusDir = join(root, "corpus");
const outPath = join(root, "docs", "corpus-report.md");

const ANNOTATIONS = new Set([
  "title",
  "description",
  "examples",
  "default",
  "$comment",
  "$schema",
  "$id",
  "deprecated",
  "readOnly",
  "writeOnly",
]);

const KNOWN = new Set([
  ...ANNOTATIONS,
  "type",
  "enum",
  "const",
  "format",
  "minimum",
  "maximum",
  "exclusiveMinimum",
  "exclusiveMaximum",
  "minLength",
  "maxLength",
  "pattern",
  "items",
  "prefixItems",
  "minItems",
  "maxItems",
  "properties",
  "required",
  "additionalProperties",
  "unevaluatedProperties",
  "propertyNames",
  "dependentRequired",
  "anyOf",
  "oneOf",
  "allOf",
  "not",
  "$ref",
  "$defs",
  "definitions",
  "if",
  "then",
  "else",
  "x-mcp-header",
]);

const LOCAL_DEF_REF = /^#\/(\$defs|definitions)\/([^/]+)$/;
const UNPROVEN = ["if", "then", "else", "$dynamicRef"];

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function walkSchema(schema, visit) {
  if (!schema || typeof schema !== "object") return;
  if (Array.isArray(schema)) {
    for (const item of schema) walkSchema(item, visit);
    return;
  }
  visit(schema);
  for (const key of ["properties", "patternProperties", "$defs", "definitions", "dependentSchemas"]) {
    const group = schema[key];
    if (!group || typeof group !== "object" || Array.isArray(group)) continue;
    for (const child of Object.values(group)) walkSchema(child, visit);
  }
  for (const key of [
    "items",
    "additionalProperties",
    "additionalItems",
    "contains",
    "propertyNames",
    "not",
    "if",
    "then",
    "else",
    "unevaluatedProperties",
    "unevaluatedItems",
  ]) {
    walkSchema(schema[key], visit);
  }
  for (const key of ["anyOf", "oneOf", "allOf", "prefixItems"]) {
    if (Array.isArray(schema[key])) {
      for (const child of schema[key]) walkSchema(child, visit);
    }
  }
}

function classifySchema(schema) {
  const reasons = new Set();
  if (schema === undefined) return reasons;
  walkSchema(schema, (node) => {
    for (const key of UNPROVEN) {
      if (key in node) reasons.add(key);
    }
    if (typeof node.$ref === "string" && !LOCAL_DEF_REF.test(node.$ref)) {
      reasons.add("remote-or-unresolvable-$ref");
    }
    for (const key of Object.keys(node)) {
      if (!KNOWN.has(key)) reasons.add(`unknown:${key}`);
    }
  });
  return reasons;
}

function inspectSnapshot(file, snapshot) {
  let schemas = 0;
  let unclassified = 0;
  const reasons = new Map();
  for (const tool of snapshot.tools ?? []) {
    for (const side of ["inputSchema", "outputSchema"]) {
      if (tool[side] === undefined) continue;
      schemas += 1;
      const found = classifySchema(tool[side]);
      if (found.size === 0) continue;
      unclassified += 1;
      for (const reason of found) reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
    }
  }
  return {
    file,
    era: snapshot.era,
    protocolVersion: snapshot.protocolVersion,
    toolCount: Array.isArray(snapshot.tools) ? snapshot.tools.length : 0,
    schemas,
    unclassified,
    reasons,
  };
}

function collectSnapshots() {
  const files = [];
  for (const name of readdirSync(corpusDir)) {
    if (name.endsWith(".json") && name !== "index.json") files.push(name);
  }
  const pairsDir = join(corpusDir, "pairs");
  if (existsSync(pairsDir)) {
    for (const name of readdirSync(pairsDir)) {
      if (name.endsWith(".json") && name !== "index.json") files.push(`pairs/${name}`);
    }
  }
  return files.sort();
}

function reasonSummary(reasons) {
  return [...reasons.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([reason, count]) => `${reason} (${count})`)
    .join(", ");
}

function main() {
  const index = readJson(join(corpusDir, "index.json"));
  const pairsIndexPath = join(corpusDir, "pairs", "index.json");
  const pairsIndex = existsSync(pairsIndexPath) ? readJson(pairsIndexPath) : { pairs: [], skipped: [] };
  const snapshots = collectSnapshots().map((file) => inspectSnapshot(file, readJson(join(corpusDir, file))));

  const capturedPins = (index.servers ?? []).filter((server) => server.file && !server.skipped);
  const skippedPins = (index.servers ?? []).filter((server) => server.skipped && !server.file);
  const capturedPairs = (pairsIndex.snapshots ?? []).filter((entry) => entry.file);
  const skippedPairs = [...(pairsIndex.skipped ?? []), ...(index.skipped ?? [])];

  const totalTools = snapshots.reduce((sum, row) => sum + row.toolCount, 0);
  const totalSchemas = snapshots.reduce((sum, row) => sum + row.schemas, 0);
  const totalUnclassified = snapshots.reduce((sum, row) => sum + row.unclassified, 0);
  const modern = snapshots.filter((row) => row.era === "modern").length;
  const legacy = snapshots.filter((row) => row.era === "legacy").length;

  const lines = [];
  lines.push("# Public tools/list corpus report");
  lines.push("");
  lines.push(
    `${snapshots.length} committed snapshots, ${totalTools} tools, ${totalUnclassified} unclassified schemas out of ${totalSchemas} declared schemas. Pin capture date ${index.capturedAt}. Pair capture date ${pairsIndex.capturedAt ?? "n/a"}.`,
  );
  lines.push("");
  lines.push(
    "A schema is unclassified when it uses `$dynamicRef`, a `$ref` that is not a same-document `#/$defs` or `#/definitions` pointer, `if` / `then` / `else` whose condition is not proven identical across a later compare, or a keyword outside the compatibility subset. Unclassified does not mean the catalog is invalid. It means a later compare of that schema can stay `review`.",
  );
  lines.push("");
  lines.push("Capture lists `tools/list` only. It does not call tools. Official and third-party registry sites are not scraped.");
  lines.push("");
  lines.push(`Eras in this report: ${modern} modern, ${legacy} legacy.`);
  lines.push("");
  lines.push("## Current pins");
  lines.push("");
  lines.push("| Snapshot | Tools | Era | Protocol | Unclassified schemas |");
  lines.push("| --- | --- | --- | --- | --- |");
  for (const server of capturedPins) {
    const row = snapshots.find((item) => item.file === server.file);
    lines.push(
      `| \`${server.file}\` | ${server.toolCount} | ${server.era} | ${server.protocolVersion} | ${row?.unclassified ?? "?"} / ${row?.schemas ?? "?"} |`,
    );
  }
  lines.push("");
  lines.push("## Historical pairs");
  lines.push("");
  lines.push("| Snapshot | Tools | Era | Protocol | Unclassified schemas |");
  lines.push("| --- | --- | --- | --- | --- |");
  for (const entry of capturedPairs) {
    const row = snapshots.find((item) => item.file === entry.file);
    lines.push(
      `| \`${entry.file}\` | ${entry.toolCount} | ${entry.era} | ${entry.protocolVersion} | ${row?.unclassified ?? "?"} / ${row?.schemas ?? "?"} |`,
    );
  }
  lines.push("");
  lines.push("## Unclassified reasons");
  lines.push("");
  const withReasons = snapshots.filter((row) => row.unclassified > 0);
  if (withReasons.length === 0) {
    lines.push("No committed snapshot declared an unclassified schema.");
  } else {
    lines.push("| Snapshot | Reasons |");
    lines.push("| --- | --- |");
    for (const row of withReasons) {
      lines.push(`| \`${row.file}\` | ${reasonSummary(row.reasons)} |`);
    }
  }
  lines.push("");
  lines.push("## Skipped captures");
  lines.push("");
  const skipped = [];
  const seenSkip = new Set();
  for (const entry of [...skippedPins, ...skippedPairs]) {
    const key = `${entry.name}@${entry.version ?? ""}`;
    if (seenSkip.has(key)) continue;
    seenSkip.add(key);
    skipped.push(entry);
  }
  if (skipped.length === 0) {
    lines.push("No skip records.");
  } else {
    lines.push("| Package | Version | Reason |");
    lines.push("| --- | --- | --- |");
    for (const entry of skipped) {
      lines.push(`| \`${entry.name}\` | ${entry.version ?? ""} | ${entry.skipped} |`);
    }
  }
  lines.push("");
  lines.push("Known breaking pairs and the search pages that use them are listed in [../corpus/README.md](../corpus/README.md).");
  lines.push("");

  writeFileSync(outPath, `${lines.join("\n")}\n`, "utf8");
  process.stderr.write(
    `Wrote ${outPath} (${snapshots.length} snapshots, ${totalUnclassified} unclassified schemas).\n`,
  );
}

main();
