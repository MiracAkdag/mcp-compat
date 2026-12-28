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

  it("flags a dropped anyOf branch as breaking when a witness distinguishes the schemas", () => {
    const findings = compare(
      { anyOf: [{ type: "string" }, { type: "integer" }] },
      { anyOf: [{ type: "string" }] },
    );
    expect(findings).toContainEqual(
      expect.objectContaining({ code: "SCHEMA_CONTRAVENTION", severity: "breaking", witnessCertified: true }),
    );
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

  it("flags patternProperties removal on a closed object as breaking", () => {
    const findings = compare(
      { type: "object", patternProperties: { "^[a-z]+$": { type: "string" } }, additionalProperties: false },
      { type: "object", additionalProperties: false },
    );
    expect(findings).toContainEqual(
      expect.objectContaining({ code: "PATTERN_PROPERTIES_REMOVED", severity: "breaking" }),
    );
  });

  it("flags patternProperties removal on a closed object that still has a named property", () => {
    const findings = compare(
      {
        type: "object",
        properties: { id: { type: "string" } },
        required: ["id"],
        patternProperties: { "^[a-z]+$": { type: "string" } },
        additionalProperties: false,
      },
      {
        type: "object",
        properties: { id: { type: "string" } },
        required: ["id"],
        additionalProperties: false,
      },
    );
    expect(findings).toContainEqual(
      expect.objectContaining({ code: "PATTERN_PROPERTIES_REMOVED", severity: "breaking" }),
    );
  });

  it("preserves earlier allOf property minLength and minimum constraints", () => {
    expect(
      compare(
        { type: "object", properties: { name: { type: "string" } } },
        {
          allOf: [
            { type: "object", properties: { name: { type: "string", minLength: 5 } } },
            { type: "object", properties: { name: { type: "string" } } },
          ],
        },
      ).some((finding) => finding.severity === "breaking"),
    ).toBe(true);
    expect(
      compare(
        { type: "object", properties: { n: { type: "integer" } } },
        {
          allOf: [
            { type: "object", properties: { n: { type: "integer", minimum: 10 } } },
            { type: "object", properties: { n: { type: "integer" } } },
          ],
        },
      ).some((finding) => finding.severity === "breaking"),
    ).toBe(true);
  });

  it("does not flag equivalent allOf flattening as breaking", () => {
    const composed = { allOf: [{ type: "string" }, { minLength: 2 }] };
    const flat = { type: "string", minLength: 2 };
    expect(compare(composed, flat).filter((finding) => finding.severity === "breaking")).toEqual([]);
    expect(compare(flat, composed).filter((finding) => finding.severity === "breaking")).toEqual([]);
  });

  it("does not flag equivalent allOf min/max intersection as breaking", () => {
    const composed = { allOf: [{ type: "number", minimum: 0 }, { type: "number", maximum: 10 }] };
    const flat = { type: "number", minimum: 0, maximum: 10 };
    expect(compare(composed, flat).filter((finding) => finding.severity === "breaking")).toEqual([]);
    expect(compare(flat, composed).filter((finding) => finding.severity === "breaking")).toEqual([]);
  });

  it("never emits a fake certified witness for $dynamicRef", () => {
    const baseline = {
      type: "object",
      $defs: { Name: { type: "string", enum: ["plain", "markdown"] } },
      properties: { format: { $dynamicRef: "#/$defs/Name" } },
    };
    const candidate = {
      type: "object",
      $defs: { Name: { type: "string", enum: ["plain"] } },
      properties: { format: { $dynamicRef: "#/$defs/Name" } },
    };
    const findings = compare(baseline, candidate);
    expect(findings.some((finding) => finding.witnessCertified === true)).toBe(false);
    expect(findings.some((finding) => finding.severity === "breaking" || finding.severity === "review")).toBe(true);
  });

  it("treats mixed Draft-07 tuple and Draft 2020-12 prefixItems rewrites as equivalent", () => {
    const draft07 = {
      $schema: "http://json-schema.org/draft-07/schema#",
      type: "array",
      items: [{ type: "string" }],
      additionalItems: false,
    };
    const draft2020 = {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "array",
      prefixItems: [{ type: "string" }],
      items: false,
    };
    expect(compare(draft07, draft2020).filter((finding) => finding.severity === "breaking")).toEqual([]);
    expect(compare(draft2020, draft07).filter((finding) => finding.severity === "breaking")).toEqual([]);
  });

  it("treats omitted minContains as 1", () => {
    const omitted = { type: "array", items: { type: "string" }, contains: { const: "hit" } };
    expect(
      compare(omitted, { ...omitted, minContains: 1 }).filter((finding) => finding.severity === "breaking"),
    ).toEqual([]);
    expect(
      compare(omitted, { ...omitted, minContains: 0 }).filter((finding) => finding.severity === "breaking"),
    ).toEqual([]);
    expect(compare(omitted, { ...omitted, minContains: 2 }).some((finding) => finding.severity === "breaking")).toBe(
      true,
    );
  });

  it("treats integer exclusiveMinimum: 1 as equivalent to exclusiveMinimum: 1 plus minimum: 2", () => {
    expect(
      compare(
        { type: "integer", exclusiveMinimum: 1 },
        { type: "integer", exclusiveMinimum: 1, minimum: 2 },
      ).filter((finding) => finding.severity === "breaking"),
    ).toEqual([]);
  });

  it("treats number plus multipleOf: 1 exclusiveMinimum: 1 as already implying minimum: 2", () => {
    expect(
      compare(
        { type: "number", exclusiveMinimum: 1, multipleOf: 1 },
        { type: "number", exclusiveMinimum: 1, multipleOf: 1, minimum: 2 },
      ).filter((finding) => finding.severity === "breaking"),
    ).toEqual([]);
  });

  it("does not flag TYPE_ADDED when const or enum values already have that type", () => {
    expect(compare({ const: 1 }, { type: "integer" }).filter((finding) => finding.severity === "breaking")).toEqual([]);
    expect(
      compare({ enum: [1, 2] }, { type: "integer" }).filter((finding) => finding.severity === "breaking"),
    ).toEqual([]);
    expect(compare({ const: 1 }, { type: "string" }).some((finding) => finding.severity === "breaking")).toBe(true);
  });

  it("does not flag uniqueItems on an unsatisfiable integer array that contains a string", () => {
    const baseline = {
      type: "array",
      items: { type: "integer" },
      minItems: 1,
      contains: { type: "string" },
    };
    expect(
      compare(baseline, { ...baseline, uniqueItems: true }).filter((finding) => finding.severity === "breaking"),
    ).toEqual([]);
  });

  it("does not treat an output oneOf or anyOf branch drop as breaking", () => {
    expect(
      compare({ oneOf: [{ type: "string" }, { type: "integer" }] }, { oneOf: [{ type: "string" }] }, "output").filter(
        (finding) => finding.severity === "breaking",
      ),
    ).toEqual([]);
    expect(
      compare({ anyOf: [{ type: "string" }, { type: "integer" }] }, { anyOf: [{ type: "string" }] }, "output").filter(
        (finding) => finding.severity === "breaking",
      ),
    ).toEqual([]);
  });
});
