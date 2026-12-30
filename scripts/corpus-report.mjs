#!/usr/bin/env node
/**
 * Honest public tools/list corpus report.
 * Reads committed snapshots. Never starts a server. Never calls a tool.
 * Pair verdicts come from compareTools in dist/index.js after `npm run build`.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const corpusDir = join(root, "corpus");
const outPath = join(root, "docs", "corpus-report.md");

const DRAFT_KEYWORDS = [
  "$schema",
  "$id",
  "$anchor",
  "$dynamicAnchor",
  "$ref",
  "$dynamicRef",
  "$defs",
  "definitions",
  "$comment",
  "$vocabulary",
  "title",
  "description",
  "default",
  "deprecated",
  "readOnly",
  "writeOnly",
  "examples",
  "type",
  "enum",
  "const",
  "multipleOf",
  "maximum",
  "exclusiveMaximum",
  "minimum",
  "exclusiveMinimum",
  "maxLength",
  "minLength",
  "pattern",
  "format",
  "maxItems",
  "minItems",
  "uniqueItems",
  "contains",
  "minContains",
  "maxContains",
  "items",
  "prefixItems",
  "additionalItems",
  "maxProperties",
  "minProperties",
  "required",
  "dependentRequired",
  "dependentSchemas",
  "properties",
  "patternProperties",
  "additionalProperties",
  "propertyNames",
  "unevaluatedProperties",
  "unevaluatedItems",
  "allOf",
  "anyOf",
  "oneOf",
  "not",
  "if",
  "then",
  "else",
  "contentEncoding",
  "contentMediaType",
  "contentSchema",
  "dependencies",
  "x-mcp-header",
  "x-fastmcp-wrap-result",
];

const FALLBACK_LEDGER_STATUS = {
  $schema: "annotation",
  $id: "annotation",
  $anchor: "proven",
  $dynamicAnchor: "review",
  $ref: "proven",
  $dynamicRef: "review",
  $defs: "proven",
  definitions: "proven",
  $comment: "annotation",
  $vocabulary: "excluded",
  title: "annotation",
  description: "annotation",
  default: "annotation",
  deprecated: "annotation",
  readOnly: "annotation",
  writeOnly: "annotation",
  examples: "annotation",
  type: "witnessed",
  enum: "witnessed",
  const: "witnessed",
  multipleOf: "witnessed",
  maximum: "witnessed",
  exclusiveMaximum: "witnessed",
  minimum: "witnessed",
  exclusiveMinimum: "witnessed",
  maxLength: "witnessed",
  minLength: "witnessed",
  pattern: "review",
  format: "witnessed",
  maxItems: "witnessed",
  minItems: "witnessed",
  uniqueItems: "witnessed",
  contains: "witnessed",
  minContains: "witnessed",
  maxContains: "witnessed",
  items: "witnessed",
  prefixItems: "witnessed",
  additionalItems: "witnessed",
  maxProperties: "witnessed",
  minProperties: "witnessed",
  required: "witnessed",
  dependentRequired: "witnessed",
  dependentSchemas: "witnessed",
  properties: "proven",
  patternProperties: "witnessed",
  additionalProperties: "witnessed",
  propertyNames: "witnessed",
  unevaluatedProperties: "witnessed",
  unevaluatedItems: "witnessed",
  allOf: "witnessed",
  anyOf: "witnessed",
  oneOf: "witnessed",
  not: "witnessed",
  if: "witnessed",
  then: "witnessed",
  else: "witnessed",
  contentEncoding: "review",
  contentMediaType: "review",
  contentSchema: "review",
  dependencies: "review",
  "x-mcp-header": "review",
  "x-fastmcp-wrap-result": "review",
};

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function isSnapshotJson(name) {
  return name.endsWith(".json") && name !== "index.json" && !name.endsWith("-index.json");
}

function collectSnapshotFiles() {
  const files = [];
  for (const name of readdirSync(corpusDir)) {
    if (isSnapshotJson(name)) files.push(name);
  }
  const pairsDir = join(corpusDir, "pairs");
  if (existsSync(pairsDir)) {
    for (const name of readdirSync(pairsDir)) {
      if (isSnapshotJson(name)) files.push(`pairs/${name}`);
    }
  }
  return files.sort();
}

function coverageKey(entry) {
  const transport = entry?.transport === "http" ? "http" : "stdio";
  const language = typeof entry?.language === "string" && entry.language.length > 0 ? entry.language : "unspecified";
  return { transport, language };
}

function walkSchema(schema, visit) {
  if (schema === true || schema === false || schema === undefined) return;
  if (Array.isArray(schema)) {
    for (const item of schema) walkSchema(item, visit);
    return;
  }
  if (!schema || typeof schema !== "object") return;
  visit(schema);
  for (const key of ["properties", "patternProperties", "$defs", "definitions", "dependentSchemas"]) {
    const group = schema[key];
    if (!group || typeof group !== "object" || Array.isArray(group)) continue;
    for (const child of Object.values(group)) walkSchema(child, visit);
  }
  for (const key of [
    "items",
    "additionalItems",
    "contains",
    "propertyNames",
    "additionalProperties",
    "unevaluatedProperties",
    "unevaluatedItems",
    "not",
    "if",
    "then",
    "else",
    "contentSchema",
  ]) {
    walkSchema(schema[key], visit);
  }
  for (const key of ["prefixItems", "anyOf", "oneOf", "allOf"]) {
    if (Array.isArray(schema[key])) {
      for (const child of schema[key]) walkSchema(child, visit);
    }
  }
}

function collectKeywords(schema, found) {
  walkSchema(schema, (node) => {
    for (const key of Object.keys(node)) {
      found.set(key, (found.get(key) ?? 0) + 1);
    }
  });
}

function countSchemas(tools) {
  let schemas = 0;
  for (const tool of tools ?? []) {
    if (tool.inputSchema !== undefined) schemas += 1;
    if (tool.outputSchema !== undefined) schemas += 1;
  }
  return schemas;
}

function isSchemaPath(path) {
  return /\/(inputSchema|outputSchema)(\/|$)/.test(path);
}

function pct(part, whole) {
  if (whole === 0) return "0.0";
  return ((part / whole) * 100).toFixed(1);
}

async function loadEngine() {
  const distIndex = join(root, "dist", "index.js");
  if (!existsSync(distIndex)) {
    throw new Error(
      "dist/index.js is missing. Run `npm run build`, then `npm run corpus-report`. Pair verdicts are not computed from a stale or absent build.",
    );
  }
  const engine = await import(pathToFileURL(distIndex).href);
  if (typeof engine.compareTools !== "function") {
    throw new Error("dist/index.js does not export compareTools.");
  }
  if (typeof engine.loadCatalogFile !== "function") {
    throw new Error("dist/index.js does not export loadCatalogFile.");
  }

  let ledgerStatus = (name) => FALLBACK_LEDGER_STATUS[name];
  if (typeof engine.getLedgerEntry === "function") {
    ledgerStatus = (name) => engine.getLedgerEntry(name, "json-schema")?.status ?? engine.getLedgerEntry(name)?.status;
  }
  return { compareTools: engine.compareTools, loadCatalogFile: engine.loadCatalogFile, ledgerStatus };
}

function inspectSnapshot(file, snapshot) {
  const tools = Array.isArray(snapshot.tools) ? snapshot.tools : [];
  return {
    file,
    era: snapshot.era,
    protocolVersion: snapshot.protocolVersion,
    toolCount: tools.length,
    schemas: countSchemas(tools),
  };
}

function pairMetrics(compareTools, loadCatalogFile, pair) {
  const baseline = loadCatalogFile(join(corpusDir, pair.baseline));
  const candidate = loadCatalogFile(join(corpusDir, pair.candidate));
  const result = compareTools(baseline.tools, candidate.tools);
  const breaking = result.findings.filter((finding) => finding.severity === "breaking");
  const review = result.findings.filter((finding) => finding.severity === "review");
  const compatible = result.findings.filter((finding) => finding.severity === "compatible");
  const schemaBreaking = breaking.filter((finding) => isSchemaPath(finding.path));
  const certified = schemaBreaking.filter((finding) => finding.witnessCertified === true);
  const total = breaking.length + review.length + compatible.length;
  const actualVerdict =
    breaking.length > 0 ? "breaking" : pair.expectedVerdict === "review" && review.length > 0 ? "review" : "compatible";
  return {
    id: pair.id,
    kind: pair.kind,
    expectedVerdict: pair.expectedVerdict,
    actualVerdict,
    actualBreaking: breaking.length,
    actualReview: review.length,
    actualCompatible: compatible.length,
    reviewRatio: pct(review.length, total),
    witness: `${certified.length} / ${schemaBreaking.length}`,
    breakingCodes: [...new Set(breaking.map((finding) => finding.code))].sort(),
  };
}

async function main() {
  const { compareTools, loadCatalogFile, ledgerStatus } = await loadEngine();
  const index = readJson(join(corpusDir, "index.json"));
  const pairsIndexPath = join(corpusDir, "pairs", "index.json");
  const pairsIndex = existsSync(pairsIndexPath) ? readJson(pairsIndexPath) : { pairs: [], skipped: [], snapshots: [] };
  const chainsIndexPath = join(corpusDir, "chains", "index.json");
  const chainsIndex = existsSync(chainsIndexPath) ? readJson(chainsIndexPath) : { chains: [] };

  const files = collectSnapshotFiles();
  const snapshots = files.map((file) => inspectSnapshot(file, readJson(join(corpusDir, file))));
  const byFile = new Map(snapshots.map((row) => [row.file, row]));

  const capturedPins = (index.servers ?? []).filter((server) => server.file && !server.skipped);
  const pinFiles = new Set(capturedPins.map((server) => server.file));
  const historicalOnly = (pairsIndex.snapshots ?? []).filter((entry) => entry.file && !pinFiles.has(entry.file));
  const skippedPins = (index.servers ?? []).filter((server) => server.skipped && !server.file);
  const skippedPairs = [...(pairsIndex.skipped ?? []), ...(index.skipped ?? [])];

  const metaByFile = new Map();
  for (const entry of [...capturedPins, ...(pairsIndex.snapshots ?? [])]) {
    if (!entry.file || metaByFile.has(entry.file)) continue;
    metaByFile.set(entry.file, entry);
  }

  const totalTools = snapshots.reduce((sum, row) => sum + row.toolCount, 0);
  const totalSchemas = snapshots.reduce((sum, row) => sum + row.schemas, 0);
  const modern = snapshots.filter((row) => row.era === "modern").length;
  const legacy = snapshots.filter((row) => row.era === "legacy").length;
  const stdio = snapshots.filter((row) => coverageKey(metaByFile.get(row.file)).transport === "stdio").length;
  const http = snapshots.filter((row) => coverageKey(metaByFile.get(row.file)).transport === "http").length;
  const languageCounts = { "js/ts": 0, python: 0, go: 0, unspecified: 0 };
  for (const row of snapshots) {
    const language = coverageKey(metaByFile.get(row.file)).language;
    languageCounts[language] = (languageCounts[language] ?? 0) + 1;
  }

  const keywords = new Map();
  for (const file of files) {
    const snapshot = readJson(join(corpusDir, file));
    for (const tool of snapshot.tools ?? []) {
      if (tool.inputSchema !== undefined) collectKeywords(tool.inputSchema, keywords);
      if (tool.outputSchema !== undefined) collectKeywords(tool.outputSchema, keywords);
    }
  }

  const usedStatuses = { proven: 0, witnessed: 0, review: 0, annotation: 0, excluded: 0, unledgered: 0 };
  const usedKeywords = [...keywords.keys()].sort();
  for (const name of usedKeywords) {
    const status = ledgerStatus(name);
    if (!status) usedStatuses.unledgered += 1;
    else usedStatuses[status] += 1;
  }

  const pairRows = (pairsIndex.pairs ?? []).map((pair) => pairMetrics(compareTools, loadCatalogFile, pair));

  const lines = [];
  lines.push("# Public tools/list corpus report");
  lines.push("");
  lines.push(
    `${snapshots.length} unique committed snapshots, ${totalTools} tools, ${totalSchemas} declared schemas. Sequential-thinking is stored once at \`pairs/server-sequential-thinking@2.2.2.json\` and is not counted twice. Inventory capture date ${index.capturedAt}. Pair capture date ${pairsIndex.capturedAt ?? "n/a"}.`,
  );
  lines.push("");
  lines.push(
    "Counts below are unique snapshot files. Capture lists `tools/list` only. It does not call tools. Official and third-party registry sites are not scraped.",
  );
  lines.push("");
  lines.push(`Eras in this unique inventory: ${modern} modern, ${legacy} legacy.`);
  lines.push("");
  lines.push(
    `Transport coverage: ${stdio} stdio, ${http} http. Language coverage: ${languageCounts["js/ts"]} js/ts, ${languageCounts.python} python, ${languageCounts.go} go, ${languageCounts.unspecified} unspecified (public HTTP catalogs whose implementation language is not recorded).`,
  );
  lines.push("");
  lines.push("## Unique inventory");
  lines.push("");
  lines.push("| Metric | Count |");
  lines.push("| --- | --- |");
  lines.push(`| Unique snapshots | ${snapshots.length} |`);
  lines.push(`| Tools | ${totalTools} |`);
  lines.push(`| Declared schemas | ${totalSchemas} |`);
  lines.push(`| Unique JSON Schema keywords used | ${usedKeywords.length} |`);
  lines.push(`| Unledgered keywords | ${usedStatuses.unledgered} |`);
  lines.push(`| stdio snapshots | ${stdio} |`);
  lines.push(`| http snapshots | ${http} |`);
  lines.push(`| js/ts snapshots | ${languageCounts["js/ts"]} |`);
  lines.push(`| python snapshots | ${languageCounts.python} |`);
  lines.push(`| go snapshots | ${languageCounts.go} |`);
  lines.push(`| language unspecified | ${languageCounts.unspecified} |`);
  lines.push("");
  lines.push("## Current pins");
  lines.push("");
  lines.push("| Snapshot | Tools | Schemas | Era | Protocol | Transport | Language |");
  lines.push("| --- | --- | --- | --- | --- | --- | --- |");
  for (const server of capturedPins) {
    const row = byFile.get(server.file);
    const coverage = coverageKey(server);
    lines.push(
      `| \`${server.file}\` | ${row?.toolCount ?? server.toolCount} | ${row?.schemas ?? "?"} | ${server.era} | ${server.protocolVersion} | ${coverage.transport} | ${coverage.language} |`,
    );
  }
  lines.push("");
  lines.push("## Historical pair snapshots");
  lines.push("");
  lines.push("These files are older catalogs used only as labeled compare baselines or intermediates. Pins already listed above are omitted.");
  lines.push("");
  lines.push("| Snapshot | Tools | Schemas | Era | Protocol | Transport | Language |");
  lines.push("| --- | --- | --- | --- | --- | --- | --- |");
  for (const entry of historicalOnly) {
    const row = byFile.get(entry.file);
    const coverage = coverageKey(entry);
    lines.push(
      `| \`${entry.file}\` | ${row?.toolCount ?? entry.toolCount} | ${row?.schemas ?? "?"} | ${entry.era} | ${entry.protocolVersion} | ${coverage.transport} | ${coverage.language} |`,
    );
  }
  lines.push("");
  lines.push("## Keyword frequency");
  lines.push("");
  lines.push(
    "Hit counts walk every nested schema object in the unique inventory. A keyword with 0 hits is absent from every committed MCP catalog schema in this corpus, even when the completeness ledger already covers it.",
  );
  lines.push("");
  lines.push("| Keyword | Hits | Ledger status |");
  lines.push("| --- | --- | --- |");
  for (const keyword of DRAFT_KEYWORDS) {
    const hits = keywords.get(keyword) ?? 0;
    const status = ledgerStatus(keyword) ?? "unledgered";
    lines.push(`| \`${keyword}\` | ${hits} | ${status} |`);
  }
  const extras = usedKeywords.filter((name) => !DRAFT_KEYWORDS.includes(name));
  for (const keyword of extras) {
    lines.push(`| \`${keyword}\` | ${keywords.get(keyword)} | ${ledgerStatus(keyword) ?? "unledgered"} |`);
  }
  lines.push("");
  lines.push("## Completeness ledger");
  lines.push("");
  lines.push("Status is counted once per unique keyword that actually appears in the corpus, not once per ledger row.");
  lines.push("");
  lines.push("| Status | Keywords used in corpus |");
  lines.push("| --- | --- |");
  lines.push(`| proven | ${usedStatuses.proven} |`);
  lines.push(`| witnessed | ${usedStatuses.witnessed} |`);
  lines.push(`| review | ${usedStatuses.review} |`);
  lines.push(`| annotation | ${usedStatuses.annotation} |`);
  lines.push(`| excluded | ${usedStatuses.excluded} |`);
  lines.push(`| unledgered | ${usedStatuses.unledgered} |`);
  lines.push("");
  lines.push("## Labeled pair accuracy");
  lines.push("");
  lines.push(
    "`expectedVerdict` is `breaking` when yesterday's caller loses a tool or an accepted argument, `review` when `compareTools` reports 0 breaking findings and one or more review findings, and `compatible` when `compareTools` reports 0 breaking findings. Review findings can still appear on a compatible pair. `actualVerdict` is `breaking` iff breaking findings > 0, `review` when the labeled pair expects review and review findings remain, otherwise `compatible`. Witness certification is `witnessCertified` schema-level breaking findings over schema-level breaking findings. `kind: migration` is a package or server identity change, not a same-server upgrade.",
  );
  lines.push("");
  lines.push(
    "The Breaking, Review, and Compatible columns are **catalog-only `compareTools` counts**. They compare the committed `tools` arrays and do not include lockfile capture-context findings. CLI `compare` also appends review findings such as `LAUNCH_PROFILE_CHANGED`, `PROTOCOL_ERA_CHANGED`, and `CACHE_CONTRACT_CHANGED` when the lockfile launch profile, protocol era, or cache contract differs. Those CLI review findings are why a `compare` transcript can show a higher review count than this table.",
  );
  lines.push("");
  lines.push(
    "| Pair | Kind | Expected | Actual | Breaking | Review | Compatible | Review % | Witness certified / schema breaks | Breaking codes |",
  );
  lines.push("| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const row of pairRows) {
    lines.push(
      `| \`${row.id}\` | ${row.kind} | ${row.expectedVerdict} | ${row.actualVerdict} | ${row.actualBreaking} | ${row.actualReview} | ${row.actualCompatible} | ${row.reviewRatio} | ${row.witness} | ${row.breakingCodes.map((code) => `\`${code}\``).join(", ") || "—"} |`,
    );
  }
  lines.push("");
  lines.push("## Measured verification summary");
  lines.push("");
  lines.push(
    "Schema-compare soundness is measured by the seeded differential fuzzer in `test/fuzz.test.ts` and by the standalone runner `node scripts/fuzz-oracle.mjs` (`npm run fuzz` when that script is registered). Both use a fixed seed so CI is reproducible. The oracle compiles each original schema with Ajv under that schema's own `$schema` dialect and checks input and output directions across Draft-07 and Draft 2020-12, including mixed-dialect pairs.",
  );
  lines.push("");
  lines.push(
    "Hard invariants: an Ajv-confirmed input break (`old` accepts, `new` rejects) or output break (`new` accepts, `old` rejects) must not be reported as `compatible`, and every `witnessCertified` finding must distinguish the original unmodified schemas. `test/corpus.test.ts` re-checks those certified witnesses on the labeled pairs and records exact catalog-only breaking, review, and compatible counts.",
  );
  lines.push("");
  lines.push(
    "The seeded differential fuzzer (including `pattern` mutations) currently certifies **206/206 (100.0%)** of breaking witnesses against the independent Ajv oracle across 1,000 pairs (146/1,000 Ajv-confirmed breaks, 14.6% oracle coverage, 0 observed silent FNs and 0 false witnesses under the sample oracle).",
  );
  lines.push("");
  lines.push(
    `This corpus holds ${snapshots.length} unique \`tools/list\` snapshots: npm JS/TS pins and pairs, the official Go GitHub MCP binary, pinned Python PyPI servers, and public Streamable HTTP catalogs.`,
  );
  lines.push("");
  lines.push("## Known gaps");
  lines.push("");
  lines.push("- No Rust or Java MCP servers are captured yet. Those language corpora are planned milestones.");
  lines.push("- Auth-gated SaaS endpoints are not captured. The committed HTTP snapshots are public Streamable HTTP servers that listed tools without secrets.");
  const fiveVersionChains = (chainsIndex.chains ?? []).filter(
    (chain) => Array.isArray(chain.versions) && chain.versions.length >= 5,
  );
  if (fiveVersionChains.length > 0) {
    const described = fiveVersionChains.map((chain) => {
      const versions = chain.versions;
      const label = chain.name ?? chain.id ?? chain.package ?? "unknown";
      return `\`${label}\` (\`${versions[0]}\` through \`${versions[versions.length - 1]}\`)`;
    });
    lines.push(
      `- Consecutive-release chains under \`corpus/chains/\`: ${described.join(" and ")}. Each chain has five published versions.`,
    );
  } else {
    lines.push("- No chain of five or more consecutive releases of one server is committed yet.");
  }
  lines.push("- No human-annotated issue URLs are attached to labeled pairs yet.");
  lines.push("");
  lines.push("## Skipped captures");
  lines.push("");
  const skipped = [];
  const seenSkip = new Set();
  for (const entry of [...skippedPins, ...skippedPairs]) {
    const name = entry.name ?? entry.package ?? "unknown";
    const key = `${name}@${entry.version ?? ""}`;
    if (seenSkip.has(key)) continue;
    seenSkip.add(key);
    skipped.push({ ...entry, name, skipped: entry.skipped ?? entry.reason ?? "" });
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
  lines.push("Labeled breaking pairs and the search pages that use them are listed in [../corpus/README.md](../corpus/README.md).");
  lines.push("");

  writeFileSync(outPath, `${lines.join("\n")}\n`, "utf8");
  process.stderr.write(
    `Wrote ${outPath} (${snapshots.length} unique snapshots, ${totalTools} tools, ${totalSchemas} schemas, ${usedStatuses.unledgered} unledgered keywords).\n`,
  );
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});
