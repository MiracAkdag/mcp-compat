import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  classifyResult,
  driftExitCode,
  formatDriftMarkdown,
  KNOWN_BREAKS,
  loadKnownBreaks,
  parseArgs,
  selectTargets,
} from "../scripts/drift-check.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const index = JSON.parse(readFileSync(join(root, "corpus", "index.json"), "utf8")) as {
  servers: Array<{
    name: string;
    file?: string;
    skipped?: string;
    transport?: string;
    language?: string;
    url?: string;
  }>;
};

const AWS_FILE = "http-aws-marketplace.json";
const AWS_TOOLS = [
  "get_aws_marketplace_related_solutions",
  "get_aws_marketplace_solution",
  "research_aws_marketplace_solution",
] as const;

function awsKnownFindings() {
  return AWS_TOOLS.map((tool) => ({
    severity: "breaking" as const,
    code: "PATTERN_NARROWED",
    tool,
    path: `/tools/${tool}/inputSchema/properties/solution_ids/items`,
    witness: { solution_ids: ["a"] },
    witnessCertified: true,
  }));
}

function awsKnownReport(extraFindings: Array<Record<string, unknown>> = []) {
  const findings = [
    ...awsKnownFindings(),
    {
      severity: "review",
      code: "DESCRIPTION_CHANGED",
      tool: "get_aws_marketplace_solution",
      path: "/tools/get_aws_marketplace_solution/description",
    },
    ...extraFindings,
  ];
  return {
    file: AWS_FILE,
    summary: {
      breaking: findings.filter((finding) => finding.severity === "breaking").length,
      review: findings.filter((finding) => finding.severity === "review").length,
    },
    findings,
  };
}

function runDrift(args: string[]) {
  try {
    const stdout = execFileSync(process.execPath, [join(root, "scripts", "drift-check.mjs"), ...args], {
      cwd: root,
      encoding: "utf8",
    });
    return { status: 0, stdout, stderr: "" };
  } catch (error) {
    const failure = error as { status?: number; stdout?: string; stderr?: string };
    return {
      status: failure.status ?? 1,
      stdout: failure.stdout ?? "",
      stderr: failure.stderr ?? "",
    };
  }
}

describe("selectTargets", () => {
  it("selects public HTTP pins from the real corpus index by default", () => {
    const targets = selectTargets(index);
    const httpPins = index.servers.filter((server) => server.transport === "http" && server.file && !server.skipped);
    expect(targets.length).toBe(httpPins.length);
    expect(targets.length).toBeGreaterThan(0);
    expect(targets.every((target) => target.transport === "http")).toBe(true);
    expect(targets.map((target) => target.name).sort()).toEqual(httpPins.map((server) => server.name).sort());
    expect(targets.some((target) => target.command.includes("--http"))).toBe(true);
    expect(targets.some((target) => target.transport === "stdio")).toBe(false);
  });

  it("selects HTTP plus npm and Python stdio pins when asked for all", () => {
    const targets = selectTargets(index, { mode: "all" });
    const pinned = index.servers.filter((server) => server.file && !server.skipped);
    expect(targets.length).toBe(pinned.length);
    expect(targets.some((target) => target.transport === "http")).toBe(true);
    expect(targets.some((target) => target.language === "js/ts" && target.transport === "stdio")).toBe(true);
    expect(targets.some((target) => target.language === "python" && target.transport === "stdio")).toBe(true);
    expect(targets.every((target) => typeof target.file === "string" && target.file.length > 0)).toBe(true);
    expect(index.servers.some((server) => Boolean(server.skipped))).toBe(true);
    expect(targets.some((target) => index.servers.find((server) => server.name === target.name)?.skipped)).toBe(
      false,
    );
  });

  it("filters a single server by substring", () => {
    const http = selectTargets(index, { filter: "cloudflare" });
    expect(http).toHaveLength(1);
    expect(http[0]?.name).toBe("Cloudflare Documentation");
    expect(http[0]?.url).toBe("https://docs.mcp.cloudflare.com/mcp");

    const all = selectTargets(index, { mode: "all", filter: "mcp-server-time" });
    expect(all.length).toBeGreaterThanOrEqual(1);
    expect(all.every((target) => target.name === "mcp-server-time")).toBe(true);
    expect(all.some((target) => target.transport === "stdio")).toBe(true);
  });
});

describe("classifyResult", () => {
  it("classifies an unchanged catalog", () => {
    expect(classifyResult({ summary: { breaking: 0, review: 0, compatible: 2 }, findings: [] }).verdict).toBe(
      "UNCHANGED",
    );
  });

  it("classifies review-only drift", () => {
    const result = classifyResult({
      summary: { breaking: 0, review: 2 },
      findings: [{ severity: "review", code: "DESCRIPTION_CHANGED", path: "tools[0].description" }],
    });
    expect(result.verdict).toBe("REVIEW");
    expect(result.breaking).toBe(0);
    expect(result.review).toBe(2);
  });

  it("classifies breaking drift and keeps certified witnesses", () => {
    const result = classifyResult({
      summary: { breaking: 1, review: 0 },
      findings: [
        {
          severity: "breaking",
          code: "REQUIRED_ADDED",
          tool: "search",
          path: "inputSchema.required",
          witness: { q: 1 },
          witnessCertified: true,
        },
      ],
    });
    expect(result.verdict).toBe("BREAKING");
    expect(result.breaking).toBe(1);
    expect(result.witnesses).toEqual([
      expect.objectContaining({
        code: "REQUIRED_ADDED",
        tool: "search",
        witness: { q: 1 },
        witnessCertified: true,
      }),
    ]);
  });

  it("classifies capture failures without aborting classification", () => {
    expect(classifyResult({ captureError: true, error: "Timed out after 20000 ms." }).verdict).toBe("CAPTURE_ERROR");
    expect(classifyResult({ exitCode: 2, stderr: "HTTP 503 from upstream" }).verdict).toBe("CAPTURE_ERROR");
    expect(classifyResult({ captureError: true, error: "Timed out after 20000 ms." }).error).toMatch(/Timed out/);
  });

  it("classifies the documented AWS Marketplace PATTERN_NARROWED incident as KNOWN_BREAKING", () => {
    const known = KNOWN_BREAKS[AWS_FILE];
    expect(known?.date).toBe("2026-12-28");
    expect(known?.doc).toBe("docs/aws-marketplace-regex-break.md");
    expect(known?.run).toBe("52289468353");
    expect(known?.findings.map((finding) => finding.code)).toEqual([
      "PATTERN_NARROWED",
      "PATTERN_NARROWED",
      "PATTERN_NARROWED",
    ]);

    const result = classifyResult(awsKnownReport(), { file: AWS_FILE });
    expect(result.verdict).toBe("KNOWN_BREAKING");
    expect(result.breaking).toBe(3);
    expect(result.review).toBe(1);
    expect(result.knownBreak).toEqual(
      expect.objectContaining({
        date: "2026-12-28",
        doc: "docs/aws-marketplace-regex-break.md",
        run: "52289468353",
      }),
    );
    expect(result.witnesses).toHaveLength(3);
  });

  it("keeps a new or different AWS Marketplace break as BREAKING", () => {
    const extra = classifyResult(
      awsKnownReport([
        {
          severity: "breaking",
          code: "REQUIRED_ADDED",
          tool: "get_aws_marketplace_solution",
          path: "/tools/get_aws_marketplace_solution/inputSchema/required",
        },
      ]),
      { file: AWS_FILE },
    );
    expect(extra.verdict).toBe("BREAKING");

    const differentCode = classifyResult(
      {
        file: AWS_FILE,
        summary: { breaking: 3, review: 0 },
        findings: awsKnownFindings().map((finding) => ({ ...finding, code: "PATTERN_CHANGED" })),
      },
      { file: AWS_FILE },
    );
    expect(differentCode.verdict).toBe("BREAKING");

    const pathMismatch = classifyResult(
      {
        file: AWS_FILE,
        summary: { breaking: 3, review: 0 },
        findings: awsKnownFindings().map((finding, index) =>
          index === 0 ? { ...finding, path: "/tools/get_aws_marketplace_related_solutions/inputSchema" } : finding,
        ),
      },
      { file: AWS_FILE },
    );
    expect(pathMismatch.verdict).toBe("BREAKING");

    const otherServer = classifyResult(
      {
        file: "http-cloudflare-docs.json",
        summary: { breaking: 3, review: 0 },
        findings: awsKnownFindings(),
      },
      { file: "http-cloudflare-docs.json" },
    );
    expect(otherServer.verdict).toBe("BREAKING");
  });

  it("treats a disabled known-breaks map as new BREAKING drift", () => {
    const result = classifyResult(awsKnownReport(), { file: AWS_FILE, knownBreaks: {} });
    expect(result.verdict).toBe("BREAKING");
    expect(result.breaking).toBe(3);
  });
});

describe("formatDriftMarkdown", () => {
  it("escapes untrusted strings and surfaces certified witnesses", () => {
    const markdown = formatDriftMarkdown({
      mode: "http",
      checkedAt: "2026-12-28T06:00:00.000Z",
      servers: [
        {
          name: "Docs | <script>alert(1)</script>",
          verdict: "BREAKING",
          breaking: 1,
          review: 0,
          findings: [
            {
              severity: "breaking",
              code: "REQUIRED_ADDED",
              tool: "lookup|now",
              path: "inputSchema.required",
              witness: { q: "`tick`", nested: "```break" },
              witnessCertified: true,
            },
          ],
        },
        {
          name: "Flaky host",
          verdict: "CAPTURE_ERROR",
          breaking: 0,
          review: 0,
          error: "HTTP 503 | Authorization: Bearer super-secret-token",
        },
      ],
    });

    expect(markdown).toContain("Docs \\| &lt;script&gt;alert(1)&lt;/script&gt;");
    expect(markdown).not.toContain("<script>alert(1)</script>");
    expect(markdown).toContain("Certified witness payloads:");
    expect(markdown).toContain('"q": "`tick`"');
    expect(markdown).toContain("'''break");
    expect(markdown).not.toMatch(/```break/);
    expect(markdown).toContain("HTTP 503 \\| Authorization: Bearer super-secret-token");
    expect(markdown).toContain("## Capture errors");
  });

  it("shows known breaking drift prominently with the case-study doc link", () => {
    const classified = classifyResult(awsKnownReport(), { file: AWS_FILE });
    const markdown = formatDriftMarkdown({
      mode: "http",
      checkedAt: "2026-12-28T11:54:00.000Z",
      servers: [
        {
          name: "AWS Marketplace",
          verdict: classified.verdict,
          breaking: classified.breaking,
          review: classified.review,
          findings: classified.findings,
          witnesses: classified.witnesses,
          knownBreak: classified.knownBreak,
        },
      ],
    });

    expect(classified.verdict).toBe("KNOWN_BREAKING");
    expect(markdown).toContain("1 known breaking");
    expect(markdown).toContain("| AWS Marketplace | KNOWN_BREAKING | 3 | 1 |");
    expect(markdown).toContain("## Known breaking drift");
    expect(markdown).not.toContain("## Breaking drift");
    expect(markdown).toContain("Known break since 2026-12-28.");
    expect(markdown).toContain("[docs/aws-marketplace-regex-break.md](docs/aws-marketplace-regex-break.md)");
    expect(markdown).toContain(
      "[run 52289468353](https://github.com/MiracAkdag/mcp-compat/actions/runs/52289468353)",
    );
    expect(markdown).toContain("Certified witness payloads:");
    expect(markdown).toContain('"solution_ids": [');
  });
});

describe("known breaks and exit codes", () => {
  it("exits 0 for KNOWN_BREAKING and 1 for a new BREAKING server", () => {
    expect(
      driftExitCode({
        summary: { breaking: 0, knownBreaking: 1, review: 0, captureError: 0 },
      }),
    ).toBe(0);
    expect(
      driftExitCode({
        summary: { breaking: 1, knownBreaking: 1, review: 0, captureError: 0 },
      }),
    ).toBe(1);
    expect(driftExitCode({ summary: { breaking: 0, knownBreaking: 0 } })).toBe(0);
  });

  it("parses --known-breaks and loads a JSON file or inline object", () => {
    expect(parseArgs(["--known-breaks", "{}"]).args?.knownBreaks).toBe("{}");
    expect(parseArgs(["--known-breaks"]).error).toMatch(/--known-breaks needs/);

    const disabled = loadKnownBreaks("{}");
    expect(disabled).toEqual({});

    const dir = mkdtempSync(join(tmpdir(), "mcp-drift-known-"));
    const file = join(dir, "known-breaks.json");
    try {
      writeFileSync(
        file,
        JSON.stringify({
          "http-cloudflare-docs.json": {
            doc: "docs/example.md",
            findings: [{ code: "REQUIRED_ADDED", tool: "search", path: "/tools/search/inputSchema/required" }],
          },
        }),
        "utf8",
      );
      const loaded = loadKnownBreaks(file);
      expect(loaded["http-cloudflare-docs.json"]?.doc).toBe("docs/example.md");
      expect(
        classifyResult(
          {
            summary: { breaking: 1, review: 0 },
            findings: [
              {
                severity: "breaking",
                code: "REQUIRED_ADDED",
                tool: "search",
                path: "/tools/search/inputSchema/required",
              },
            ],
          },
          { file: "http-cloudflare-docs.json", knownBreaks: loaded },
        ).verdict,
      ).toBe("KNOWN_BREAKING");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("drift-check CLI", () => {
  it("exits 0 for a dry run that does not contact servers", () => {
    const stdout = execFileSync(process.execPath, [join(root, "scripts", "drift-check.mjs"), "--dry-run"], {
      cwd: root,
      encoding: "utf8",
    });
    expect(stdout).toMatch(/--http/);
    expect(stdout).toMatch(/Cloudflare Documentation/);
    expect(stdout).not.toMatch(/@playwright\/mcp/);
  });

  it("exits 2 for invalid --known-breaks and 0 for a dry run that disables the map", () => {
    const invalid = runDrift(["--known-breaks", "{nope", "--dry-run"]);
    expect(invalid.status).toBe(2);
    expect(invalid.stderr).toMatch(/Invalid --known-breaks JSON/);

    const missing = runDrift(["--known-breaks"]);
    expect(missing.status).toBe(2);
    expect(missing.stderr).toMatch(/--known-breaks needs/);

    const disabled = runDrift(["--known-breaks", "{}", "--dry-run"]);
    expect(disabled.status).toBe(0);
    expect(disabled.stdout).toMatch(/Cloudflare Documentation/);

    const help = runDrift(["--help"]);
    expect(help.status).toBe(0);
    expect(help.stdout).toMatch(/--known-breaks/);
    expect(help.stdout).toMatch(/KNOWN_BREAKING/);
  });
});
