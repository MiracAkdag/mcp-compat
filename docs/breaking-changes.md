# MCP breaking changes in tools/list

Searchers usually arrive here after an MCP client failed with no type error: a tool rename, a newly required parameter, a dropped enum value, or a `tools/list` catalog that no longer matches the call the agent already knows.

`mcp-catalog-compat` asks one question: given the catalog a client used yesterday, can that client still call the catalog the server exposes today?

```bash
npx mcp-catalog-compat compare examples/baseline.json examples/breaking.json
npx mcp-catalog-compat snapshot --out mcp-tools.json -- npx -y some-mcp-server
npx mcp-catalog-compat check mcp-tools.json -- node server.js
```

The GitHub repository is `MiracAkdag/mcp-compat`. The npm and `npx` name is `mcp-catalog-compat`.

## Breaking changes agents actually hit

These `tools/list` edits are breaking for yesterday's caller:

| MCP breaking change | Why the old caller fails | Rule id |
| --- | --- | --- |
| Tool renamed or removed | The host still calls the old name | `TOOL_REMOVED` |
| Required parameter added | Yesterday's arguments omit the new field | `REQUIRED_ADDED` |
| Optional parameter became required | The same arguments are now incomplete | `REQUIRED_ADDED` |
| Enum narrowed | A previously accepted value is rejected | `ENUM_NARROWED` |
| Input type narrowed | An integer field no longer accepts the old shape, or a type was added | `TYPE_NARROWED`, `TYPE_ADDED` |
| Input bounds tightened | `maximum` lowered, `minLength` raised, a `pattern` added | `MAXIMUM_LOWERED`, `MIN_LENGTH_NARROWED`, `PATTERN_ADDED` |
| `additionalProperties` closed | Callers that still send an extra key are rejected | `ADDITIONAL_PROPERTIES_CLOSED` |
| Required output field no longer guaranteed | Readers that expected `total` or another required field lose that guarantee | `OUTPUT_REQUIRED_REMOVED`, `OUTPUT_REQUIRED_WEAKENED` |
| `outputSchema` removed | Clients that validated `structuredContent` lose the declared result shape | `OUTPUT_SCHEMA_REMOVED` |

A tool rename is a remove plus an add. The new name is `compatible`. The missing old name is `breaking`.

## Changes that look like breaks in a JSON diff

A raw `tools/list` diff treats every edit as equal. MCP callers do not.

| Catalog edit | Verdict | Why |
| --- | --- | --- |
| Optional `cursor` added | compatible | Yesterday's caller can omit it |
| `limit` maximum raised | compatible | Every old argument is still accepted |
| New tool added | compatible | Yesterday's tools are still listed |
| Input enum widened | compatible | Old values remain valid |
| Description rewritten | review | The schema is unchanged; the model may pick a different tool |
| Output type or enum widened | review | Old readers may still validate the previous guarantee |

That split is the product:

```bash
npx mcp-catalog-compat compare examples/baseline.json examples/optional-add.json
npx mcp-catalog-compat compare examples/baseline.json examples/breaking.json
npx mcp-catalog-compat compare examples/baseline.json examples/description-only.json
```

Optional add passes. Required add fails. Description rewrite is `review`. Default CI fails only on `breaking`. Use `--fail-on review` to gate description drift.

## What a failing report contains

Each finding has a severity, a stable rule id, the tool name, a JSON path, and often a fix:

```text
BREAKING REQUIRED_ADDED search_notes /tools/search_notes/inputSchema/properties/workspace
  Property "workspace" is now required. Callers that omit it will fail.
  fix: Keep "workspace" optional, or ship a new tool name.
```

Exit codes: `0` pass, `1` findings at the fail level, `2` could not run.

## `$ref` can hide a tools/list break

If an enum shrink or a newly required field lives only inside `$defs`, a naive keyword walk can miss it. Local same-document `$ref` inlining is the prover for `#/$defs/Name` and `#/definitions/Name`. After a successful inline, the directional rules run on the inlined schema.

Remote refs, recursive refs, unresolvable pointers, `oneOf`, and other unproven composition stay `review`. Default CI does not fail on `review`. Details are in [compatibility.md](compatibility.md).

## CI for MCP breaking changes

Commit yesterday's catalog. On each pull request, run `check` against the server built from that revision. Do not rewrite the baseline in CI.

```yaml
on: pull_request

jobs:
  mcp-compat:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: MiracAkdag/mcp-compat@v0.3.0
        with:
          baseline: mcp-tools.json
          command: node server.js
          fail-on: breaking
```

Use `url` instead of `command` for Streamable HTTP. Never trigger this check with `pull_request_target`. See [ci.md](ci.md).

## What this page is not

This is not a prompt-injection scanner, not a YAML tool-calling runner, and not MCP Inspector. Snapshot and check list tools. They do not invoke them. Behavioral checks that call tools are opt-in and separate.

## Related docs

- [compatibility.md](compatibility.md) — full directional matrix, including `review` rows
- [live-capture.md](live-capture.md) — dual-era `tools/list` capture
- [ci.md](ci.md) — committed baseline and pull-request checks
- [mcp-tool-renamed.md](mcp-tool-renamed.md) — rename as `TOOL_REMOVED`
- [required-parameter-added.md](required-parameter-added.md) — newly required arguments
- [cursor-mcp-tool-renamed.md](cursor-mcp-tool-renamed.md) — Cursor wire names and host rewrite
- [demo.md](demo.md) — recorded CLI output
- [corpus-report.md](corpus-report.md) — pinned snapshot counts
