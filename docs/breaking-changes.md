# MCP breaking changes in `tools/list`

An MCP client that already knows yesterday's catalog still calls the old shape. A tool rename, a newly required parameter, a dropped enum value, or a lost output field fails in the session. There is no compiler error.

`mcp-catalog-compat` asks one question: given the catalog a client used yesterday, can that client still call the catalog the server exposes today?

```bash
node dist/cli.js demo breaking
```

The CLI name is `mcp-catalog-compat`.

## Breaking changes agents actually hit

| Change | Why the old caller fails | Rule id |
| --- | --- | --- |
| Tool renamed or removed | The host still calls the old name | `TOOL_REMOVED` |
| Required parameter added | Yesterday's arguments omit the new field | `REQUIRED_ADDED` |
| Optional parameter became required | The same arguments are now incomplete | `REQUIRED_ADDED` |
| Enum narrowed | A previously accepted value is rejected | `ENUM_NARROWED` |
| Input type narrowed | A type the caller used is no longer accepted | `TYPE_NARROWED`, `TYPE_ADDED` |
| Input bounds tightened | `maximum` lowered, `minLength` raised, a `pattern` added, or `minimum` raised together with `exclusiveMinimum` | `MAXIMUM_LOWERED`, `MIN_LENGTH_NARROWED`, `PATTERN_ADDED`, `MINIMUM_RAISED` |
| `additionalProperties` closed | Callers that still send an extra key are rejected | `ADDITIONAL_PROPERTIES_CLOSED` |
| `additionalProperties` open → schema | Extra keys that the new schema rejects fail | `ADDITIONAL_PROPERTIES_NARROWED` |
| `oneOf` overlap | A value that matched exactly one branch now matches zero or several | `ONE_OF_OVERLAP` |
| Task execution required | Yesterday's non-task caller cannot invoke the tool | `TASK_SUPPORT_REQUIRED` |
| Required output field no longer guaranteed | Readers that expected `total` lose that guarantee | `OUTPUT_REQUIRED_REMOVED`, `OUTPUT_REQUIRED_WEAKENED` |
| `outputSchema` removed | Clients that validated `structuredContent` lose the declared result shape | `OUTPUT_SCHEMA_REMOVED` |

A tool rename is a remove plus an add. The new name is `compatible`. The missing old name is `breaking`.

A breaking schema finding can carry a witness. When Ajv certifies it, the report prints `witness (certified): {...}`.

## Real upgrades in the corpus

| Pair | Counts | Case study |
| --- | --- | --- |
| Playwright MCP `0.0.71` → `0.0.72` | 3 breaking, 2 review, 2 compatible | [mcp-tool-renamed.md](mcp-tool-renamed.md) — `browser_run_code` removed |
| Chrome DevTools MCP `1.7.0` → `1.8.0` | 27 breaking, 10 review, 2 compatible | [required-parameter-added.md](required-parameter-added.md) — `pageId` required |
| Context7 `1.0.33` → `2.0.0` | 2 breaking, 2 review, 1 compatible | [required-parameter-added.md](required-parameter-added.md) — `query` required, certified witness `{"libraryName":""}` |
| GitHub MCP `server-github@2025.4.8` → `github-mcp-server@2.4.2` | 29 breaking, 101 review, 83 compatible | [mcp-tool-renamed.md](mcp-tool-renamed.md) — nine old names removed |

Cursor host rewrite of those wire names: [cursor-mcp-tool-renamed.md](cursor-mcp-tool-renamed.md).

## Changes that look like breaks in a JSON diff

| Catalog edit | Verdict | Why |
| --- | --- | --- |
| Optional `cursor` added | compatible | Yesterday's caller can omit it |
| `limit` maximum raised | compatible | Every old argument is still accepted |
| New tool added | compatible | Yesterday's tools are still listed |
| Input enum widened | compatible | Old values remain valid |
| Description rewritten | review | The schema is unchanged; the model may pick a different tool |
| Output type or enum widened | review | Old readers may still validate the previous guarantee |
| Output type or bounds tightened | compatible | The new result is a stronger guarantee |

```bash
node dist/cli.js demo
```

Optional add passes. Required add fails. Description rewrite is `review`. Default CI fails only on `breaking`.

## What a failing report contains

```text
BREAKING REQUIRED_ADDED resolve-library-id /tools/resolve-library-id/inputSchema/properties/query
  Property "query" is now required. Callers that omit it will fail.
  witness (certified): {"libraryName":""}
  proof: witness
  fix: Keep "query" optional, or ship a new tool name.
```

Exit codes: `0` pass, `1` findings at the fail level, `2` could not run.

## `$ref` can hide a tools/list break

Same-document `$ref` inlining, including `$ref` siblings, is the prover for local pointers. `$dynamicRef` uses a static fallback when possible. Remote refs, recursive refs, unresolvable pointers, and other unproven composition stay `review`. Details: [compatibility.md](compatibility.md).

## CI

Commit yesterday's catalog. On each pull request, run `check` against the server built from that revision. Prefer `--against` with the base-branch ref so a pull request cannot rewrite the lockfile and pass. Do not rewrite the baseline in CI.

```yaml
on: pull_request

permissions:
  contents: read

jobs:
  mcp-compat:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - uses: MiracAkdag/mcp-compat@<commit-sha>
        with:
          baseline: mcp-tools.json
          command: node server.js
          fail-on: breaking
          base-ref: ${{ github.event.pull_request.base.sha }}
```

Never trigger this check with `pull_request_target`. See [ci.md](ci.md).

## What this page is not

This is not a prompt-injection scanner, not a YAML tool-calling runner, and not MCP Inspector. Snapshot and check list tools. They do not invoke them.

## Related docs

- [compatibility.md](compatibility.md) — directional matrix, witness certification, output covariance
- [rules.md](rules.md) — finding ids
- [live-capture.md](live-capture.md) — dual-era `tools/list` capture
- [ci.md](ci.md) — committed baseline, `--against`, policy waivers
- [demo.md](demo.md) — recorded CLI output
- [corpus-report.md](corpus-report.md) — pinned snapshot counts
- [mcp-tool-renamed.md](mcp-tool-renamed.md) — rename as `TOOL_REMOVED`
- [required-parameter-added.md](required-parameter-added.md) — newly required arguments
