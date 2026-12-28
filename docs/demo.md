# Recorded demo

This page records CLI output from the bundled fixtures and the three-commit demo servers. Capture lists tools. It does not call them.

From a clone, `node dist/cli.js demo` resolves the bundled fixtures. `compare examples/...` does the same. `demo live` snapshots the bundled servers and runs the three-commit check. The blocks below are stdout from the v0.5.0 engine.

Breaking schema findings on these fixtures carry Ajv-certified witnesses. The text report prints `witness (certified)` and `proof: witness`.

## Fixture split

Optional add passes. Required add fails. Description rewrite is `review`.

```text
$ node dist/cli.js compare examples/baseline.json examples/optional-add.json
mcp-catalog-compat  2 baseline tools, 2 candidate tools
0 breaking, 0 review, 2 compatible

COMPATIBLE MAXIMUM_RAISED search_notes /tools/search_notes/inputSchema/properties/limit
  Upper bound moved from <= 50 to <= 100.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED search_notes /tools/search_notes/inputSchema/properties/cursor
  Property "cursor" was added.
  proof: proven
```

Exit `0`.

```text
$ node dist/cli.js compare examples/baseline.json examples/breaking.json
mcp-catalog-compat  2 baseline tools, 1 candidate tools
4 breaking, 0 review, 0 compatible

BREAKING TOOL_REMOVED list_notebooks /tools/list_notebooks
  Tool "list_notebooks" is missing from the candidate.
  fix: Keep the old name as an alias, or bump a major version and document the removal.
BREAKING ENUM_NARROWED search_notes /tools/search_notes/inputSchema/properties/format
  Candidate rejects previously accepted values: "markdown".
  witness (certified): {"query":"a","format":"markdown"}
  proof: witness
BREAKING REQUIRED_ADDED search_notes /tools/search_notes/inputSchema/properties/workspace
  Property "workspace" is now required. Callers that omit it will fail.
  witness (certified): {"query":"a"}
  proof: witness
  fix: Keep "workspace" optional, or ship a new tool name.
BREAKING OUTPUT_REQUIRED_REMOVED search_notes /tools/search_notes/outputSchema/properties/total
  Output no longer guarantees required field "total".
  witness (certified): {"hits":[]}
  proof: witness
```

Exit `1`. Those three witnesses are printed, and Ajv certified them. The finding severities fail default CI.

```text
$ node dist/cli.js compare examples/baseline.json examples/description-only.json
mcp-catalog-compat  2 baseline tools, 2 candidate tools
0 breaking, 2 review, 0 compatible

REVIEW DESCRIPTION_CHANGED search_notes /tools/search_notes/description
  Description of "search_notes" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW DESCRIPTION_CHANGED list_notebooks /tools/list_notebooks/description
  Description of "list_notebooks" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
```

Exit `0`. `--fail-on review` exits `1`.

`node dist/cli.js demo` runs the same three fixtures in one pass:

```text
$ node dist/cli.js demo
mcp-catalog-compat demo — optional add passes, required add fails, description rewrite is review.

== optional-add: optional add stays compatible
mcp-catalog-compat  2 baseline tools, 2 candidate tools
0 breaking, 0 review, 2 compatible

COMPATIBLE MAXIMUM_RAISED search_notes /tools/search_notes/inputSchema/properties/limit
  Upper bound moved from <= 50 to <= 100.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED search_notes /tools/search_notes/inputSchema/properties/cursor
  Property "cursor" was added.
  proof: proven
exit 0

== breaking: required add, rename, enum shrink, and lost output guarantee fail
mcp-catalog-compat  2 baseline tools, 1 candidate tools
4 breaking, 0 review, 0 compatible

BREAKING TOOL_REMOVED list_notebooks /tools/list_notebooks
  Tool "list_notebooks" is missing from the candidate.
  fix: Keep the old name as an alias, or bump a major version and document the removal.
BREAKING ENUM_NARROWED search_notes /tools/search_notes/inputSchema/properties/format
  Candidate rejects previously accepted values: "markdown".
  witness (certified): {"query":"a","format":"markdown"}
  proof: witness
BREAKING REQUIRED_ADDED search_notes /tools/search_notes/inputSchema/properties/workspace
  Property "workspace" is now required. Callers that omit it will fail.
  witness (certified): {"query":"a"}
  proof: witness
  fix: Keep "workspace" optional, or ship a new tool name.
BREAKING OUTPUT_REQUIRED_REMOVED search_notes /tools/search_notes/outputSchema/properties/total
  Output no longer guarantees required field "total".
  witness (certified): {"hits":[]}
  proof: witness
exit 1

== description-only: description rewrite stays review and does not fail default CI
mcp-catalog-compat  2 baseline tools, 2 candidate tools
0 breaking, 2 review, 0 compatible

REVIEW DESCRIPTION_CHANGED search_notes /tools/search_notes/description
  Description of "search_notes" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW DESCRIPTION_CHANGED list_notebooks /tools/list_notebooks/description
  Description of "list_notebooks" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
exit 0

Demo split matched: optional-add 0, breaking 1, description-only 0.
```

Exit `0`.

## Three commits on one launch path

The demo servers live in `examples/demo/`. Copy each revision onto the same `server.mjs` path so the lockfile launch profile stays the same. A `git diff` of `tools/list` fails on B and C. Directional `check` fails only on B. C stays green by default; `--fail-on review` fails because the description changed.

```bash
node dist/cli.js demo live
```

`demo live` writes the temporary baseline on stderr (`Wrote 2 tools to a temporary baseline`). Stdout is:

```text
mcp-catalog-compat demo live — snapshot A, check A, fail B on a required field, pass C, fail C at review.

== snapshot A
== A unchanged
mcp-catalog-compat  2 baseline tools, 2 candidate tools
0 breaking, 0 review, 0 compatible

No differences.
exit 0

== B required field and related breaks
mcp-catalog-compat  2 baseline tools, 1 candidate tools
4 breaking, 0 review, 0 compatible

BREAKING TOOL_REMOVED list_notebooks /tools/list_notebooks
  Tool "list_notebooks" is missing from the candidate.
  fix: Keep the old name as an alias, or bump a major version and document the removal.
BREAKING ENUM_NARROWED search_notes /tools/search_notes/inputSchema/properties/format
  Candidate rejects previously accepted values: "markdown".
  witness (certified): {"query":"a","format":"markdown"}
  proof: witness
BREAKING REQUIRED_ADDED search_notes /tools/search_notes/inputSchema/properties/workspace
  Property "workspace" is now required. Callers that omit it will fail.
  witness (certified): {"query":"a"}
  proof: witness
  fix: Keep "workspace" optional, or ship a new tool name.
BREAKING OUTPUT_REQUIRED_REMOVED search_notes /tools/search_notes/outputSchema/properties/total
  Output no longer guarantees required field "total".
  witness (certified): {"hits":[]}
  proof: witness
exit 1

== C optional add stays compatible
mcp-catalog-compat  2 baseline tools, 2 candidate tools
0 breaking, 1 review, 2 compatible

REVIEW DESCRIPTION_CHANGED search_notes /tools/search_notes/description
  Description of "search_notes" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
COMPATIBLE MAXIMUM_RAISED search_notes /tools/search_notes/inputSchema/properties/limit
  Upper bound moved from <= 50 to <= 100.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED search_notes /tools/search_notes/inputSchema/properties/cursor
  Property "cursor" was added.
  proof: proven
exit 0

== C description rewrite fails at review
mcp-catalog-compat  2 baseline tools, 2 candidate tools
0 breaking, 1 review, 2 compatible

REVIEW DESCRIPTION_CHANGED search_notes /tools/search_notes/description
  Description of "search_notes" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
COMPATIBLE MAXIMUM_RAISED search_notes /tools/search_notes/inputSchema/properties/limit
  Upper bound moved from <= 50 to <= 100.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED search_notes /tools/search_notes/inputSchema/properties/cursor
  Property "cursor" was added.
  proof: proven
exit 1

Live demo split matched: A 0, B 1, C 0, C review 1.
```

Commit A is unchanged. Exit `0`.

Commit B is the same four breaks as `examples/breaking.json`, with the same certified witnesses. Exit `1`.

Commit C, optional `cursor`, higher `limit`, rewritten description: default CI exits `0`; `--fail-on review` exits `1`.

Launching `server-a.mjs` against `server-b.mjs` or `server-c.mjs` also reports `LAUNCH_PROFILE_CHANGED`, because the lockfile records the script path. Keep one launch path when you want the catalog verdict alone.

Server details: [../examples/demo/README.md](../examples/demo/README.md).
