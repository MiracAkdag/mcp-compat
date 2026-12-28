import { describe, expect, it } from "vitest";
import { checkPatternContainment } from "../src/compat/regex.js";
import { compareSchema } from "../src/compat/schema.js";
import { isValidAgainst } from "../src/compat/certify.js";
import type { Finding, Schema } from "../src/types.js";

function compare(baseline: Schema, candidate: Schema, direction: "input" | "output" = "input"): Finding[] {
  const findings: Finding[] = [];
  compareSchema(baseline, candidate, direction, "tool", "/schema", findings);
  return findings;
}

function str(pattern: string, extra: Record<string, unknown> = {}): Schema {
  return { type: "string", pattern, ...extra };
}

function problems(findings: Finding[]): Finding[] {
  return findings.filter((finding) => finding.severity === "breaking" || finding.severity === "review");
}

function witnessOf(from: string, to: string): string {
  const result = checkPatternContainment(from, to);
  expect(result.status).toBe("not-subset");
  if (result.status !== "not-subset") throw new Error("expected a witness");
  expect(new RegExp(from).test(result.witness)).toBe(true);
  expect(new RegExp(to).test(result.witness)).toBe(false);
  return result.witness;
}

function certified(findings: Finding[], code: string): Finding {
  const finding = findings.find((item) => item.code === code);
  expect(finding).toMatchObject({ severity: "breaking", witnessCertified: true });
  return finding!;
}

describe("checkPatternContainment", () => {
  it.each([
    ["^a+$", "^aa*$"],
    ["^[0-9]+$", "^\\d+$"],
    ["(a|b)*", "[ab]*"],
    ["^(?:ab){2}$", "^abab$"],
    ["^\\w+$", "^[A-Za-z0-9_]+$"],
    ["^.$", "^[^\\n\\r\\u2028\\u2029]$"],
    ["^[\\s\\S]$", "^[^]$"],
    ["^\\x41$", "^A$"],
    ["^a{0,2}?b$", "^a?a?b$"],
    ["^a|b$", "(?:^a)|(?:b$)"],
    ["\\.", "[.]"],
  ])("proves %s and %s equivalent", (left, right) => {
    expect(checkPatternContainment(left, right)).toEqual({ status: "subset" });
    expect(checkPatternContainment(right, left)).toEqual({ status: "subset" });
  });

  it("respects anchors and unanchored matching", () => {
    expect(checkPatternContainment("^abc$", "abc")).toEqual({ status: "subset" });
    expect(checkPatternContainment("^abc$", "^abc")).toEqual({ status: "subset" });
    expect(checkPatternContainment("^abc$", "abc$")).toEqual({ status: "subset" });
    expect(witnessOf("^abc", "^abc$")).toBe("abca");
    expect(witnessOf("abc$", "^abc$")).toBe("aabc");
    expect(witnessOf("abc", "^abc$")).toHaveLength(4);
    expect(witnessOf("^a|b$", "^a$")).toBe("b");
    expect(checkPatternContainment("a^b", "[]")).toEqual({ status: "subset" });
    expect(checkPatternContainment("a$b", "[]")).toEqual({ status: "subset" });
    expect(witnessOf("^$", "^a$")).toBe("");
  });

  it("returns a shortest readable witness", () => {
    expect(witnessOf("^[a-z]+$", "^[a-z]{3,}$")).toBe("a");
    expect(witnessOf("^\\d{4}$", "^\\d{2,3}$")).toBe("0000");
    expect(witnessOf("^foo$", "^bar$")).toBe("foo");
    expect(witnessOf("^\\s$", "^\\t$")).toBe(" ");
    expect(witnessOf("^[a-z0-9_-]+$", "^[a-z0-9_]+$")).toBe("-");
  });

  it.each([
    "(?=a)",
    "(?!a)",
    "(?<=a)b",
    "(?<!a)b",
    "(?<name>a)",
    "(a)\\1",
    "\\p{L}",
    "\\P{L}",
    "(?i:a)",
    "\\ba",
    "\\Ba",
    "\\cA",
    "\\u{41}",
    "(a",
    "a)",
    "[a",
    "[z-a]",
    "*a",
    "a{3,1}",
    "a{1000}",
    "(a{9}){9}",
    "😀",
  ])("reports %s as unknown", (pattern) => {
    expect(checkPatternContainment(pattern, "^a$").status).toBe("unknown");
    expect(checkPatternContainment("^a$", pattern).status).toBe("unknown");
  });

  it("stops at the state budget", () => {
    expect(checkPatternContainment("^(a|b)*a(a|b){10}$", "^[ab]*$", { maxStates: 20 })).toEqual({
      status: "unknown",
      reason: "Automaton state budget exceeded",
    });
  });

  it("agrees with the JavaScript engine on generated patterns", () => {
    let seed = 7;
    const pick = <T,>(items: T[]): T => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return items[seed % items.length]!;
    };
    const atoms = ["a", "b", "[ab]", "[^a]", ".", "\\w", "(a|b)", "(?:ab|^a)", "(b$|a)"];
    const quantifiers = ["", "", "*", "+", "?", "{2}", "{0,2}", "{1,}"];
    const generate = () =>
      `${pick(["", "^"])}${pick(atoms)}${pick(quantifiers)}${pick(atoms)}${pick(quantifiers)}${pick(["", "$"])}`;
    const strings = [""];
    for (let length = 1; length <= 4; length += 1) {
      for (const prefix of strings.filter((value) => value.length === length - 1)) {
        for (const ch of ["a", "b", "0", "\n"]) strings.push(prefix + ch);
      }
    }
    for (let round = 0; round < 150; round += 1) {
      const from = generate();
      const to = generate();
      const result = checkPatternContainment(from, to);
      expect(result.status, `${from} -> ${to}`).not.toBe("unknown");
      const left = new RegExp(from);
      const right = new RegExp(to);
      const counterexample = strings.find((value) => left.test(value) && !right.test(value));
      if (result.status === "subset") expect(counterexample, `${from} -> ${to}`).toBeUndefined();
      if (result.status === "not-subset" && counterexample !== undefined) {
        expect(result.witness.length, `${from} -> ${to}`).toBeLessThanOrEqual(counterexample.length);
      }
    }
  });
});

describe("pattern compatibility", () => {
  it.each([
    ["^a+$", "^aa*$"],
    ["^[0-9]+$", "^\\d+$"],
    ["(a|b)*", "[ab]*"],
  ])("emits nothing for equivalent %s and %s", (left, right) => {
    for (const direction of ["input", "output"] as const) {
      expect(compare(str(left), str(right), direction)).toEqual([]);
      expect(compare(str(right), str(left), direction)).toEqual([]);
    }
  });

  it.each([
    ["^[a-z]+$", "^[a-z0-9]+$"],
    ["^abc$", "^abc"],
  ])("treats widening %s to %s as compatible on input", (from, to) => {
    const findings = compare(str(from), str(to));
    expect(problems(findings)).toEqual([]);
    expect(findings).toContainEqual(expect.objectContaining({ code: "PATTERN_WIDENED", severity: "compatible" }));
  });

  it.each([
    ["^[a-z]+$", "^[a-z]{3,}$", "a"],
    ["^\\d{4}$", "^\\d{2,3}$", "0000"],
    ["^foo$", "^bar$", "foo"],
  ])("certifies narrowing %s to %s", (from, to, witness) => {
    const finding = certified(compare(str(from), str(to)), "PATTERN_NARROWED");
    expect(finding.witness).toBe(witness);
    expect(finding.witnessDirection).toBe("input-rejected");
  });

  it("certifies anchoring a previously unanchored pattern", () => {
    const finding = certified(compare(str("abc"), str("^abc$")), "PATTERN_NARROWED");
    expect(finding.witness).toMatch(/abc/);
    expect(finding.witness).toHaveLength(4);
  });

  it("flags a weakened output pattern", () => {
    const finding = certified(compare(str("^[a-z]{3,}$"), str("^[a-z]+$"), "output"), "PATTERN_WIDENED");
    expect(finding.witness).toBe("a");
    expect(finding.witnessDirection).toBe("output-violated");
    expect(problems(compare(str("^[a-z]+$"), str("^[a-z]{3,}$"), "output"))).toEqual([]);
  });

  it("lifts nested and length-bounded witnesses", () => {
    const wrap = (pattern: string): Schema => ({
      properties: { items: { type: "array", items: str(pattern, { minLength: 2 }) } },
    });
    const finding = certified(compare(wrap("^[a-z]+$"), wrap("^[a-z]{4,}$")), "PATTERN_NARROWED");
    expect(finding.witness).toEqual({ items: ["aa"] });
    expect(problems(compare(str("^[a-z]+$", { minLength: 3 }), str("^[a-z]{2,}$", { minLength: 3 })))).toEqual([]);
  });

  it("catches oneOf overlap caused by a widened pattern", () => {
    const finding = certified(
      compare({ oneOf: [str("^xyz+$"), str("^qqq+$")] }, { oneOf: [str("^[xyzq]+$"), str("^qqq+$")] }),
      "ONE_OF_OVERLAP",
    );
    expect(finding.witness).toBe("qqq");
  });

  it("certifies propertyNames.pattern changes", () => {
    const names = (pattern: string, value: Schema = { type: "integer" }): Schema => ({
      type: "object",
      propertyNames: { pattern },
      additionalProperties: value,
    });
    const baseline = names("^[A-Z]{5,}$");
    const candidate = names("^[A-Z]{6,}$");
    const finding = certified(compare(baseline, candidate), "PATTERN_NARROWED");
    expect(Object.keys(finding.witness as object)).toEqual(["AAAAA"]);
    expect(isValidAgainst(baseline, finding.witness)).toBe(true);
    expect(isValidAgainst(candidate, finding.witness)).toBe(false);

    const output = certified(compare(candidate, baseline, "output"), "PATTERN_WIDENED");
    expect(output.witnessDirection).toBe("output-violated");
    expect(Object.keys(output.witness as object)).toEqual(["AAAAA"]);

    const nested = (schema: Schema): Schema => ({ type: "object", properties: { map: schema } });
    const lifted = certified(compare(nested(baseline), nested(candidate)), "PATTERN_NARROWED");
    expect(lifted.witness).toHaveProperty("map.AAAAA");
  });

  it.each(["(?=a)", "(a)\\1", "\\p{L}", "a{1000}"])("keeps unsupported %s in review", (pattern) => {
    for (const direction of ["input", "output"] as const) {
      const findings = compare(str("^a$"), str(pattern), direction);
      expect(findings).toContainEqual(expect.objectContaining({ code: "PATTERN_CHANGED", severity: "review" }));
    }
  });
});
