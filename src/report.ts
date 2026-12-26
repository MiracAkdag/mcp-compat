import type { CompareResult, Finding, Severity } from "./types.js";

export function formatText(result: CompareResult): string {
  const breaking = count(result.findings, "breaking");
  const review = count(result.findings, "review");
  const compatible = count(result.findings, "compatible");
  const lines = [
    `mcp-compat  ${result.baselineTools} baseline tools, ${result.candidateTools} candidate tools`,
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
