import { describe, expect, it } from "vitest";
import { compareCodeUnits, sha256Hex, sortKeys, stableStringify } from "../src/canonical.js";

describe("compareCodeUnits", () => {
  it("orders strings by UTF-16 code units, independent of locale", () => {
    expect(compareCodeUnits("a", "a")).toBe(0);
    expect(compareCodeUnits("a", "b")).toBe(-1);
    expect(compareCodeUnits("b", "a")).toBe(1);
    // Code-unit order: "A" (U+0041) < "_" (U+005F) < "a" (U+0061).
    // localeCompare can place these differently depending on locale.
    expect(["a", "_", "A"].sort(compareCodeUnits)).toEqual(["A", "_", "a"]);
    expect(compareCodeUnits("Z", "a")).toBe(-1);
  });
});

describe("sortKeys / stableStringify prototype safety", () => {
  it("keeps an own __proto__ key without polluting Object.prototype", () => {
    const parsed = JSON.parse('{"__proto__":{"polluted":true},"b":1,"a":2}') as Record<
      string,
      unknown
    >;
    expect(Object.prototype.hasOwnProperty.call(parsed, "__proto__")).toBe(true);

    const sorted = sortKeys(parsed) as Record<string, unknown>;
    const text = stableStringify(parsed);

    expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, "polluted")).toBe(false);

    expect(Object.prototype.hasOwnProperty.call(sorted, "__proto__")).toBe(true);
    expect(sorted["__proto__"]).toEqual({ polluted: true });
    expect(Object.getPrototypeOf(sorted)).toBeNull();

    const keys = Object.keys(sorted);
    expect(keys).toEqual(["__proto__", "a", "b"]);
    expect(keys).toEqual([...keys].sort(compareCodeUnits));

    expect(text).toContain('"__proto__"');
    expect(text).toContain('"polluted": true');
    const roundtrip = JSON.parse(text) as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(roundtrip, "__proto__")).toBe(true);
    expect(roundtrip["__proto__"]).toEqual({ polluted: true });
    expect(roundtrip["a"]).toBe(2);
    expect(roundtrip["b"]).toBe(1);
    expect(Object.keys(roundtrip).sort(compareCodeUnits)).toEqual(["__proto__", "a", "b"]);
    expect(({} as { polluted?: boolean }).polluted).toBeUndefined();
  });
});

describe("sha256Hex", () => {
  it("matches the NIST SHA-256 digest of abc", () => {
    expect(sha256Hex("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});
