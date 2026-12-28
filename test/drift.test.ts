import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { classifyResult, formatDriftMarkdown, selectTargets } from "../scripts/drift-check.mjs";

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
});
