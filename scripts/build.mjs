#!/usr/bin/env node
/**
 * Emit library declarations, then bundle the CLI and library entry points so
 * published dist/cli.js and dist/index.js run without resolving node_modules.
 */
import { chmodSync, existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const tsc = join(root, "node_modules", "typescript", "bin", "tsc");

if (!existsSync(tsc)) {
  process.stderr.write("typescript is required to build mcp-catalog-compat.\n");
  process.exit(1);
}

rmSync(dist, { recursive: true, force: true });

const tscResult = spawnSync(
  process.execPath,
  [tsc, "-p", join(root, "tsconfig.json"), "--emitDeclarationOnly", "--outDir", dist],
  { cwd: root, stdio: "inherit" },
);
if ((tscResult.status ?? 1) !== 0) process.exit(tscResult.status ?? 1);
if (!existsSync(join(dist, "index.d.ts")) || !existsSync(join(dist, "cli.d.ts"))) {
  process.stderr.write("tsc --emitDeclarationOnly did not write dist/index.d.ts and dist/cli.d.ts.\n");
  process.exit(1);
}

const requireShim = `import { createRequire as __mcpCompatCreateRequire } from "node:module";
const require = __mcpCompatCreateRequire(import.meta.url);
`;

const stripEntryShebang = {
  name: "strip-entry-shebang",
  setup(build) {
    build.onLoad({ filter: /[\\/]src[\\/]cli\.ts$/ }, (args) => {
      const source = readFileSync(args.path, "utf8");
      return { contents: source.replace(/^#!.*\r?\n/, ""), loader: "ts" };
    });
  },
};

await esbuild.build({
  absWorkingDir: root,
  entryPoints: [join(root, "src", "cli.ts")],
  outfile: join(dist, "cli.js"),
  bundle: true,
  platform: "node",
  target: "node20",
  format: "esm",
  banner: { js: requireShim },
  plugins: [stripEntryShebang],
  logLevel: "info",
});

await esbuild.build({
  absWorkingDir: root,
  entryPoints: [join(root, "src", "index.ts")],
  outfile: join(dist, "index.js"),
  bundle: true,
  platform: "node",
  target: "node20",
  format: "esm",
  banner: { js: requireShim },
  logLevel: "info",
});

const cliOut = join(dist, "cli.js");
ensureSingleCliShebang(cliOut);
if (process.platform !== "win32") chmodSync(cliOut, 0o755);
removeStaleJs(dist);

function ensureSingleCliShebang(path) {
  let source = readFileSync(path, "utf8");
  while (source.startsWith("#!")) {
    const newline = source.indexOf("\n");
    source = newline === -1 ? "" : source.slice(newline + 1);
  }
  source = `#!/usr/bin/env node\n${source}`;
  writeFileSync(path, source, "utf8");
  if (!source.startsWith("#!/usr/bin/env node\n")) {
    process.stderr.write("dist/cli.js must start with #!/usr/bin/env node\\n.\n");
    process.exit(1);
  }
  const shebangLines = source.split(/\r?\n/).filter((line) => line.startsWith("#!"));
  if (shebangLines.length !== 1) {
    process.stderr.write("dist/cli.js must contain exactly one shebang line.\n");
    process.exit(1);
  }
}

function removeStaleJs(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const rel = relative(dist, path).replaceAll("\\", "/");
    if (statSync(path).isDirectory()) {
      removeStaleJs(path);
      continue;
    }
    if (name.endsWith(".js") && rel !== "cli.js" && rel !== "index.js") {
      rmSync(path, { force: true });
    }
  }
}
