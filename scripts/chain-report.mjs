#!/usr/bin/env node
/**
 * Consecutive-release chain report.
 * Reads committed snapshots under corpus/chains. Never starts a server.
 * Hop verdicts come from compareTools in dist/index.js after `npm run build`.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const chainsDir = join(root, "corpus", "chains");
const indexPath = join(chainsDir, "index.json");

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

function isSchemaPath(path) {
  return /\/(inputSchema|outputSchema)(\/|$)/.test(path);
}

function codes(findings) {
  const list = [...new Set(findings.map((finding) => finding.code))].sort();
  return list.length === 0 ? "—" : list.map((code) => `\`${code}\``).join(", ");
}

async function loadEngine() {
  const distIndex = join(root, "dist", "index.js");
  if (!existsSync(distIndex)) {
    throw new Error(
      "dist/index.js is missing. Run `npm run build`, then `node scripts/chain-report.mjs`. Hop verdicts are not computed from a stale or absent build.",
    );
  }
  const engine = await import(pathToFileURL(distIndex).href);
  if (typeof engine.compareTools !== "function") {
    throw new Error("dist/index.js does not export compareTools.");
  }
  if (typeof engine.loadCatalogFile !== "function") {
    throw new Error("dist/index.js does not export loadCatalogFile.");
  }
  return engine;
}

function hopRow(compareTools, loadCatalogFile, from, to) {
  const baseline = loadCatalogFile(join(chainsDir, from.file));
  const candidate = loadCatalogFile(join(chainsDir, to.file));
  const result = compareTools(baseline.tools, candidate.tools);
  const breaking = result.findings.filter((finding) => finding.severity === "breaking");
  const review = result.findings.filter((finding) => finding.severity === "review");
  const compatible = result.findings.filter((finding) => finding.severity === "compatible");
  const schemaBreaking = breaking.filter((finding) => isSchemaPath(finding.path));
  const certified = schemaBreaking.filter((finding) => finding.witnessCertified === true);
  return {
    hop: `${from.version} -> ${to.version}`,
    breaking: breaking.length,
    review: review.length,
    compatible: compatible.length,
    breakingCodes: codes(breaking),
    witnesses: `${certified.length} / ${schemaBreaking.length}`,
  };
}

async function main() {
  if (!existsSync(indexPath)) {
    throw new Error("corpus/chains/index.json is missing.");
  }
  const { compareTools, loadCatalogFile } = await loadEngine();
  const index = readJson(indexPath);
  const chains = Array.isArray(index.chains) ? index.chains : [];
  const skipped = Array.isArray(index.skipped) ? index.skipped : [];

  const lines = [];
  lines.push("# Consecutive-release chains");
  lines.push("");
  lines.push(`Captured at ${index.capturedAt ?? "unknown"}. Catalog-only \`compareTools\` counts. CLI \`compare\` also appends lockfile capture-context review findings.`);
  lines.push("");

  for (const chain of chains) {
    const snapshots = Array.isArray(chain.snapshots) ? chain.snapshots : [];
    lines.push(`## ${chain.id ?? chain.name}`);
    lines.push("");
    lines.push("| from -> to | breaking | review | compatible | breaking codes | certified witnesses |");
    lines.push("| --- | ---: | ---: | ---: | --- | --- |");
    for (let i = 0; i < snapshots.length - 1; i += 1) {
      const row = hopRow(compareTools, loadCatalogFile, snapshots[i], snapshots[i + 1]);
      lines.push(
        `| ${row.hop} | ${row.breaking} | ${row.review} | ${row.compatible} | ${row.breakingCodes} | ${row.witnesses} |`,
      );
    }
    lines.push("");
  }

  if (skipped.length > 0) {
    lines.push("## Skipped published versions");
    lines.push("");
    lines.push("| Package | Version | Reason |");
    lines.push("| --- | --- | --- |");
    for (const entry of skipped) {
      lines.push(`| \`${entry.name}\` | ${entry.version} | ${entry.skipped ?? entry.reason ?? ""} |`);
    }
    lines.push("");
  } else {
    lines.push("No published versions in these chains were skipped.");
    lines.push("");
  }

  process.stdout.write(lines.join("\n"));
}

await main();
