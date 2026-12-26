import { describe, expect, it } from "vitest";
import { LoadError, loadToolsFromUnknown } from "../src/load.js";

describe("loadToolsFromUnknown", () => {
  it("accepts a JSON-RPC tools/list result", () => {
    const tools = loadToolsFromUnknown(
      { jsonrpc: "2.0", id: 1, result: { tools: [{ name: "ping" }] } },
      "memory",
    );
    expect(tools).toHaveLength(1);
    expect(tools[0]?.name).toBe("ping");
  });

  it("rejects duplicate names", () => {
    expect(() =>
      loadToolsFromUnknown({ tools: [{ name: "ping" }, { name: "ping" }] }, "memory"),
    ).toThrow(LoadError);
  });
});
