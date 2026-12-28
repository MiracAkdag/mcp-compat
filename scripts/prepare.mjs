#!/usr/bin/env node
/**
 * Rebuild when installing from a git checkout that still has TypeScript sources.
 * Published npm tarballs already contain dist/ and omit src/, so this is a no-op there.
 */
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
if (!existsSync(join(root, "src", "cli.ts"))) process.exit(0);

const buildScript = join(root, "scripts", "build.mjs");
const esbuildPkg = join(root, "node_modules", "esbuild", "package.json");
if (existsSync(buildScript) && existsSync(esbuildPkg)) {
  const bundled = spawnSync(process.execPath, [buildScript], {
    cwd: root,
    stdio: "inherit",
  });
  process.exit(bundled.status ?? 1);
}

const tsc = join(root, "node_modules", "typescript", "bin", "tsc");
if (!existsSync(tsc)) {
  process.stderr.write("typescript is required to build mcp-catalog-compat from source.\n");
  process.exit(1);
}

const result = spawnSync(process.execPath, [tsc, "-p", join(root, "tsconfig.json")], {
  cwd: root,
  stdio: "inherit",
});
process.exit(result.status ?? 1);
