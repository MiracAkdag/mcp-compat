import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Ajv2020 } from "ajv/dist/2020.js";
import { describe, expect, it } from "vitest";
import { formatJson, formatMarkdown, formatSarif, formatText } from "../src/report.js";
import type { CompareResult, Finding, WaiverEntry } from "../src/types.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function result(findings: Finding[], baselineTools = 1, candidateTools = 1): CompareResult {
  return { findings, baselineTools, candidateTools };
}

function loadSchema(name: string): object {
  return JSON.parse(readFileSync(join(root, "schemas", name), "utf8")) as object;
}

function validator(schemaName: string) {
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  return ajv.compile(loadSchema(schemaName));
}

const pipeTool: Finding = {
  severity: "breaking",
  code: "TOOL_REMOVED",
  tool: "a|b",
  path: "/tools/a|b",
  message: 'Tool "a|b" is missing from the candidate.',
  fix: "Keep the old name as an alias.",
};

const witnessed: Finding = {
  severity: "breaking",
  code: "REQUIRED_ADDED",
  tool: "search_notes",
  path: "/tools/search_notes/inputSchema/required",
  message: "Property workspace is now required.",
  fix: "Keep workspace optional, or version the tool.",
  witness: { a: "ok", extra: 1 },
  witnessCertified: true,
  witnessDirection: "input-rejected",
  dialect: "draft-2020-12",
  proof: "witness",
};

const waiver: WaiverEntry = {
  rule: "DESCRIPTION_CHANGED",
  tool: "search_notes",
  path: "/tools/search_notes/description",
  owner: "alice",
  expires: "2027-06-01",
  reason: "Reviewed description rewrite.",
  adr: "docs/adr/0004-description.md",
};

describe("formatText and formatJson", () => {
  it("keeps the existing text and json reports", () => {
    const empty = result([], 2, 2);
    expect(formatText(empty)).toContain("No differences.");
    const parsed = JSON.parse(formatJson(empty)) as {
      schemaVersion: string;
      baselineTools: number;
      candidateTools: number;
      findings: Finding[];
      summary: { breaking: number; review: number; compatible: number; waived: number; expiredWaivers: number };
    };
    expect(parsed.schemaVersion).toBe("mcp-catalog-compat.report.v1");
    expect(parsed.baselineTools).toBe(2);
    expect(parsed.candidateTools).toBe(2);
    expect(parsed.findings).toEqual([]);
    expect(parsed.summary).toEqual({
      breaking: 0,
      review: 0,
      compatible: 0,
      waived: 0,
      expiredWaivers: 0,
    });
  });

  it("renders certified witnesses, waived counts, and expired waivers in text", () => {
    const waivedFinding: Finding = {
      severity: "review",
      code: "DESCRIPTION_CHANGED",
      tool: "search_notes",
      path: "/tools/search_notes/description",
      message: "Description changed.",
      waivedBy: "alice",
    };
    const expired: WaiverEntry = { ...waiver, expires: "2026-01-01", rule: "TOOL_REMOVED" };
    const text = formatText({
      findings: [witnessed],
      baselineTools: 1,
      candidateTools: 1,
      waived: [{ finding: waivedFinding, waiver }],
      expiredWaivers: [expired],
    });

    expect(text).toContain("1 breaking, 0 review, 0 compatible, 1 waived");
    expect(text).toContain("expired waivers: 1");
    expect(text).toMatch(/^BREAKING REQUIRED_ADDED search_notes \/tools\/search_notes\/inputSchema\/required$/m);
    expect(text).toContain('  witness (certified): {"a":"ok","extra":1}');
    expect(text).toContain("  proof: witness");
    expect(text).toContain("Waived:");
    expect(text).toContain("REVIEW DESCRIPTION_CHANGED search_notes /tools/search_notes/description waivedBy alice");
    expect(text).toContain("Expired waivers:");
    expect(text).toContain("TOOL_REMOVED search_notes /tools/search_notes/description");
  });

  it("caps long witness JSON on the text report", () => {
    const long = { payload: "x".repeat(400) };
    const text = formatText(
      result([
        {
          ...witnessed,
          witness: long,
        },
      ]),
    );
    const line = text.split("\n").find((entry) => entry.startsWith("  witness"));
    expect(line).toBeDefined();
    expect(line!.length).toBeLessThanOrEqual("  witness (certified): ".length + 240);
    expect(line!.endsWith("…")).toBe(true);
  });

  it("preserves witness fields and schemaVersion in JSON", () => {
    const parsed = JSON.parse(
      formatJson({
        findings: [witnessed],
        baselineTools: 1,
        candidateTools: 1,
        waived: [{ finding: { ...pipeTool, waivedBy: "alice" }, waiver }],
        expiredWaivers: [waiver],
      }),
    ) as {
      schemaVersion: string;
      summary: { waived: number; expiredWaivers: number; breaking: number };
      findings: Finding[];
      waived: Array<{ finding: Finding; waiver: WaiverEntry }>;
      expiredWaivers: WaiverEntry[];
    };

    expect(parsed.schemaVersion).toBe("mcp-catalog-compat.report.v1");
    expect(parsed.summary.breaking).toBe(1);
    expect(parsed.summary.waived).toBe(1);
    expect(parsed.summary.expiredWaivers).toBe(1);
    expect(parsed.findings[0]?.witness).toEqual({ a: "ok", extra: 1 });
    expect(parsed.findings[0]?.witnessCertified).toBe(true);
    expect(parsed.findings[0]?.witnessDirection).toBe("input-rejected");
    expect(parsed.findings[0]?.dialect).toBe("draft-2020-12");
    expect(parsed.findings[0]?.proof).toBe("witness");
    expect(parsed.waived[0]?.waiver.owner).toBe("alice");
    expect(parsed.expiredWaivers[0]?.expires).toBe("2027-06-01");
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

  it("neutralizes HTML, links, mentions, pipes, and newlines", () => {
    const markdown = formatMarkdown(
      result([
        {
          severity: "breaking",
          code: "TOOL_REMOVED",
          tool: "<script>alert(1)</script>",
          path: "/tools/[evil](https://x)",
          message: "See `code` @alice | leftover\nsecond line",
        },
      ]),
    );

    expect(markdown).not.toContain("<script>");
    expect(markdown).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(markdown).not.toContain("[evil](https://x)");
    expect(markdown).toContain("\\[evil\\](https://x)");
    expect(markdown).toContain("\\`code\\`");
    expect(markdown).not.toMatch(/(^|[^\\])`code`/);
    expect(markdown).not.toContain("@alice");
    expect(markdown).toContain("@\u200balice");
    expect(markdown).toContain("\\| leftover");
    expect(markdown).not.toMatch(/leftover\nsecond line/);
    expect(markdown).toContain("leftover second line");
  });

  it("renders certified witness JSON and a waived section", () => {
    const markdown = formatMarkdown({
      findings: [witnessed],
      baselineTools: 1,
      candidateTools: 1,
      waived: [
        {
          finding: {
            severity: "review",
            code: "DESCRIPTION_CHANGED",
            tool: "search_notes",
            path: "/tools/search_notes/description",
            message: "Description changed.",
          },
          waiver,
        },
      ],
      expiredWaivers: [waiver],
    });

    expect(markdown).toContain("| Severity | Code | Tool | Path | Message | Fix | Witness |");
    expect(markdown).toContain('{"a":"ok","extra":1}');
    expect(markdown).toContain("### Witness payloads");
    expect(markdown).toContain("```json");
    expect(markdown).toContain("<details>");
    expect(markdown).toContain("Waived findings (1)");
    expect(markdown).toContain("Expired waivers: 1");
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
            physicalLocation: { artifactLocation: { uri: string }; region?: unknown };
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
    expect(sarif.runs[0]?.results[0]?.locations[0]?.physicalLocation.region).toBeUndefined();
    expect(sarif.runs[0]?.results[0]?.locations[0]?.logicalLocations[0]?.fullyQualifiedName).toBe(
      "a|b /tools/a|b",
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

  it("attaches witness evidence to SARIF properties and the result message", () => {
    const sarif = JSON.parse(formatSarif(result([witnessed]))) as {
      runs: Array<{
        results: Array<{
          message: { text: string };
          properties: Record<string, unknown>;
          locations: Array<{ physicalLocation: { region?: unknown } }>;
        }>;
      }>;
    };
    const entry = sarif.runs[0]?.results[0];
    expect(entry?.properties.witness).toEqual({ a: "ok", extra: 1 });
    expect(entry?.properties.witnessCertified).toBe(true);
    expect(entry?.properties.witnessDirection).toBe("input-rejected");
    expect(entry?.properties.proof).toBe("witness");
    expect(entry?.properties.dialect).toBe("draft-2020-12");
    expect(entry?.message.text).toContain('{"a":"ok","extra":1}');
    expect(entry?.locations[0]?.physicalLocation.region).toBeUndefined();
  });
});

describe("published JSON schemas", () => {
  it("validates formatJson output, a sample policy, and a corpus lockfile with Ajv2020", () => {
    const reportValidate = validator("report.v1.schema.json");
    const report = JSON.parse(
      formatJson({
        findings: [witnessed],
        baselineTools: 1,
        candidateTools: 1,
        waived: [{ finding: { ...pipeTool, waivedBy: "alice" }, waiver }],
        expiredWaivers: [{ ...waiver, expires: "2026-01-01" }],
      }),
    ) as unknown;
    expect(reportValidate(report), JSON.stringify(reportValidate.errors, null, 2)).toBe(true);

    const emptyValidate = validator("report.v1.schema.json");
    expect(emptyValidate(JSON.parse(formatJson(result([], 2, 2))))).toBe(true);

    const policyValidate = validator("policy.v1.schema.json");
    const policy = {
      version: 1,
      failOn: "breaking",
      reportDescriptions: true,
      waivers: [waiver],
    };
    expect(policyValidate(policy), JSON.stringify(policyValidate.errors, null, 2)).toBe(true);
    expect(policyValidate({ version: 1, waivers: [{ ...waiver, rule: "*" }] })).toBe(false);

    const lockValidate = validator("lockfile.v1.schema.json");
    const lockfile = JSON.parse(
      readFileSync(join(root, "corpus", "@modelcontextprotocol-server-filesystem@2.6.0.json"), "utf8"),
    ) as unknown;
    expect(lockValidate(lockfile), JSON.stringify(lockValidate.errors, null, 2)).toBe(true);
  });

  it("rejects failOn compatible in the policy schema", () => {
    const policyValidate = validator("policy.v1.schema.json");
    expect(policyValidate({ version: 1, failOn: "compatible" })).toBe(false);
    expect(policyValidate({ version: 1, failOn: "breaking" })).toBe(true);
    expect(policyValidate({ version: 1, failOn: "review" })).toBe(true);
    expect(policyValidate({ version: 1, failOn: "never" })).toBe(true);
  });
});
