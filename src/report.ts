import type { CompareResult, Finding, Severity } from "./types.js";

const DEFAULT_SARIF_ARTIFACT = "mcp-tools.json";

export function formatText(result: CompareResult): string {
  const breaking = count(result.findings, "breaking");
  const review = count(result.findings, "review");
  const compatible = count(result.findings, "compatible");
  const lines = [
    `mcp-catalog-compat  ${result.baselineTools} baseline tools, ${result.candidateTools} candidate tools`,
    `${breaking} breaking, ${review} review, ${compatible} compatible`,
    "",
  ];

  const ordered = [...result.findings].sort(bySeverity);
  if (ordered.length === 0) {
    lines.push("No differences.");
    return lines.join("\n");
  }

  for (const finding of ordered) {
    const tool = finding.tool ? ` ${finding.tool}` : "";
    lines.push(`${finding.severity.toUpperCase()} ${finding.code}${tool} ${finding.path}`);
    lines.push(`  ${finding.message}`);
    if (finding.fix) lines.push(`  fix: ${finding.fix}`);
  }

  return lines.join("\n");
}

export function formatJson(result: CompareResult): string {
  return `${JSON.stringify(result, null, 2)}\n`;
}

export function formatMarkdown(result: CompareResult): string {
  const breaking = count(result.findings, "breaking");
  const review = count(result.findings, "review");
  const compatible = count(result.findings, "compatible");
  const lines = [
    `**mcp-catalog-compat** — ${result.baselineTools} baseline tools, ${result.candidateTools} candidate tools`,
    "",
    `${breaking} breaking, ${review} review, ${compatible} compatible`,
    "",
  ];

  const ordered = [...result.findings].sort(bySeverity);
  if (ordered.length === 0) {
    lines.push("No differences.");
    return lines.join("\n");
  }

  lines.push("| Severity | Code | Tool | Path | Message | Fix |");
  lines.push("| --- | --- | --- | --- | --- | --- |");
  for (const finding of ordered) {
    lines.push(
      `| ${markdownCell(finding.severity)} | ${markdownCell(finding.code)} | ${markdownCell(finding.tool ?? "")} | ${markdownCell(finding.path)} | ${markdownCell(finding.message)} | ${markdownCell(finding.fix ?? "")} |`,
    );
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
    .replaceAll("|", "\\|")
    .replaceAll("`", "\\`")
    .replaceAll("\r\n", " ")
    .replaceAll("\n", " ")
    .replaceAll("\r", " ");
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
  properties: {
    severity: Severity;
    path: string;
    tool?: string;
    fix?: string;
  };
} {
  const locationName = finding.tool ? `${finding.tool}:${finding.path}` : finding.path;
  const properties: {
    severity: Severity;
    path: string;
    tool?: string;
    fix?: string;
  } = {
    severity: finding.severity,
    path: finding.path,
  };
  if (finding.tool !== undefined) properties.tool = finding.tool;
  if (finding.fix !== undefined) properties.fix = finding.fix;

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
  return parts.join(" ");
}
