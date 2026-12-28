import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { compareSchema } from "../src/compat/schema.js";
import { compareTools } from "../src/compat/tools.js";
import { certifyWitness, createValidator, isValidAgainst } from "../src/compat/certify.js";
import { detectDialect } from "../src/compat/dialect.js";
import { generateCandidatesFromSchema, generateCounterexample, generateMinimalValid } from "../src/compat/witness.js";
import { loadCatalogFile } from "../src/load.js";
import type { Finding, Schema, ToolDef } from "../src/types.js";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

function compare(
  baseline: Schema,
  candidate: Schema,
  direction: "input" | "output" = "input",
): Finding[] {
  const findings: Finding[] = [];
  compareSchema(baseline, candidate, direction, "export", "/schema", findings);
  return findings;
}

function breakingOf(findings: Finding[]): Finding[] {
  return findings.filter((finding) => finding.severity === "breaking");
}

function expectCertifiedBreaking(findings: Finding[], code?: string): Finding {
  const breaking = breakingOf(findings);
  expect(breaking.length).toBeGreaterThan(0);
  const match = code ? breaking.find((finding) => finding.code === code) ?? breaking[0] : breaking[0];
  expect(match).toBeDefined();
  expect(match?.witnessCertified).toBe(true);
  expect(match?.witness).not.toBeUndefined();
  return match!;
}

describe("certified schema witnesses", () => {
  it("flags additionalProperties omitted/true to a schema as breaking with a certified extra-key witness", () => {
    const baseline = { type: "object", properties: { a: { type: "string" } }, required: ["a"] };
    const candidate = {
      type: "object",
      properties: { a: { type: "string" } },
      required: ["a"],
      additionalProperties: { type: "string" },
    };
    const findings = compare(baseline, candidate);
    const finding = expectCertifiedBreaking(findings, "ADDITIONAL_PROPERTIES_NARROWED");
    expect(isValidAgainst(baseline, finding.witness)).toBe(true);
    expect(isValidAgainst(candidate, finding.witness)).toBe(false);
  });

  it("flags unevaluatedProperties omitted/true to a schema as breaking with a certified witness", () => {
    const baseline = { type: "object", properties: { a: { type: "string" } }, required: ["a"] };
    const candidate = {
      type: "object",
      properties: { a: { type: "string" } },
      required: ["a"],
      unevaluatedProperties: { type: "string" },
    };
    const findings = compare(baseline, candidate);
    expectCertifiedBreaking(findings, "UNEVALUATED_PROPERTIES_NARROWED");
  });

  it("treats exclusiveMinimum alongside a tighter minimum as a raised bound", () => {
    const findings = compare({ exclusiveMinimum: 0 }, { exclusiveMinimum: 0, minimum: 10 });
    const finding = expectCertifiedBreaking(findings, "MINIMUM_RAISED");
    expect(finding.witness).toBe(5);
  });

  it("treats exclusiveMaximum alongside a tighter maximum as a lowered bound", () => {
    const findings = compare({ exclusiveMaximum: 100, maximum: 90 }, { exclusiveMaximum: 100, maximum: 20 });
    const finding = expectCertifiedBreaking(findings, "MAXIMUM_LOWERED");
    expect(typeof finding.witness).toBe("number");
    expect(finding.witness as number).toBeGreaterThan(20);
    expect(finding.witness as number).toBeLessThanOrEqual(90);
  });

  it("honors Draft-04 boolean exclusiveMinimum", () => {
    const findings = compare(
      { $schema: "http://json-schema.org/draft-04/schema#", minimum: 0 },
      { $schema: "http://json-schema.org/draft-04/schema#", minimum: 0, exclusiveMinimum: true },
    );
    const finding = expectCertifiedBreaking(findings, "MINIMUM_RAISED");
    expect(finding.witness).toBe(0);
  });

  it("catches oneOf overlap after a widened branch", () => {
    const findings = compare(
      { oneOf: [{ maxLength: 1 }, { minLength: 3 }] },
      { oneOf: [{ maxLength: 5 }, { minLength: 3 }] },
    );
    const finding = expectCertifiedBreaking(findings);
    expect(["ONE_OF_OVERLAP", "SCHEMA_CONTRAVENTION"]).toContain(finding.code);
    expect(finding.witness).toBe("abc");
  });

  it("catches a realistic GitHub add_issue_comment oneOf overlap on input", () => {
    const baseline = {
      type: "object",
      properties: {
        owner: { type: "string" },
        repo: { type: "string" },
        issue_number: { type: "number" },
        body: { type: "string", minLength: 1 },
        reaction: { type: "string" },
      },
      required: ["owner", "repo", "issue_number"],
      oneOf: [
        { required: ["body"], not: { required: ["reaction"] } },
        { required: ["reaction"], not: { required: ["body"] } },
      ],
    };
    const candidate = {
      ...baseline,
      oneOf: [{ required: ["body"] }, { type: "object" }],
    };
    const findings = compare(baseline, candidate);
    const finding = expectCertifiedBreaking(findings);
    expect(isValidAgainst(baseline, finding.witness)).toBe(true);
    expect(isValidAgainst(candidate, finding.witness)).toBe(false);
  });

  it("never silently passes a $dynamicRef whose $defs shrank", () => {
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
    expect(findings.some((finding) => finding.severity === "breaking" || finding.severity === "review")).toBe(true);
    expect(findings.filter((finding) => finding.severity !== "compatible").length).toBeGreaterThan(0);
  });

  it("does not launder a $ref sibling assertion into review", () => {
    const baseline = {
      type: "object",
      $defs: { Token: { type: "string" } },
      properties: { p: { $ref: "#/$defs/Token", description: "token" } },
    };
    const candidate = {
      type: "object",
      $defs: { Token: { type: "string" } },
      properties: { p: { $ref: "#/$defs/Token", description: "token", minLength: 2 } },
    };
    const findings = compare(baseline, candidate);
    const finding = expectCertifiedBreaking(findings);
    expect(finding.witness).toEqual(expect.objectContaining({ p: expect.any(String) }));
    expect(String((finding.witness as { p: string }).p).length).toBeLessThan(2);
    expect(certifyWitness(baseline, candidate, { p: "a" }, "input")).toBe(true);
  });

  it("treats a singleton enum and const as equivalent", () => {
    expect(breakingOf(compare({ enum: ["a"] }, { const: "a" }))).toEqual([]);
    expect(breakingOf(compare({ const: "a" }, { enum: ["a"] }))).toEqual([]);
    expect(breakingOf(compare({ enum: ["a"] }, { const: "a" }, "output"))).toEqual([]);
  });

  it("does not flag anyOf branch redistribution as breaking", () => {
    const left = { anyOf: [{ enum: ["a"] }, { enum: ["b", "c"] }] };
    const right = { anyOf: [{ enum: ["a", "b"] }, { enum: ["c"] }] };
    expect(breakingOf(compare(left, right))).toEqual([]);
    expect(breakingOf(compare(right, left))).toEqual([]);
  });

  it("does not flag allOf flattening as breaking", () => {
    const composed = { allOf: [{ type: "string" }, { minLength: 2 }] };
    const flat = { type: "string", minLength: 2 };
    expect(breakingOf(compare(composed, flat))).toEqual([]);
    expect(breakingOf(compare(flat, composed))).toEqual([]);
  });

  it("does not flag items added to a non-array schema", () => {
    expect(breakingOf(compare({ type: "string" }, { type: "string", items: { type: "number" } }))).toEqual([]);
  });

  it("does not treat output additionalProperties true to a schema as breaking when unevaluatedProperties stays false", () => {
    const baseline = {
      type: "object",
      properties: { id: { type: "object" }, name: { type: "object" }, a: { type: "string" } },
      additionalProperties: true,
      unevaluatedProperties: false,
    };
    const candidate = {
      type: "object",
      properties: { id: { type: "object" }, name: { type: "object" }, a: { type: "string" } },
      additionalProperties: { type: "string" },
      unevaluatedProperties: false,
    };
    expect(isValidAgainst(baseline, { id: {}, name: {}, __mcp_compat_extra__: 1, a: "ok" })).toBe(true);
    expect(isValidAgainst(candidate, { id: {}, name: {}, __mcp_compat_extra__: 1, a: "ok" })).toBe(false);
    expect(isValidAgainst(candidate, { id: {}, name: {}, extra: "ok", a: "ok" })).toBe(true);
    expect(breakingOf(compare(baseline, candidate, "output"))).toEqual([]);
    expect(
      compare(baseline, candidate, "output").some(
        (finding) => finding.code === "OUTPUT_ADDITIONAL_PROPERTIES_OPENED",
      ),
    ).toBe(false);

    const inputFinding = expectCertifiedBreaking(compare(baseline, candidate), "ADDITIONAL_PROPERTIES_NARROWED");
    expect(isValidAgainst(baseline, inputFinding.witness)).toBe(true);
    expect(isValidAgainst(candidate, inputFinding.witness)).toBe(false);
  });

  it("still flags output additionalProperties false or schema to true or omitted as breaking", () => {
    const closed = { type: "object", properties: { a: { type: "string" } }, additionalProperties: false };
    const schema = { type: "object", properties: { a: { type: "string" } }, additionalProperties: { type: "string" } };
    const opened = { type: "object", properties: { a: { type: "string" } }, additionalProperties: true };
    const omitted = { type: "object", properties: { a: { type: "string" } } };

    const falseToTrue = expectCertifiedBreaking(compare(closed, opened, "output"), "OUTPUT_ADDITIONAL_PROPERTIES_OPENED");
    expect(falseToTrue.witnessDirection).toBe("output-violated");
    expect(isValidAgainst(opened, falseToTrue.witness)).toBe(true);
    expect(isValidAgainst(closed, falseToTrue.witness)).toBe(false);

    expectCertifiedBreaking(compare(closed, omitted, "output"), "OUTPUT_ADDITIONAL_PROPERTIES_OPENED");
    expectCertifiedBreaking(compare(schema, opened, "output"));
    expectCertifiedBreaking(compare(schema, omitted, "output"));
  });

  it("treats additionalProperties false and unevaluatedProperties false as equivalent on a flat object", () => {
    const closed = { type: "object", properties: { a: { type: "string" } }, additionalProperties: false };
    const unevaluated = { type: "object", properties: { a: { type: "string" } }, unevaluatedProperties: false };
    expect(breakingOf(compare(closed, unevaluated))).toEqual([]);
    expect(breakingOf(compare(unevaluated, closed))).toEqual([]);
  });

  it("applies output covariance and does not treat output additionalProperties opening as compatible", () => {
    expect(breakingOf(compare({ type: "number" }, { type: "integer" }, "output"))).toEqual([]);
    expect(breakingOf(compare(true, { type: "string" }, "output"))).toEqual([]);
    expect(breakingOf(compare({ type: "string", minLength: 1 }, { type: "string", minLength: 5 }, "output"))).toEqual([]);
    expect(
      breakingOf(compare({ not: { type: "string" } }, { not: { type: ["string", "number"] } }, "output")),
    ).toEqual([]);

    const opened = compare(
      { type: "object", properties: { a: { type: "string" } }, additionalProperties: false },
      { type: "object", properties: { a: { type: "string" } }, additionalProperties: true },
      "output",
    );
    expect(opened.some((finding) => finding.severity === "compatible" && finding.code === "ADDITIONAL_PROPERTIES_OPENED")).toBe(
      false,
    );
    expect(opened.some((finding) => finding.severity !== "compatible")).toBe(true);
    expectCertifiedBreaking(opened);
  });

  it("compares Draft-07 tuple items element by element", () => {
    const findings = compare(
      { $schema: "http://json-schema.org/draft-07/schema#", type: "array", items: [{ type: "string" }] },
      { $schema: "http://json-schema.org/draft-07/schema#", type: "array", items: [{ type: "number" }] },
    );
    expectCertifiedBreaking(findings);
  });

  it("witnesses uniqueItems, multipleOf, property counts, contains, dependentSchemas, and conditionals", () => {
    expectCertifiedBreaking(compare({ type: "array", items: { type: "string" } }, { type: "array", items: { type: "string" }, uniqueItems: true }));
    expectCertifiedBreaking(compare({ type: "integer" }, { type: "integer", multipleOf: 2 }));
    expectCertifiedBreaking(compare({ type: "object" }, { type: "object", minProperties: 1 }));
    expectCertifiedBreaking(compare({ type: "object" }, { type: "object", maxProperties: 1 }));
    expectCertifiedBreaking(
      compare({ type: "array", items: { type: "string" } }, { type: "array", items: { type: "string" }, contains: { const: "hit" } }),
    );
    expectCertifiedBreaking(
      compare(
        { type: "object", properties: { a: { type: "string" }, b: { type: "string" } } },
        {
          type: "object",
          properties: { a: { type: "string" }, b: { type: "string" } },
          dependentSchemas: { a: { required: ["b"] } },
        },
      ),
    );
    expectCertifiedBreaking(
      compare(
        { type: "object", properties: { kind: { type: "string" }, n: { type: "integer" } } },
        {
          type: "object",
          properties: { kind: { type: "string" }, n: { type: "integer" } },
          if: { properties: { kind: { const: "n" } } },
          then: { required: ["n"] },
        },
      ),
    );
  });

  it("rejects duplicate tool names and tracks taskSupport plus _meta", () => {
    const ping: ToolDef = { name: "ping", inputSchema: { type: "object" } };
    expect(() => compareTools([ping, { ...ping }], [ping])).toThrow(/Duplicate tool name "ping"/);

    const baseline: ToolDef[] = [{ name: "work", inputSchema: { type: "object" }, execution: { taskSupport: "optional" } }];
    const required: ToolDef[] = [{ name: "work", inputSchema: { type: "object" }, execution: { taskSupport: "required" } }];
    expect(compareTools(baseline, required).findings).toContainEqual(
      expect.objectContaining({ code: "TASK_SUPPORT_REQUIRED", severity: "breaking" }),
    );

    const meta = compareTools(
      [{ name: "work", inputSchema: { type: "object" }, _meta: { source: "a" } }],
      [{ name: "work", inputSchema: { type: "object" }, _meta: { source: "b" } }],
    );
    expect(meta.findings).toContainEqual(expect.objectContaining({ code: "TOOL_META_CHANGED", severity: "review" }));
  });

  it("fails closed on pathological depth and invalid schemas without throwing", () => {
    let deep: Schema = { type: "string" };
    for (let i = 0; i < 80; i += 1) {
      deep = { type: "object", properties: { child: deep } };
    }
    expect(() => compare({ type: "object" }, deep)).not.toThrow();
    const deepFindings = compare({ type: "object" }, deep);
    expect(deepFindings.some((finding) => finding.code === "SCHEMA_DEPTH_LIMIT" || finding.severity === "review")).toBe(true);

    const invalid = compare("nope" as unknown as Schema, { type: "string" });
    expect(invalid.some((finding) => finding.code === "INVALID_SCHEMA" && finding.severity === "review")).toBe(true);
  });

  it("certifies every breaking schema finding from this suite when Ajv can compile both schemas", () => {
    const cases: Array<[Schema, Schema, "input" | "output"]> = [
      [
        { type: "object", properties: { a: { type: "string" } }, required: ["a"] },
        {
          type: "object",
          properties: { a: { type: "string" } },
          required: ["a"],
          additionalProperties: { type: "string" },
        },
        "input",
      ],
      [{ exclusiveMinimum: 0 }, { exclusiveMinimum: 0, minimum: 10 }, "input"],
      [{ oneOf: [{ maxLength: 1 }, { minLength: 3 }] }, { oneOf: [{ maxLength: 5 }, { minLength: 3 }] }, "input"],
      [
        { type: "object", properties: { a: { type: "string" } }, additionalProperties: false },
        { type: "object", properties: { a: { type: "string" } } },
        "output",
      ],
      [{ type: "array", items: [{ type: "string" }] }, { type: "array", items: [{ type: "number" }] }, "input"],
    ];

    for (const [baseline, candidate, direction] of cases) {
      const findings = compare(baseline, candidate, direction);
      const oldOk = createValidator(baseline).ok;
      const newOk = createValidator(candidate).ok;
      if (!oldOk || !newOk) continue;
      for (const finding of breakingOf(findings)) {
        expect(finding.witnessCertified, `${finding.code} ${finding.path}`).toBe(true);
      }
    }
  });
});

describe("witness generator and oracle", () => {
  it("samples local $defs and certifies a generated counterexample", () => {
    const baseline = {
      $defs: { Format: { enum: ["plain", "markdown"] } },
      $ref: "#/$defs/Format",
    };
    const candidate = {
      $defs: { Format: { enum: ["plain"] } },
      $ref: "#/$defs/Format",
    };
    const samples = generateCandidatesFromSchema(baseline, { maxSamples: 8, rootSchema: baseline });
    expect(samples).toContain("markdown");
    const witness = generateCounterexample(baseline, candidate, { direction: "input" });
    expect(witness).toBe("markdown");
    expect(certifyWitness(baseline, candidate, witness, "input")).toBe(true);
  });

  it("does not silently pass Pair 233 oneOf-drop when dependentSchemas hide the object branch", () => {
    const baseline = {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      oneOf: [
        { type: "boolean" },
        {
          type: "object",
          properties: { id: { enum: ["red", "blue"] } },
          required: ["id"],
          dependentSchemas: { id: { required: ["name"] } },
        },
      ],
    };
    const candidate = {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      oneOf: [{ type: "boolean" }],
    };
    expect(isValidAgainst(baseline, { id: "red", name: "n" })).toBe(true);
    expect(isValidAgainst(candidate, { id: "red", name: "n" })).toBe(false);

    const findings = compare(baseline, candidate);
    expect(findings.length).toBeGreaterThan(0);
    expect(findings.some((finding) => finding.severity === "breaking" || finding.severity === "review")).toBe(true);
    expect(findings.filter((finding) => finding.severity !== "compatible").length).toBeGreaterThan(0);
    const breaking = breakingOf(findings);
    expect(breaking.length).toBeGreaterThan(0);
    const finding = expectCertifiedBreaking(findings);
    expect(isValidAgainst(baseline, finding.witness)).toBe(true);
    expect(isValidAgainst(candidate, finding.witness)).toBe(false);
    expect(finding.witness).toEqual(expect.objectContaining({ id: expect.any(String), name: expect.anything() }));
    expect((finding.witness as { name: unknown }).name).not.toEqual({});
  });

  it("emits clean Ajv-certified witnesses for examples/baseline.json vs examples/breaking.json", () => {
    const baseline = JSON.parse(readFileSync(join(repoRoot, "examples/baseline.json"), "utf8")) as { tools: ToolDef[] };
    const breaking = JSON.parse(readFileSync(join(repoRoot, "examples/breaking.json"), "utf8")) as { tools: ToolDef[] };
    const result = compareTools(baseline.tools, breaking.tools);
    const byCode = Object.fromEntries(
      result.findings.filter((finding) => finding.severity === "breaking").map((finding) => [finding.code, finding]),
    );

    expect(byCode.TOOL_REMOVED).toEqual(expect.objectContaining({ tool: "list_notebooks" }));

    const enumFinding = byCode.ENUM_NARROWED;
    expect(enumFinding?.witnessCertified).toBe(true);
    expect(enumFinding?.witness).toEqual(expect.objectContaining({ query: expect.any(String), format: "markdown" }));
    expect((enumFinding?.witness as { format: unknown }).format).toBe("markdown");
    expect(String((enumFinding?.witness as { query: string }).query).length).toBeGreaterThan(0);

    const requiredFinding = byCode.REQUIRED_ADDED;
    expect(requiredFinding?.witnessCertified).toBe(true);
    expect(requiredFinding?.witness).toEqual(expect.objectContaining({ query: expect.any(String) }));
    expect(requiredFinding?.witness).not.toEqual(expect.objectContaining({ workspace: expect.anything() }));

    const outputFinding = byCode.OUTPUT_REQUIRED_REMOVED;
    expect(outputFinding?.witnessCertified).toBe(true);
    expect(outputFinding?.witness).toEqual(expect.objectContaining({ hits: expect.any(Array) }));
    expect(outputFinding?.witness).not.toHaveProperty("total");
  });

  it("synthesizes wait_for witnesses that honor minItems and omit newly required pageId", () => {
    const baseline = loadCatalogFile(join(repoRoot, "corpus/pairs/chrome-devtools-mcp@1.7.0.json"));
    const candidate = loadCatalogFile(join(repoRoot, "corpus/pairs/chrome-devtools-mcp@1.8.0.json"));
    const waitBaseline = baseline.tools.find((tool) => tool.name === "wait_for")?.inputSchema as Schema;
    expect(generateMinimalValid(waitBaseline, { rootSchema: waitBaseline })).toEqual({ text: ["a"] });

    const result = compareTools(baseline.tools, candidate.tools);
    const finding = result.findings.find(
      (item) => item.code === "REQUIRED_ADDED" && item.path === "/tools/wait_for/inputSchema/properties/pageId",
    );
    expect(finding?.witnessCertified).toBe(true);
    expect(finding?.witness).toEqual({ text: ["a"] });
    expect(finding?.witness).not.toHaveProperty("pageId");
  });

  it("omits pageId from the click REQUIRED_ADDED witness instead of nesting the parent object", () => {
    const baseline = loadCatalogFile(join(repoRoot, "corpus/pairs/chrome-devtools-mcp@1.7.0.json"));
    const candidate = loadCatalogFile(join(repoRoot, "corpus/pairs/chrome-devtools-mcp@1.8.0.json"));
    const result = compareTools(baseline.tools, candidate.tools);
    const finding = result.findings.find(
      (item) => item.code === "REQUIRED_ADDED" && item.path === "/tools/click/inputSchema/properties/pageId",
    );
    expect(finding?.witnessCertified).toBe(true);
    expect(finding?.witness).toEqual({ uid: "" });
    expect(finding?.witness).not.toHaveProperty("pageId");
  });
});

describe("wave 5a output witness certification", () => {
  it("certifies an output-violated witness when oneOf widening lets the producer emit a new type", () => {
    const baseline = {
      oneOf: [{ type: "integer", minimum: 2, maximum: 14, exclusiveMaximum: 14 }, { type: "object", additionalProperties: false }],
    };
    const candidate = { oneOf: [{}, { type: "object", additionalProperties: false }] };
    const finding = expectCertifiedBreaking(compare(baseline, candidate, "output"), "ONE_OF_OVERLAP");
    expect(finding.witnessDirection).toBe("output-violated");
    expect(isValidAgainst(candidate, finding.witness)).toBe(true);
    expect(isValidAgainst(baseline, finding.witness)).toBe(false);
    expect(certifyWitness(baseline, candidate, finding.witness, "output")).toBe(true);
  });

  it("certifies a not-schema output mutation with a candidate-only value", () => {
    const baseline = { not: { type: "null" } };
    const candidate = { not: { type: "string" } };
    const finding = expectCertifiedBreaking(compare(baseline, candidate, "output"));
    expect(finding.witness).toBe(null);
    expect(isValidAgainst(candidate, finding.witness)).toBe(true);
    expect(isValidAgainst(baseline, finding.witness)).toBe(false);
  });

  it("certifies OUTPUT_REQUIRED_WEAKENED by omitting the dropped field while keeping minProperties", () => {
    const baseline = {
      type: "object",
      properties: {
        id: { type: "string" },
        name: { const: 1 },
      },
      required: ["id"],
      additionalProperties: false,
      minProperties: 1,
    };
    const candidate = {
      type: "object",
      properties: {
        id: { type: "string" },
        name: { const: 1 },
      },
      additionalProperties: false,
      minProperties: 1,
    };
    const finding = expectCertifiedBreaking(compare(baseline, candidate, "output"), "OUTPUT_REQUIRED_WEAKENED");
    expect(finding.witness).toEqual({ name: 1 });
    expect(finding.witness).not.toHaveProperty("id");
    expect(certifyWitness(baseline, candidate, finding.witness, "output")).toBe(true);
  });

  it("lifts a nested output required-field drop into a root object the candidate still produces", () => {
    const baseline = {
      type: "object",
      properties: {
        item: {
          type: "object",
          properties: { id: { type: "string" }, name: { type: "string" } },
          required: ["id", "name"],
          additionalProperties: false,
        },
      },
      required: ["item"],
      additionalProperties: false,
    };
    const candidate = {
      type: "object",
      properties: {
        item: {
          type: "object",
          properties: { id: { type: "string" }, name: { type: "string" } },
          required: ["name"],
          additionalProperties: false,
        },
      },
      required: ["item"],
      additionalProperties: false,
    };
    const finding = expectCertifiedBreaking(compare(baseline, candidate, "output"));
    expect(["OUTPUT_REQUIRED_WEAKENED", "OUTPUT_REQUIRED_REMOVED"]).toContain(finding.code);
    expect(finding.witness).toEqual({ item: { name: expect.any(String) } });
    expect((finding.witness as { item: { id?: unknown } }).item.id).toBeUndefined();
    expect(isValidAgainst(candidate, finding.witness)).toBe(true);
    expect(isValidAgainst(baseline, finding.witness)).toBe(false);
  });

  it("certifies opened output additionalProperties with a candidate-produced extra key", () => {
    const baseline = { type: "object", properties: { a: { type: "string" } }, additionalProperties: false };
    const candidate = { type: "object", properties: { a: { type: "string" } }, additionalProperties: true };
    const finding = expectCertifiedBreaking(compare(baseline, candidate, "output"), "OUTPUT_ADDITIONAL_PROPERTIES_OPENED");
    expect(isValidAgainst(candidate, finding.witness)).toBe(true);
    expect(isValidAgainst(baseline, finding.witness)).toBe(false);
  });
});

describe("wave 4a certified regressions", () => {
  it("certifies patternProperties removal on a closed object", () => {
    const baseline = {
      type: "object",
      patternProperties: { "^[a-z]+$": { type: "string" } },
      additionalProperties: false,
    };
    const candidate = { type: "object", additionalProperties: false };
    const finding = expectCertifiedBreaking(compare(baseline, candidate));
    expect(isValidAgainst(baseline, finding.witness)).toBe(true);
    expect(isValidAgainst(candidate, finding.witness)).toBe(false);
    expect(
      certifyWitness(baseline, candidate, finding.witness, "input", detectDialect(baseline), detectDialect(candidate)),
    ).toBe(true);
  });

  it("certifies patternProperties removal when a named property remains", () => {
    const baseline = {
      type: "object",
      properties: { id: { type: "string" } },
      required: ["id"],
      patternProperties: { "^[a-z]+$": { type: "string" } },
      additionalProperties: false,
    };
    const candidate = {
      type: "object",
      properties: { id: { type: "string" } },
      required: ["id"],
      additionalProperties: false,
    };
    const finding = expectCertifiedBreaking(compare(baseline, candidate));
    expect(isValidAgainst(baseline, finding.witness)).toBe(true);
    expect(isValidAgainst(candidate, finding.witness)).toBe(false);
  });

  it("certifies allOf property merge that preserves earlier minLength and minimum", () => {
    const minLengthFinding = expectCertifiedBreaking(
      compare(
        { type: "object", properties: { name: { type: "string" } } },
        {
          allOf: [
            { type: "object", properties: { name: { type: "string", minLength: 5 } } },
            { type: "object", properties: { name: { type: "string" } } },
          ],
        },
      ),
    );
    expect(String((minLengthFinding.witness as { name: string }).name).length).toBeLessThan(5);

    expectCertifiedBreaking(
      compare(
        { type: "object", properties: { n: { type: "integer" } } },
        {
          allOf: [
            { type: "object", properties: { n: { type: "integer", minimum: 10 } } },
            { type: "object", properties: { n: { type: "integer" } } },
          ],
        },
      ),
    );
  });

  it("does not treat equivalent allOf flatten or min/max intersection as breaking", () => {
    expect(breakingOf(compare({ allOf: [{ type: "string" }, { minLength: 2 }] }, { type: "string", minLength: 2 }))).toEqual(
      [],
    );
    expect(
      breakingOf(
        compare(
          { allOf: [{ type: "number", minimum: 0 }, { type: "number", maximum: 10 }] },
          { type: "number", minimum: 0, maximum: 10 },
        ),
      ),
    ).toEqual([]);
  });

  it("never emits a fake certified $dynamicRef witness", () => {
    const findings = compare(
      {
        type: "object",
        $defs: { Name: { type: "string", enum: ["plain", "markdown"] } },
        properties: { format: { $dynamicRef: "#/$defs/Name" } },
      },
      {
        type: "object",
        $defs: { Name: { type: "string", enum: ["plain"] } },
        properties: { format: { $dynamicRef: "#/$defs/Name" } },
      },
    );
    expect(findings.some((finding) => finding.witnessCertified === true)).toBe(false);
  });

  it("does not flag mixed-dialect tuple rewrites as breaking", () => {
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
    expect(breakingOf(compare(draft07, draft2020))).toEqual([]);
    expect(breakingOf(compare(draft2020, draft07))).toEqual([]);
  });

  it("certifies recursive linked-list and tree enum shrinks", () => {
    const listFinding = expectCertifiedBreaking(
      compare(
        {
          $defs: {
            Node: {
              type: "object",
              properties: { value: { type: "string", enum: ["a", "b"] }, next: { $ref: "#/$defs/Node" } },
            },
          },
          $ref: "#/$defs/Node",
        },
        {
          $defs: {
            Node: {
              type: "object",
              properties: { value: { type: "string", enum: ["a"] }, next: { $ref: "#/$defs/Node" } },
            },
          },
          $ref: "#/$defs/Node",
        },
      ),
    );
    expect(listFinding.witness).toEqual(expect.objectContaining({ value: "b" }));

    const treeBaseline = {
      $defs: {
        Tree: {
          oneOf: [
            { type: "object", properties: { kind: { const: "leaf" }, value: { enum: ["a", "b"] } }, required: ["kind"] },
            {
              type: "object",
              properties: { kind: { const: "branch" }, children: { type: "array", items: { $ref: "#/$defs/Tree" } } },
              required: ["kind", "children"],
            },
          ],
        },
      },
      type: "object",
      properties: { tree: { $ref: "#/$defs/Tree" } },
      required: ["tree"],
    };
    const treeCandidate = {
      $defs: {
        Tree: {
          oneOf: [
            { type: "object", properties: { kind: { const: "leaf" }, value: { enum: ["a"] } }, required: ["kind"] },
            {
              type: "object",
              properties: { kind: { const: "branch" }, children: { type: "array", items: { $ref: "#/$defs/Tree" } } },
              required: ["kind", "children"],
            },
          ],
        },
      },
      type: "object",
      properties: { tree: { $ref: "#/$defs/Tree" } },
      required: ["tree"],
    };
    expectCertifiedBreaking(compare(treeBaseline, treeCandidate));
  });

  it("certifies a $anchor enum shrink", () => {
    const finding = expectCertifiedBreaking(
      compare(
        { $defs: { Tok: { $anchor: "Tok", type: "string", enum: ["a", "b"] } }, $ref: "#Tok" },
        { $defs: { Tok: { $anchor: "Tok", type: "string", enum: ["a"] } }, $ref: "#Tok" },
      ),
      "ENUM_NARROWED",
    );
    expect(finding.witness).toBe("b");
  });

  it("certifies propertyNames.pattern narrowing", () => {
    const finding = expectCertifiedBreaking(
      compare(
        { type: "object", propertyNames: { pattern: "^[a-z]{1,4}$" }, additionalProperties: { type: "string" } },
        { type: "object", propertyNames: { pattern: "^[a-z]{2,4}$" }, additionalProperties: { type: "string" } },
      ),
    );
    expect(isValidAgainst({ type: "object", propertyNames: { pattern: "^[a-z]{1,4}$" }, additionalProperties: { type: "string" } }, finding.witness)).toBe(
      true,
    );
  });

  it("treats omitted minContains as 1 and minContains: 0 as a widening", () => {
    const omitted = { type: "array", items: { type: "string" }, contains: { const: "hit" } };
    expect(breakingOf(compare(omitted, { ...omitted, minContains: 1 }))).toEqual([]);
    expect(breakingOf(compare(omitted, { ...omitted, minContains: 0 }))).toEqual([]);
    expectCertifiedBreaking(compare(omitted, { ...omitted, minContains: 2 }));
  });

  it("certifies uniqueItems with a duplicate-bearing array", () => {
    const finding = expectCertifiedBreaking(
      compare(
        { type: "array", items: { type: "string" }, minItems: 1 },
        { type: "array", items: { type: "string" }, minItems: 1, uniqueItems: true },
      ),
      "UNIQUE_ITEMS_ADDED",
    );
    expect(Array.isArray(finding.witness)).toBe(true);
    const witness = finding.witness as unknown[];
    expect(witness.length).toBeGreaterThanOrEqual(2);
    expect(witness[0]).toEqual(witness[1]);
  });

  it("does not flag redundant integer minimum next to exclusiveMinimum", () => {
    expect(
      breakingOf(compare({ type: "integer", exclusiveMinimum: 1 }, { type: "integer", exclusiveMinimum: 1, minimum: 2 })),
    ).toEqual([]);
  });

  it("re-certifies every certified breaking finding against the original schemas", () => {
    const cases: Array<[Schema, Schema]> = [
      [
        { type: "object", patternProperties: { "^[a-z]+$": { type: "string" } }, additionalProperties: false },
        { type: "object", additionalProperties: false },
      ],
      [
        { type: "object", properties: { name: { type: "string" } } },
        {
          allOf: [
            { type: "object", properties: { name: { type: "string", minLength: 5 } } },
            { type: "object", properties: { name: { type: "string" } } },
          ],
        },
      ],
      [
        { $defs: { Tok: { $anchor: "Tok", type: "string", enum: ["a", "b"] } }, $ref: "#Tok" },
        { $defs: { Tok: { $anchor: "Tok", type: "string", enum: ["a"] } }, $ref: "#Tok" },
      ],
      [
        { type: "array", items: { type: "string" }, minItems: 1 },
        { type: "array", items: { type: "string" }, minItems: 1, uniqueItems: true },
      ],
      [
        { type: "object", propertyNames: { pattern: "^[a-z]{1,4}$" }, additionalProperties: { type: "string" } },
        { type: "object", propertyNames: { pattern: "^[a-z]{2,4}$" }, additionalProperties: { type: "string" } },
      ],
    ];
    for (const [baseline, candidate] of cases) {
      for (const finding of breakingOf(compare(baseline, candidate))) {
        if (finding.witnessCertified !== true) continue;
        expect(
          certifyWitness(
            baseline,
            candidate,
            finding.witness,
            "input",
            detectDialect(baseline),
            detectDialect(candidate),
          ),
          `${finding.code} ${finding.path}`,
        ).toBe(true);
      }
    }
  });
});
