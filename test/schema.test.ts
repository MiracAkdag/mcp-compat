import { describe, expect, it } from "vitest";
import { compareSchema } from "../src/compat/schema.js";
import type { Finding, Schema } from "../src/types.js";

function compare(
  baseline: Schema,
  candidate: Schema,
  direction: "input" | "output" = "input",
): Finding[] {
  const findings: Finding[] = [];
  compareSchema(baseline, candidate, direction, "export", "/schema", findings);
  return findings;
}

describe("compareSchema", () => {
  it("does not treat $defs as an unknown keyword", () => {
    const schema = {
      type: "object",
      $defs: { Format: { type: "string", enum: ["plain", "markdown"] } },
      properties: { format: { $ref: "#/$defs/Format" } },
    };
    const findings = compare(schema, schema);
    expect(findings.filter((finding) => finding.code === "UNKNOWN_KEYWORD_CHANGED")).toEqual([]);
    expect(findings.filter((finding) => finding.severity !== "compatible")).toEqual([]);
  });

  it("flags a $defs enum shrink as breaking after inlining $ref", () => {
    const baseline = {
      type: "object",
      $defs: { Format: { type: "string", enum: ["plain", "markdown"] } },
      properties: { format: { $ref: "#/$defs/Format" } },
    };
    const candidate = {
      type: "object",
      $defs: { Format: { type: "string", enum: ["plain"] } },
      properties: { format: { $ref: "#/$defs/Format" } },
    };
    const findings = compare(baseline, candidate);
    expect(findings).toContainEqual(
      expect.objectContaining({ code: "ENUM_NARROWED", severity: "breaking" }),
    );
    expect(findings.some((finding) => finding.code === "UNKNOWN_KEYWORD_CHANGED")).toBe(false);
    expect(findings.some((finding) => finding.code === "COMPOSITION_CHANGED")).toBe(false);
  });

  it("flags a definitions enum shrink as breaking after inlining $ref", () => {
    const baseline = {
      type: "object",
      definitions: { Format: { type: "string", enum: ["plain", "markdown"] } },
      properties: { format: { $ref: "#/definitions/Format" } },
    };
    const candidate = {
      type: "object",
      definitions: { Format: { type: "string", enum: ["plain"] } },
      properties: { format: { $ref: "#/definitions/Format" } },
    };
    expect(compare(baseline, candidate)).toContainEqual(
      expect.objectContaining({ code: "ENUM_NARROWED", severity: "breaking" }),
    );
  });

  it("flags a required-field change inside a referred schema as breaking", () => {
    const baseline = {
      type: "object",
      $defs: {
        Query: {
          type: "object",
          properties: { q: { type: "string" }, workspace: { type: "string" } },
          required: ["q"],
        },
      },
      properties: { query: { $ref: "#/$defs/Query" } },
    };
    const candidate = {
      type: "object",
      $defs: {
        Query: {
          type: "object",
          properties: { q: { type: "string" }, workspace: { type: "string" } },
          required: ["q", "workspace"],
        },
      },
      properties: { query: { $ref: "#/$defs/Query" } },
    };
    expect(compare(baseline, candidate)).toContainEqual(
      expect.objectContaining({ code: "REQUIRED_ADDED", severity: "breaking" }),
    );
  });

  it("keeps a recursive $ref as review", () => {
    const baseline = {
      type: "object",
      $defs: {
        Node: {
          type: "object",
          properties: {
            name: { type: "string" },
            child: { $ref: "#/$defs/Node" },
          },
        },
      },
      properties: { root: { $ref: "#/$defs/Node" } },
    };
    const candidate = {
      type: "object",
      $defs: {
        Node: {
          type: "object",
          properties: {
            name: { type: "string", enum: ["root"] },
            child: { $ref: "#/$defs/Node" },
          },
        },
      },
      properties: { root: { $ref: "#/$defs/Node" } },
    };
    const findings = compare(baseline, candidate);
    expect(findings.some((finding) => finding.severity === "review")).toBe(true);
    expect(findings.some((finding) => finding.severity !== "compatible" && finding.severity !== "review" && finding.severity !== "breaking")).toBe(
      false,
    );
    expect(
      findings.some(
        (finding) =>
          finding.code === "COMPOSITION_CHANGED" &&
          finding.severity === "review" &&
          /recursive/i.test(finding.message),
      ),
    ).toBe(true);
    expect(findings.every((finding) => finding.severity !== "compatible" || finding.code !== "COMPOSITION_CHANGED")).toBe(
      true,
    );
  });

  it("keeps a remote $ref as review", () => {
    const findings = compare(
      { $ref: "https://example.com/schema.json" },
      { $ref: "https://example.com/other.json" },
    );
    expect(findings).toContainEqual(
      expect.objectContaining({ code: "COMPOSITION_CHANGED", severity: "review" }),
    );
  });

  it("pairs anyOf branches of equal length and flags a nested enum shrink", () => {
    const baseline = {
      anyOf: [{ type: "string", enum: ["plain", "markdown"] }, { type: "integer" }],
    };
    const candidate = {
      anyOf: [{ type: "integer" }, { type: "string", enum: ["plain"] }],
    };
    expect(compare(baseline, candidate)).toContainEqual(
      expect.objectContaining({ code: "ENUM_NARROWED", severity: "breaking" }),
    );
  });

  it("keeps mismatched anyOf length as review", () => {
    const findings = compare(
      { anyOf: [{ type: "string" }, { type: "integer" }] },
      { anyOf: [{ type: "string" }] },
    );
    expect(findings).toContainEqual(
      expect.objectContaining({ code: "COMPOSITION_CHANGED", severity: "review" }),
    );
    expect(findings.some((finding) => finding.message.includes("branch counts differ"))).toBe(true);
  });

  it("flags a required field added inside a oneOf branch as breaking", () => {
    const findings = compare(
      {
        oneOf: [
          { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
          { type: "null" },
        ],
      },
      {
        oneOf: [
          {
            type: "object",
            properties: { id: { type: "string" }, url: { type: "string" } },
            required: ["id", "url"],
          },
          { type: "null" },
        ],
      },
      "output",
    );
    expect(findings).toContainEqual(
      expect.objectContaining({ code: "OUTPUT_PROPERTY_ADDED", severity: "compatible" }),
    );

    const removed = compare(
      {
        oneOf: [
          {
            type: "object",
            properties: { id: { type: "string" }, url: { type: "string" } },
            required: ["id", "url"],
          },
          { type: "null" },
        ],
      },
      {
        oneOf: [
          { type: "object", properties: { id: { type: "string" } }, required: ["id"] },
          { type: "null" },
        ],
      },
      "output",
    );
    expect(removed).toContainEqual(
      expect.objectContaining({ code: "OUTPUT_REQUIRED_REMOVED", severity: "breaking" }),
    );

    const inputFindings = compare(
      {
        oneOf: [{ type: "object", properties: { q: { type: "string" } }, required: ["q"] }],
      },
      {
        oneOf: [
          {
            type: "object",
            properties: { q: { type: "string" }, workspace: { type: "string" } },
            required: ["q", "workspace"],
          },
        ],
      },
    );
    expect(inputFindings).toContainEqual(
      expect.objectContaining({ code: "REQUIRED_ADDED", severity: "breaking" }),
    );
  });

  it("flags a not-schema that rejects fewer values as breaking for callers", () => {
    const findings = compare(
      { not: { type: "string" } },
      { not: { type: ["string", "number"] } },
    );
    expect(findings.some((finding) => finding.severity === "breaking")).toBe(true);
  });

  it("flags a narrowed propertyNames enum as breaking", () => {
    const findings = compare(
      { type: "object", propertyNames: { type: "string", enum: ["a", "b"] } },
      { type: "object", propertyNames: { type: "string", enum: ["a"] } },
    );
    expect(findings).toContainEqual(
      expect.objectContaining({ code: "ENUM_NARROWED", severity: "breaking" }),
    );
  });

  it("treats an x-mcp-header mapping change as review", () => {
    const findings = compare(
      { type: "string", "x-mcp-header": "owner" },
      { type: "string", "x-mcp-header": "repo" },
    );
    expect(findings).toContainEqual(
      expect.objectContaining({ code: "MCP_HEADER_CHANGED", severity: "review" }),
    );
    expect(findings.some((finding) => finding.code === "UNKNOWN_KEYWORD_CHANGED")).toBe(false);
  });

  it("flags dependentRequired added on input as breaking", () => {
    const findings = compare(
      { type: "object", properties: { a: { type: "string" }, b: { type: "string" } } },
      {
        type: "object",
        properties: { a: { type: "string" }, b: { type: "string" } },
        dependentRequired: { a: ["b"] },
      },
    );
    expect(findings).toContainEqual(
      expect.objectContaining({ code: "DEPENDENT_REQUIRED_ADDED", severity: "breaking" }),
    );
  });

  it("treats an added known input format as breaking", () => {
    const findings = compare({ type: "string" }, { type: "string", format: "email" });
    expect(findings).toContainEqual(
      expect.objectContaining({ code: "FORMAT_ADDED", severity: "breaking" }),
    );
  });

  it("keeps an output format change as review", () => {
    const findings = compare(
      { type: "string", format: "email" },
      { type: "string", format: "uri" },
      "output",
    );
    expect(findings).toContainEqual(
      expect.objectContaining({ code: "FORMAT_CHANGED", severity: "review" }),
    );
  });

  it("ignores object key order in enum values", () => {
    const findings = compare(
      { type: "object", enum: [{ b: 2, a: 1 }] },
      { type: "object", enum: [{ a: 1, b: 2 }] },
    );
    expect(findings.filter((finding) => finding.code === "ENUM_NARROWED" || finding.code === "ENUM_WIDENED")).toEqual(
      [],
    );
  });

  it("keeps output enum widening as review", () => {
    const findings = compare(
      { type: "string", enum: ["plain"] },
      { type: "string", enum: ["plain", "markdown"] },
      "output",
    );
    expect(findings).toContainEqual(
      expect.objectContaining({ code: "ENUM_WIDENED", severity: "review" }),
    );
  });
});
