import { describe, expect, it } from "vitest";
import { searchVocabulary, searchWitness } from "../src/compat/search.js";

describe("searchWitness", () => {
  const search = (schemas: unknown[], isWitness: (value: unknown) => boolean) =>
    searchWitness([{}], isWitness, () => true, { vocabulary: searchVocabulary(schemas) });

  it("tries the property names a schema declares", () => {
    const found = search([{ propertyNames: { enum: ["workspace", "cursor"] } }], (value) =>
      Object.hasOwn(Object(value), "cursor"),
    );
    expect(found).toHaveProperty("cursor");
  });

  it("tries numbers around the declared bounds", () => {
    expect(search([{ minimum: 5000 }], (value) => value === 4999)).toBe(4999);
  });

  it("tries strings around the declared lengths", () => {
    const found = search([{ maxLength: 40 }], (value) => typeof value === "string" && value.length === 41);
    expect(found).toHaveLength(41);
  });

  it("gives up when the budget is spent", () => {
    expect(searchWitness([{}], () => false, () => true, { budget: 50 })).toBeUndefined();
  });
});
