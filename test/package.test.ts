import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

describe("published package manifest", () => {
  it("keeps npm 11 bin paths that survive publish normalization", () => {
    const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8")) as {
      version: string;
      bin: Record<string, string>;
      files: string[];
      dependencies?: Record<string, string>;
      scripts: Record<string, string>;
    };
    expect(pkg.version).toBe("0.6.0");
    expect(pkg.scripts.build).toBe("node scripts/build.mjs");
    expect(pkg.dependencies ?? {}).toEqual({});
    expect(Object.keys(pkg.bin).sort()).toEqual(["mcp-catalog-compat", "mcp-compat"]);
    for (const [name, target] of Object.entries(pkg.bin)) {
      expect(target.startsWith("./"), `${name} bin must not start with ./`).toBe(false);
      expect(target.startsWith("/") || /^[A-Za-z]:/.test(target), `${name} bin must be relative`).toBe(false);
      expect(target.includes(".."), `${name} bin must stay inside the package`).toBe(false);
      expect(existsSync(join(root, target)), `${name} bin target ${target} must exist`).toBe(true);
      const source = readFileSync(join(root, target), "utf8");
      expect(source.startsWith("#!/usr/bin/env node"), `${target} must keep the node shebang`).toBe(true);
    }
    expect(pkg.files).toEqual(expect.arrayContaining(["dist", "examples", "corpus", "schemas"]));
  });
});
