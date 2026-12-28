import type { CompareResult, Finding, Severity, WaiverEntry, WaivedFinding } from "./types.js";

const DEFAULT_SARIF_ARTIFACT = "mcp-tools.json";
const REPORT_SCHEMA_VERSION = "mcp-catalog-compat.report.v1";
const WITNESS_CHAR_CAP = 240;

export function formatText(result: CompareResult): string {
  const breaking = count(result.findings, "breaking");
  const review = count(result.findings, "review");
  const compatible = count(result.findings, "compatible");
  const waived = result.waived ?? [];
  const expiredWaivers = result.expiredWaivers ?? [];
  const summaryParts = [`${breaking} breaking`, `${review} review`, `${compatible} compatible`];
  if (waived.length > 0) summaryParts.push(`${waived.length} waived`);

  const lines = [
    `mcp-catalog-compat  ${result.baselineTools} baseline tools, ${result.candidateTools} candidate tools`,
    summaryParts.join(", "),
  ];

  if (expiredWaivers.length > 0) {
    lines.push(`expired waivers: ${expiredWaivers.length}`);
  }

  lines.push("");

  const ordered = [...result.findings].sort(bySeverity);
  if (ordered.length === 0) {
    lines.push("No differences.");
  } else {
    for (const finding of ordered) {
      appendTextFinding(lines, finding);
    }
  }

  if (waived.length > 0) {
    lines.push("");
    lines.push("Waived:");
    for (const entry of waived) {
      const owner = entry.waiver.owner;
      appendTextFinding(lines, entry.finding, owner ? ` waivedBy ${owner}` : "");
    }
  }

  if (expiredWaivers.length > 0) {
    lines.push("");
    lines.push("Expired waivers:");
    for (const waiver of expiredWaivers) {
      lines.push(`  ${formatWaiverSummary(waiver)}`);
    }
  }

  return lines.join("\n");
}

export function formatJson(result: CompareResult): string {
  const summary: {
    breaking: number;
    review: number;
    compatible: number;
    waived: number;
    expiredWaivers: number;
  } = {
    breaking: count(result.findings, "breaking"),
    review: count(result.findings, "review"),
    compatible: count(result.findings, "compatible"),
    waived: result.waived?.length ?? 0,
    expiredWaivers: result.expiredWaivers?.length ?? 0,
  };

  const payload: {
    schemaVersion: typeof REPORT_SCHEMA_VERSION;
    baselineTools: number;
    candidateTools: number;
    summary: typeof summary;
    findings: Finding[];
    waived?: WaivedFinding[];
    expiredWaivers?: WaiverEntry[];
  } = {
    schemaVersion: REPORT_SCHEMA_VERSION,
    baselineTools: result.baselineTools,
    candidateTools: result.candidateTools,
    summary,
    findings: result.findings,
  };
  if (result.waived !== undefined) payload.waived = result.waived;
  if (result.expiredWaivers !== undefined) payload.expiredWaivers = result.expiredWaivers;

  return `${JSON.stringify(payload, null, 2)}\n`;
}

export function formatMarkdown(result: CompareResult): string {
  const breaking = count(result.findings, "breaking");
  const review = count(result.findings, "review");
  const compatible = count(result.findings, "compatible");
  const waived = result.waived ?? [];
  const expiredWaivers = result.expiredWaivers ?? [];
  const summaryParts = [`${breaking} breaking`, `${review} review`, `${compatible} compatible`];
  if (waived.length > 0) summaryParts.push(`${waived.length} waived`);

  const lines = [
    `**mcp-catalog-compat** — ${result.baselineTools} baseline tools, ${result.candidateTools} candidate tools`,
    "",
    summaryParts.join(", "),
    "",
  ];

  if (expiredWaivers.length > 0) {
    lines.push(`Expired waivers: ${expiredWaivers.length}`);
    lines.push("");
  }

  const ordered = [...result.findings].sort(bySeverity);
  if (ordered.length === 0) {
    lines.push("No differences.");
  } else {
    lines.push("| Severity | Code | Tool | Path | Message | Fix | Witness |");
    lines.push("| --- | --- | --- | --- | --- | --- | --- |");
    for (const finding of ordered) {
      lines.push(markdownFindingRow(finding));
    }

    const witnessed = ordered.filter(
      (finding) => finding.severity === "breaking" && finding.witness !== undefined && finding.witnessCertified === true,
    );
    if (witnessed.length > 0) {
      lines.push("");
      lines.push("### Witness payloads");
      lines.push("");
      for (const finding of witnessed) {
        const label = [finding.code, finding.tool, finding.path].filter(Boolean).join(" ");
        lines.push(`**${markdownCell(label)}**`);
        lines.push("");
        lines.push("```json");
        lines.push(escapeMarkdownFence(witnessJson(finding.witness)));
        lines.push("```");
        lines.push("");
      }
    }
  }

  if (waived.length > 0) {
    lines.push("");
    lines.push("<details>");
    lines.push(`<summary>Waived findings (${waived.length})</summary>`);
    lines.push("");
    lines.push("| Severity | Code | Tool | Path | Message | Waiver |");
    lines.push("| --- | --- | --- | --- | --- | --- |");
    for (const entry of waived) {
      const finding = entry.finding;
      lines.push(
        `| ${markdownCell(finding.severity)} | ${markdownCell(finding.code)} | ${markdownCell(finding.tool ?? "")} | ${markdownCell(finding.path)} | ${markdownCell(finding.message)} | ${markdownCell(formatWaiverSummary(entry.waiver))} |`,
      );
    }
    lines.push("");
    lines.push("</details>");
  }

  return lines.join("\n");
}

export function formatSarif(result: CompareResult, baselinePath?: string): string {
  const artifact = artifactUri(baselinePath && baselinePath.length > 0 ? baselinePath : DEFAULT_SARIF_ARTIFACT);
  const ordered = [...result.findings].sort(bySeverity);
  const rules = sarifRules(ordered);
  const document = {
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    version: "2.1.0",
    runs: [
      {
        tool: {
          driver: {
            name: "mcp-catalog-compat",
            informationUri: "https://github.com/MiracAkdag/mcp-compat",
            rules,
          },
        },
        results: ordered.map((finding) => sarifResult(finding, artifact)),
      },
    ],
  };

  return `${JSON.stringify(document, null, 2)}\n`;
}

function appendTextFinding(lines: string[], finding: Finding, suffix = ""): void {
  const tool = finding.tool ? ` ${finding.tool}` : "";
  lines.push(`${finding.severity.toUpperCase()} ${finding.code}${tool} ${finding.path}${suffix}`);
  lines.push(`  ${finding.message}`);
  const witnessLine = formatWitnessLine(finding);
  if (witnessLine) lines.push(witnessLine);
  if (finding.proof) lines.push(`  proof: ${finding.proof}`);
  if (finding.fix) lines.push(`  fix: ${finding.fix}`);
}

function formatWitnessLine(finding: Finding): string | undefined {
  if (finding.witness === undefined) return undefined;
  const json = capText(witnessJson(finding.witness), WITNESS_CHAR_CAP);
  const label = finding.witnessCertified === true ? "witness (certified)" : "witness";
  return `  ${label}: ${json}`;
}

function markdownFindingRow(finding: Finding): string {
  const witness =
    finding.witness === undefined ? "" : markdownCell(capText(witnessJson(finding.witness), WITNESS_CHAR_CAP));
  return `| ${markdownCell(finding.severity)} | ${markdownCell(finding.code)} | ${markdownCell(finding.tool ?? "")} | ${markdownCell(finding.path)} | ${markdownCell(finding.message)} | ${markdownCell(finding.fix ?? "")} | ${witness} |`;
}

function formatWaiverSummary(waiver: WaiverEntry): string {
  const parts = [waiver.rule];
  if (waiver.tool) parts.push(waiver.tool);
  if (waiver.path) parts.push(waiver.path);
  parts.push(`owner=${waiver.owner}`, `expires=${waiver.expires}`, waiver.reason);
  return parts.join(" ");
}

function witnessJson(value: unknown): string {
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

function capText(value: string, max: number): string {
  if (value.length <= max) return value;
  return `${value.slice(0, max - 1)}…`;
}

function count(findings: Finding[], severity: Severity): number {
  return findings.filter((finding) => finding.severity === severity).length;
}

function bySeverity(a: Finding, b: Finding): number {
  return rank(a.severity) - rank(b.severity);
}

function rank(severity: Severity): number {
  if (severity === "breaking") return 0;
  if (severity === "review") return 1;
  return 2;
}

function markdownCell(value: string): string {
  return value
    .replaceAll("\\", "\\\\")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("|", "\\|")
    .replaceAll("[", "\\[")
    .replaceAll("]", "\\]")
    .replaceAll("`", "\\`")
    .replaceAll("@", "@\u200b")
    .replaceAll("\r\n", " ")
    .replaceAll("\n", " ")
    .replaceAll("\r", " ");
}

function escapeMarkdownFence(value: string): string {
  return value.replaceAll("```", "'''");
}

function artifactUri(path: string): string {
  return path.replaceAll("\\", "/");
}

function sarifLevel(severity: Severity): "error" | "warning" | "note" {
  if (severity === "breaking") return "error";
  if (severity === "review") return "warning";
  return "note";
}

function sarifRules(findings: Finding[]): Array<{
  id: string;
  shortDescription: { text: string };
  defaultConfiguration: { level: "error" | "warning" | "note" };
}> {
  const byId = new Map<string, Finding>();
  for (const finding of findings) {
    if (!byId.has(finding.code)) byId.set(finding.code, finding);
  }

  return [...byId.values()]
    .sort((a, b) => a.code.localeCompare(b.code))
    .map((finding) => ({
      id: finding.code,
      shortDescription: { text: finding.code },
      defaultConfiguration: { level: sarifLevel(finding.severity) },
    }));
}

function sarifResult(
  finding: Finding,
  artifact: string,
): {
  ruleId: string;
  level: "error" | "warning" | "note";
  message: { text: string };
  locations: Array<{
    physicalLocation: { artifactLocation: { uri: string } };
    logicalLocations: Array<{ fullyQualifiedName: string; kind: string }>;
  }>;
  properties: Record<string, unknown>;
} {
  const locationName = finding.tool ? `${finding.tool} ${finding.path}` : finding.path;
  const properties: Record<string, unknown> = {
    severity: finding.severity,
    path: finding.path,
  };
  if (finding.tool !== undefined) properties.tool = finding.tool;
  if (finding.fix !== undefined) properties.fix = finding.fix;
  if (finding.witness !== undefined) properties.witness = finding.witness;
  if (finding.witnessCertified !== undefined) properties.witnessCertified = finding.witnessCertified;
  if (finding.witnessDirection !== undefined) properties.witnessDirection = finding.witnessDirection;
  if (finding.proof !== undefined) properties.proof = finding.proof;
  if (finding.dialect !== undefined) properties.dialect = finding.dialect;
  if (finding.waivedBy !== undefined) properties.waivedBy = finding.waivedBy;

  return {
    ruleId: finding.code,
    level: sarifLevel(finding.severity),
    message: { text: sarifMessage(finding) },
    locations: [
      {
        physicalLocation: {
          artifactLocation: { uri: artifact },
        },
        logicalLocations: [
          {
            fullyQualifiedName: locationName,
            kind: "member",
          },
        ],
      },
    ],
    properties,
  };
}

function sarifMessage(finding: Finding): string {
  const parts = [finding.message, `JSON path: ${finding.path}`];
  if (finding.tool) parts.splice(1, 0, `Tool: ${finding.tool}`);
  if (finding.fix) parts.push(`Fix: ${finding.fix}`);
  if (finding.witness !== undefined) {
    const certified = finding.witnessCertified === true ? "certified " : "";
    parts.push(`Witness (${certified.trim() || "uncertified"}): ${witnessJson(finding.witness)}`);
  }
  return parts.join(" ");
}
