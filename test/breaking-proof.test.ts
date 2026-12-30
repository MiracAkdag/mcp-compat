import { describe, expect, it } from "vitest";
import { certifyWitness } from "../src/compat/certify.js";
import { compareSchema } from "../src/compat/schema.js";
import type { Finding, Schema } from "../src/types.js";

function compare(baseline: Schema, candidate: Schema, direction: "input" | "output" = "input"): Finding[] {
  const findings: Finding[] = [];
  compareSchema(baseline, candidate, direction, "probe", "/schema", findings);
  return findings;
}

const breaking = (findings: Finding[]) => findings.filter((finding) => finding.severity === "breaking");

const idObject = {
  allOf: [{ type: "object", properties: { id: { type: "string" } } }, { required: ["id"] }],
};

/** Candidate accepts everything the baseline accepted, so nothing may be reported as breaking. */
const NOT_BREAKS: [string, Schema, Schema][] = [
  ["minimum implied by multipleOf", { type: "number", minimum: 3, multipleOf: 5 }, { type: "number", minimum: 5, multipleOf: 5 }],
  [
    "minimum implied by exclusiveMinimum and multipleOf",
    { type: "number", exclusiveMinimum: 0, maximum: 14, multipleOf: 5 },
    { type: "number", exclusiveMinimum: 0, maximum: 14, multipleOf: 5, minimum: 2 },
  ],
  ["integer implied by multipleOf", { type: "number", minimum: 2, multipleOf: 1 }, { type: "integer" }],
  ["minLength implied by pattern", { type: "string", pattern: "^\\d{4}$" }, { type: "string", pattern: "^\\d{4}$", minLength: 2 }],
  [
    "uniqueItems on an array no value satisfies",
    { type: "array", items: idObject, minItems: 1, contains: { type: "string" } },
    { type: "array", items: idObject, minItems: 1, contains: { type: "string" }, uniqueItems: true },
  ],
  [
    "required property dropped from an open object",
    { type: "object", properties: { id: { type: "boolean" } }, required: ["id"] },
    { type: "object", properties: {} },
  ],
];

/** The candidate rejects a call the baseline accepted, so a certified witness must be produced. */
const REAL_BREAKS: [string, Schema, Schema][] = [
  ["pattern added to a length-bounded string", { type: "string", minLength: 2, maxLength: 6 }, { type: "string", minLength: 2, maxLength: 6, pattern: "^[a-z]+$" }],
  [
    "open object closed, nested required values",
    {
      type: "object",
      properties: {
        id: { type: "object", properties: { id: { type: "integer", exclusiveMinimum: 1, maximum: 12 } }, required: ["id"], additionalProperties: false },
        name: { type: "boolean" },
      },
      required: ["id", "name"],
      maxProperties: 3,
    },
    {
      type: "object",
      properties: {
        id: { type: "object", properties: { id: { type: "integer", exclusiveMinimum: 1, maximum: 12 } }, required: ["id"], additionalProperties: false },
        name: { type: "boolean" },
      },
      required: ["id", "name"],
      maxProperties: 3,
      additionalProperties: false,
    },
  ],
  [
    "extra properties narrowed to string behind allOf and anyOf",
    { type: "object", properties: { id: idObject, name: { anyOf: [{ type: "integer", exclusiveMinimum: 1, exclusiveMaximum: 13 }] } }, required: ["id", "name"], maxProperties: 3 },
    { type: "object", properties: { id: idObject, name: { anyOf: [{ type: "integer", exclusiveMinimum: 1, exclusiveMaximum: 13 }] } }, required: ["id", "name"], maxProperties: 3, additionalProperties: { type: "string" } },
  ],
  [
    "string extras closed under propertyNames",
    { type: "object", properties: { id: { type: "string" } }, required: ["id"], additionalProperties: { type: "string" }, propertyNames: { pattern: "^[a-z]+$" } },
    { type: "object", properties: { id: { type: "string" } }, required: ["id"], additionalProperties: false, propertyNames: { pattern: "^[a-z]+$" } },
  ],
];

describe("a breaking schema finding is backed by a certified witness", () => {
  it.each(NOT_BREAKS)("does not report breaking: %s", (_name, baseline, candidate) => {
    expect(breaking(compare(baseline, candidate))).toEqual([]);
  });

  it.each(NOT_BREAKS)("still says something: %s", (_name, baseline, candidate) => {
    expect(compare(baseline, candidate).length).toBeGreaterThan(0);
  });

  it.each(REAL_BREAKS)("certifies: %s", (_name, baseline, candidate) => {
    const found = breaking(compare(baseline, candidate));
    expect(found.length).toBeGreaterThan(0);
    for (const finding of found) {
      expect(finding.witnessCertified, finding.code).toBe(true);
      expect(certifyWitness(baseline, candidate, finding.witness, "input")).toBe(true);
    }
  });

  it("certifies an output break behind a nested not", () => {
    const schema = (not: string) => ({ type: "object", properties: { id: { not: { type: not } } } });
    const found = breaking(compare(schema("null"), schema("string"), "output"));
    expect(found.length).toBeGreaterThan(0);
    for (const finding of found) expect(finding.witnessCertified, finding.code).toBe(true);
  });
});

const inObject = (child: Schema): Schema => ({ type: "object", properties: { n: child }, required: ["n"], additionalProperties: false });
const inArray = (child: Schema): Schema => ({ type: "array", items: child, minItems: 1 });
const inOptional = (child: Schema): Schema => ({ type: "object", properties: { n: child } });
const uuidId = { type: "string", format: "uuid" };

const NESTABLE: [string, "input" | "output", Schema, Schema][] = [
  ...REAL_BREAKS.map(([name, b, c]) => [name, "input", b, c] as [string, "input", Schema, Schema]),
  ["closed object with a bounded member", "input", { type: "object", properties: { a: { type: "integer", minimum: 100 } }, required: ["a"] }, { type: "object", properties: { a: { type: "integer", minimum: 100 } }, required: ["a"], additionalProperties: false }],
  ["required beside a formatted member", "input", { type: "object", properties: { id: uuidId, w: { type: "string" } }, required: ["id"] }, { type: "object", properties: { id: uuidId, w: { type: "string" } }, required: ["id", "w"] }],
  ["baseline that accepted nothing", "output", false, { type: "string" }],
  ["output enum widened", "output", { enum: ["alpha"] }, { enum: ["alpha", "beta"] }],
  ["output type widened", "output", { type: "string" }, { type: ["string", "null"] }],
];

describe("nesting does not turn a break into review", () => {
  describe.each([["object", inObject], ["array", inArray], ["optional member", inOptional]])("inside %s", (_kind, wrap) => {
    it.each(NESTABLE)("%s", (_name, direction, baseline, candidate) => {
      let before = baseline;
      let after = candidate;
      for (let depth = 1; depth <= 4; depth += 1) {
        before = wrap(before);
        after = wrap(after);
        const found = breaking(compare(before, after, direction));
        expect(found.length, `depth ${depth}`).toBeGreaterThan(0);
        expect(found.some((finding) => finding.witnessCertified === true), `depth ${depth}`).toBe(true);
      }
    });
  });

  it("keeps an output schema that now rejects everything breaking at any depth", () => {
    expect(breaking(compare(inObject(inObject({ type: "string" })), inObject(inObject(false)), "output"))).not.toEqual([]);
  });
});

describe("narrowing an output to nothing below the root", () => {
  const tuple = { type: "array", prefixItems: [{ type: "number" }, { type: "number" }] };
  const wrapped = (child: Schema): Schema => ({ type: "object", properties: { c: child } });

  it.each([
    ["closing a tuple", wrapped(tuple), wrapped({ ...tuple, items: false })],
    ["forbidding an optional property", wrapped({ type: "string" }), wrapped(false)],
    ["forbidding array items", wrapped({ type: "array" }), wrapped({ type: "array", items: false })],
  ])("is not breaking: %s", (_name, baseline, candidate) => {
    expect(breaking(compare(baseline, candidate, "output"))).toEqual([]);
  });

  it("is still breaking when no output can satisfy the candidate", () => {
    const forced = (child: Schema): Schema => ({ type: "object", properties: { c: child }, required: ["c"] });
    expect(breaking(compare(forced({ type: "string" }), forced(false), "output"))).not.toEqual([]);
    expect(breaking(compare({ type: "string" }, false, "output"))).not.toEqual([]);
  });
});
