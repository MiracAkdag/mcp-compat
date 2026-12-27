# Recorded demo

This page records the CLI output from the bundled fixtures and the three-commit demo servers. Capture lists tools. It does not call them.

Public commands use `npx --yes --package=github:MiracAkdag/mcp-compat#v0.3.5 mcp-catalog-compat demo`, which resolves the bundled fixtures from any directory. `compare examples/...` does the same. `demo live` snapshots the bundled servers and runs the three-commit check without a clone. From a local build, `node dist/cli.js demo` is the same command. The recorded blocks below are the underlying `compare` output.

## Fixture split

Optional add passes. Required add fails. Description rewrite is `review`.

```text
$ mcp-catalog-compat compare examples/baseline.json examples/optional-add.json
mcp-catalog-compat  2 baseline tools, 2 candidate tools
0 breaking, 0 review, 2 compatible

COMPATIBLE MAXIMUM_RAISED search_notes /tools/search_notes/inputSchema/properties/limit
  Upper bound moved from <= 50 to <= 100.
COMPATIBLE OPTIONAL_PROPERTY_ADDED search_notes /tools/search_notes/inputSchema/properties/cursor
  Property "cursor" was added.
```

Exit `0`.

```text
$ mcp-catalog-compat compare examples/baseline.json examples/breaking.json
mcp-catalog-compat  2 baseline tools, 1 candidate tools
4 breaking, 0 review, 0 compatible

BREAKING TOOL_REMOVED list_notebooks /tools/list_notebooks
  Tool "list_notebooks" is missing from the candidate.
  fix: Keep the old name as an alias, or bump a major version and document the removal.
BREAKING ENUM_NARROWED search_notes /tools/search_notes/inputSchema/properties/format
  Candidate rejects previously accepted values: "markdown".
BREAKING REQUIRED_ADDED search_notes /tools/search_notes/inputSchema/properties/workspace
  Property "workspace" is now required. Callers that omit it will fail.
  fix: Keep "workspace" optional, or ship a new tool name.
BREAKING OUTPUT_REQUIRED_REMOVED search_notes /tools/search_notes/outputSchema/properties/total
  Output no longer guarantees required field "total".
```

Exit `1`.

```text
$ mcp-catalog-compat compare examples/baseline.json examples/description-only.json
mcp-catalog-compat  2 baseline tools, 2 candidate tools
0 breaking, 2 review, 0 compatible

REVIEW DESCRIPTION_CHANGED search_notes /tools/search_notes/description
  Description of "search_notes" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW DESCRIPTION_CHANGED list_notebooks /tools/list_notebooks/description
  Description of "list_notebooks" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
```

Exit `0`. `--fail-on review` exits `1`.

## Three commits on one launch path

The demo servers live in `examples/demo/`. Copy each revision onto the same `server.mjs` path so the lockfile launch profile stays the same. A `git diff` of `tools/list` fails on B and C. Directional `check` fails only on B. C stays green by default; `--fail-on review` fails because the description changed.

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.3.5 mcp-catalog-compat demo live
```

From a local build, the same three-commit loop is:

```bash
node dist/cli.js snapshot --out baseline.json -- node server.mjs
node dist/cli.js check baseline.json -- node server.mjs
```

Commit A, same server:

```text
mcp-catalog-compat  2 baseline tools, 2 candidate tools
0 breaking, 0 review, 0 compatible

No differences.
```

Exit `0`.

Commit B, required `workspace`, narrowed `format`, removed `list_notebooks`, dropped guaranteed `total`:

```text
mcp-catalog-compat  2 baseline tools, 1 candidate tools
4 breaking, 0 review, 0 compatible

BREAKING TOOL_REMOVED list_notebooks /tools/list_notebooks
  Tool "list_notebooks" is missing from the candidate.
  fix: Keep the old name as an alias, or bump a major version and document the removal.
BREAKING ENUM_NARROWED search_notes /tools/search_notes/inputSchema/properties/format
  Candidate rejects previously accepted values: "markdown".
BREAKING REQUIRED_ADDED search_notes /tools/search_notes/inputSchema/properties/workspace
  Property "workspace" is now required. Callers that omit it will fail.
  fix: Keep "workspace" optional, or ship a new tool name.
BREAKING OUTPUT_REQUIRED_REMOVED search_notes /tools/search_notes/outputSchema/properties/total
  Output no longer guarantees required field "total".
```

Exit `1`.

Commit C, optional `cursor`, higher `limit`, rewritten description:

```text
mcp-catalog-compat  2 baseline tools, 2 candidate tools
0 breaking, 1 review, 2 compatible

REVIEW DESCRIPTION_CHANGED search_notes /tools/search_notes/description
  Description of "search_notes" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
COMPATIBLE MAXIMUM_RAISED search_notes /tools/search_notes/inputSchema/properties/limit
  Upper bound moved from <= 50 to <= 100.
COMPATIBLE OPTIONAL_PROPERTY_ADDED search_notes /tools/search_notes/inputSchema/properties/cursor
  Property "cursor" was added.
```

Exit `0`. The same check with `--fail-on review` exits `1`.

Launching `server-a.mjs` against `server-b.mjs` or `server-c.mjs` also reports `LAUNCH_PROFILE_CHANGED`, because the lockfile records the script path. Keep one launch path when you want the catalog verdict alone.

Server details are in [examples/demo/README.md](../examples/demo/README.md).
