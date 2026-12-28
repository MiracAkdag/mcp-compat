import { mkdtempSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { applyPolicy, loadPolicyFile, PolicyError } from "../src/policy.js";
import type { CompareResult, Finding, PolicyConfig, WaiverEntry } from "../src/types.js";

const NOW = new Date("2026-06-15T12:00:00.000Z");

function writeTemp(contents: unknown): string {
  const dir = mkdtempSync(join(tmpdir(), "mcp-compat-policy-"));
  const path = join(dir, "mcp-compat.policy.json");
  writeFileSync(path, typeof contents === "string" ? contents : JSON.stringify(contents, null, 2));
  return path;
}

function breakingFinding(overrides: Partial<Finding> = {}): Finding {
  return {
    severity: "breaking",
    code: "TOOL_REMOVED",
    tool: "search_notes",
    path: "/tools/search_notes",
    message: 'Tool "search_notes" is missing from the candidate.',
    ...overrides,
  };
}

function compareResult(findings: Finding[]): CompareResult {
  return { findings, baselineTools: 2, candidateTools: 1 };
}

function activeWaiver(overrides: Partial<WaiverEntry> = {}): WaiverEntry {
  return {
    rule: "TOOL_REMOVED",
    tool: "search_notes",
    path: "/tools/search_notes",
    owner: "platform",
    expires: "2026-12-31",
    reason: "Tracked in ADR-12 until callers migrate.",
    adr: "docs/adr/0012-search-notes.md",
    ...overrides,
  };
}

describe("loadPolicyFile", () => {
  it("loads a valid policy file", () => {
    const path = writeTemp({
      version: 1,
      failOn: "breaking",
      reportDescriptions: true,
      waivers: [activeWaiver()],
    });
    const policy = loadPolicyFile(path);
    expect(policy.version).toBe(1);
    expect(policy.failOn).toBe("breaking");
    expect(policy.reportDescriptions).toBe(true);
    expect(policy.waivers).toHaveLength(1);
    expect(policy.waivers?.[0]?.owner).toBe("platform");
    expect(policy.waivers?.[0]?.rule).toBe("TOOL_REMOVED");
  });

  it("accepts a full ISO timestamp and an https adr URL", () => {
    const path = writeTemp({
      version: 1,
      waivers: [
        activeWaiver({
          expires: "2026-12-31T23:59:59Z",
          adr: "https://example.com/adr/0012",
        }),
      ],
    });
    expect(loadPolicyFile(path).waivers?.[0]?.expires).toBe("2026-12-31T23:59:59Z");
  });

  it("rejects an invalid version", () => {
    const path = writeTemp({ version: 2 });
    expect(() => loadPolicyFile(path)).toThrow(PolicyError);
    expect(() => loadPolicyFile(path)).toThrow(/version/i);
  });

  it("rejects wildcard rule \"*\"", () => {
    const path = writeTemp({ version: 1, waivers: [activeWaiver({ rule: "*" })] });
    expect(() => loadPolicyFile(path)).toThrow(PolicyError);
    expect(() => loadPolicyFile(path)).toThrow(/wildcard|"\*"/i);
  });

  it("rejects a missing owner", () => {
    const waiver = { ...activeWaiver() } as Record<string, unknown>;
    delete waiver.owner;
    const path = writeTemp({ version: 1, waivers: [waiver] });
    expect(() => loadPolicyFile(path)).toThrow(PolicyError);
    expect(() => loadPolicyFile(path)).toThrow(/owner/i);
  });

  it("rejects a bad expires date", () => {
    const path = writeTemp({
      version: 1,
      waivers: [activeWaiver({ expires: "31/12/2026" })],
    });
    expect(() => loadPolicyFile(path)).toThrow(PolicyError);
    expect(() => loadPolicyFile(path)).toThrow(/expires/i);
  });

  it("rejects unknown top-level keys", () => {
    const path = writeTemp({ version: 1, extra: true });
    expect(() => loadPolicyFile(path)).toThrow(PolicyError);
    expect(() => loadPolicyFile(path)).toThrow(/unknown key "extra"/);
  });

  it("rejects unknown waiver keys", () => {
    const path = writeTemp({
      version: 1,
      waivers: [{ ...activeWaiver(), ticket: "ABC-1" }],
    });
    expect(() => loadPolicyFile(path)).toThrow(PolicyError);
    expect(() => loadPolicyFile(path)).toThrow(/unknown key "ticket"/);
  });

  it("refuses symbolic links by default", () => {
    const target = writeTemp({ version: 1 });
    const dir = mkdtempSync(join(tmpdir(), "mcp-compat-policy-link-"));
    const link = join(dir, "mcp-compat.policy.json");
    try {
      symlinkSync(target, link);
    } catch {
      return;
    }
    expect(() => loadPolicyFile(link)).toThrow(PolicyError);
    expect(() => loadPolicyFile(link)).toThrow(/symbolic link/i);
    expect(loadPolicyFile(link, { rejectSymlinks: false }).version).toBe(1);
  });
});

describe("applyPolicy", () => {
  it("moves a matching breaking finding into waived", () => {
    const finding = breakingFinding();
    const waiver = activeWaiver();
    const policy: PolicyConfig = { version: 1, waivers: [waiver] };
    const next = applyPolicy(compareResult([finding]), policy, NOW);

    expect(next.findings).toEqual([]);
    expect(next.waived).toHaveLength(1);
    expect(next.waived?.[0]?.finding.waivedBy).toBe("platform");
    expect(next.waived?.[0]?.finding.code).toBe("TOOL_REMOVED");
    expect(next.waived?.[0]?.waiver).toEqual(waiver);
    expect(next.expiredWaivers).toEqual([]);
    expect(next.baselineTools).toBe(2);
    expect(next.candidateTools).toBe(1);
  });

  it("leaves a finding active when the waiver does not match", () => {
    const finding = breakingFinding();
    const policy: PolicyConfig = {
      version: 1,
      waivers: [activeWaiver({ rule: "TOOL_ADDED" })],
    };
    const next = applyPolicy(compareResult([finding]), policy, NOW);
    expect(next.findings).toEqual([finding]);
    expect(next.waived).toEqual([]);
  });

  it("matches a waiver path as an exact path or a subpath prefix", () => {
    const nested = breakingFinding({
      code: "SCHEMA_TYPE_CHANGED",
      path: "/tools/search_notes/inputSchema/properties/query",
    });
    const sibling = breakingFinding({
      code: "SCHEMA_TYPE_CHANGED",
      path: "/tools/other/inputSchema/properties/query",
    });
    const policy: PolicyConfig = {
      version: 1,
      waivers: [
        activeWaiver({
          rule: "SCHEMA_TYPE_CHANGED",
          tool: "search_notes",
          path: "/tools/search_notes/inputSchema",
        }),
      ],
    };
    const next = applyPolicy(compareResult([nested, sibling]), policy, NOW);
    expect(next.waived).toHaveLength(1);
    expect(next.waived?.[0]?.finding.path).toBe(
      "/tools/search_notes/inputSchema/properties/query",
    );
    expect(next.findings).toEqual([sibling]);
  });

  it("fails closed on an expired waiver: emits WAIVER_EXPIRED and keeps the original finding", () => {
    const finding = breakingFinding();
    const waiver = activeWaiver({ expires: "2026-01-01" });
    const policy: PolicyConfig = { version: 1, waivers: [waiver] };
    const next = applyPolicy(compareResult([finding]), policy, NOW);

    expect(next.expiredWaivers).toEqual([waiver]);
    expect(next.waived).toEqual([]);
    expect(next.findings[0]).toEqual(finding);
    const expired = next.findings.find((item) => item.code === "WAIVER_EXPIRED");
    expect(expired).toBeDefined();
    expect(expired?.severity).toBe("breaking");
    expect(expired?.proof).toBe("proven");
  });

  it("records every expired waiver even when no finding currently matches", () => {
    const waiver = activeWaiver({ rule: "TOOL_ADDED", expires: "2025-12-31" });
    const next = applyPolicy(compareResult([breakingFinding()]), { version: 1, waivers: [waiver] }, NOW);
    expect(next.expiredWaivers).toEqual([waiver]);
    expect(next.findings.some((item) => item.code === "WAIVER_EXPIRED")).toBe(true);
    expect(next.findings.some((item) => item.code === "TOOL_REMOVED")).toBe(true);
  });

  it("uses the injected now so date-only expiry is end of day UTC", () => {
    const finding = breakingFinding();
    const waiver = activeWaiver({ expires: "2026-06-15" });
    const policy: PolicyConfig = { version: 1, waivers: [waiver] };

    const stillValid = applyPolicy(
      compareResult([finding]),
      policy,
      new Date("2026-06-15T23:59:59.999Z"),
    );
    expect(stillValid.findings).toEqual([]);
    expect(stillValid.waived).toHaveLength(1);
    expect(stillValid.expiredWaivers).toEqual([]);

    const expired = applyPolicy(
      compareResult([finding]),
      policy,
      new Date("2026-06-16T00:00:00.000Z"),
    );
    expect(expired.waived).toEqual([]);
    expect(expired.expiredWaivers).toEqual([waiver]);
    expect(expired.findings.some((item) => item.code === "WAIVER_EXPIRED")).toBe(true);
    expect(expired.findings.some((item) => item.code === "TOOL_REMOVED")).toBe(true);
  });
});
