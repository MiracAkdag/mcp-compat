import { describe, expect, it } from "vitest";
import { formatJson, formatMarkdown, formatSarif, formatText } from "../src/report.js";
import type { CompareResult, Finding } from "../src/types.js";

function result(findings: Finding[], baselineTools = 1, candidateTools = 1): CompareResult {
  return { findings, baselineTools, candidateTools };
}

const pipeTool: Finding = {
  severity: "breaking",
  code: "TOOL_REMOVED",
  tool: "a|b",
  path: "/tools/a|b",
  message: 'Tool "a|b" is missing from the candidate.',
  fix: "Keep the old name as an alias.",
};

describe("formatText and formatJson", () => {
  it("keeps the existing text and json reports", () => {
    const empty = result([], 2, 2);
    expect(formatText(empty)).toContain("No differences.");
    expect(JSON.parse(formatJson(empty))).toEqual(empty);
  });
});

describe("formatMarkdown", () => {
  it("renders a PR-comment table with the finding columns", () => {
    const markdown = formatMarkdown(result([pipeTool], 1, 0));
    expect(markdown).toContain("| Severity | Code | Tool | Path | Message | Fix |");
    expect(markdown).toContain("TOOL_REMOVED");
    expect(markdown).toContain('Tool "a\\|b" is missing from the candidate.');
    expect(markdown).toContain("Keep the old name as an alias.");
  });

  it("escapes pipes and backticks in untrusted tool names", () => {
    const markdown = formatMarkdown(
      result([
        {
          severity: "review",
          code: "DESCRIPTION_CHANGED",
          tool: "a|b`tick`",
          path: "/tools/a|b`tick`",
          message: "Description changed.",
        },
      ]),
    );

    expect(markdown).toContain("a\\|b\\`tick\\`");
    expect(markdown).not.toMatch(/\| a\|b`tick` \|/);
  });

  it("reports no differences when there are no findings", () => {
    expect(formatMarkdown(result([]))).toContain("No differences.");
  });
});

describe("formatSarif", () => {
  it("parses as SARIF 2.1.0 JSON and contains the rule id", () => {
    const sarif = JSON.parse(formatSarif(result([pipeTool], 1, 0))) as {
      version: string;
      runs: Array<{
        tool: { driver: { rules: Array<{ id: string }> } };
        results: Array<{
          ruleId: string;
          level: string;
          message: { text: string };
          locations: Array<{
            physicalLocation: { artifactLocation: { uri: string } };
            logicalLocations: Array<{ fullyQualifiedName: string }>;
          }>;
        }>;
      }>;
    };

    expect(sarif.version).toBe("2.1.0");
    expect(sarif.runs[0]?.tool.driver.rules.map((rule) => rule.id)).toContain("TOOL_REMOVED");
    expect(sarif.runs[0]?.results[0]?.ruleId).toBe("TOOL_REMOVED");
    expect(sarif.runs[0]?.results[0]?.level).toBe("error");
    expect(sarif.runs[0]?.results[0]?.locations[0]?.physicalLocation.artifactLocation.uri).toBe(
      "mcp-tools.json",
    );
    expect(sarif.runs[0]?.results[0]?.message.text).toContain("/tools/a|b");
  });

  it("maps severities to SARIF levels and uses an optional baseline path", () => {
    const findings: Finding[] = [
      {
        severity: "compatible",
        code: "TOOL_ADDED",
        tool: "ping",
        path: "/tools/ping",
        message: 'Tool "ping" was added.',
      },
      {
        severity: "review",
        code: "DESCRIPTION_CHANGED",
        tool: "ping",
        path: "/tools/ping",
        message: "Description changed.",
      },
      pipeTool,
    ];
    const sarif = JSON.parse(formatSarif(result(findings), "baselines\\mcp-tools.json")) as {
      runs: Array<{
        results: Array<{
          ruleId: string;
          level: string;
          locations: Array<{ physicalLocation: { artifactLocation: { uri: string } } }>;
        }>;
      }>;
    };

    const levels = Object.fromEntries(
      (sarif.runs[0]?.results ?? []).map((entry) => [entry.ruleId, entry.level]),
    );
    expect(levels.TOOL_REMOVED).toBe("error");
    expect(levels.DESCRIPTION_CHANGED).toBe("warning");
    expect(levels.TOOL_ADDED).toBe("note");
    expect(sarif.runs[0]?.results[0]?.locations[0]?.physicalLocation.artifactLocation.uri).toBe(
      "baselines/mcp-tools.json",
    );
  });
});
