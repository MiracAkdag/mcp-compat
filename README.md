# MCP tools/list breaking-change checker

Check whether yesterday's MCP clients can still call today's tools.

MCP servers change a `tools/list` catalog the way APIs change a payload: a tool rename, a newly required argument, a narrowed enum. Agents do not get a compiler error. They call the old shape and fail in the session. `mcp-catalog-compat` captures a live catalog or reads a saved one, then classifies every change as **breaking**, **review**, or **compatible**.

A failing compare looks like this:

```text
4 breaking, 0 review, 0 compatible

BREAKING TOOL_REMOVED list_notebooks /tools/list_notebooks
  Tool "list_notebooks" is missing from the candidate.
BREAKING ENUM_NARROWED search_notes /tools/search_notes/inputSchema/properties/format
  Candidate rejects previously accepted values: "markdown".
BREAKING REQUIRED_ADDED search_notes /tools/search_notes/inputSchema/properties/workspace
  Property "workspace" is now required. Callers that omit it will fail.
  fix: Keep "workspace" optional, or ship a new tool name.
BREAKING OUTPUT_REQUIRED_REMOVED search_notes /tools/search_notes/outputSchema/properties/total
  Output no longer guarantees required field "total".
```

Install-free from GitHub, from any directory:

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat demo
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat demo breaking
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat demo live
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat compare examples/baseline.json examples/breaking.json
```

`demo`, `demo live`, and `compare examples/...` resolve the fixtures and demo servers bundled with the package. They do not need a clone. `demo live` snapshots the bundled server, checks the same catalog, then fails when a required field is added.

Capture a live catalog, then check the same server:

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat snapshot --out mcp-tools.json -- npx -y @modelcontextprotocol/server-everything
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat check mcp-tools.json -- npx -y @modelcontextprotocol/server-everything
```

The GitHub repository is [MiracAkdag/mcp-compat](https://github.com/MiracAkdag/mcp-compat). The CLI name is `mcp-catalog-compat`. Public commands use the GitHub `--package=` form above.

## Directional split

This is a directional contract check. Input schemas are judged from the caller's side: the new server must still accept every argument object the old schema accepted. Output schemas are judged from the reader's side: the new result must still provide every field the old schema guaranteed.

| Change | Fixture | Default CI |
| --- | --- | --- |
| Optional `cursor` added and `limit` maximum raised | [`examples/optional-add.json`](examples/optional-add.json) | pass (`compatible`) |
| `workspace` becomes required, `markdown` leaves the enum, `list_notebooks` disappears, `total` is no longer guaranteed | [`examples/breaking.json`](examples/breaking.json) | fail (`breaking`) |
| Only the tool description is rewritten | [`examples/description-only.json`](examples/description-only.json) | pass; the finding is `review` |

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat demo optional-add
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat demo breaking
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat demo description-only
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat demo live
```

`--fail-on review` fails the description rewrite. Default CI fails only on `breaking`. The full matrix, including rows that stay `review`, is in [docs/compatibility.md](docs/compatibility.md). Search-oriented notes on `tools/list` breaks live in [docs/breaking-changes.md](docs/breaking-changes.md).

## GitHub Action

Server repositories can pin a committed baseline and fail a pull request when today's `tools/list` is no longer callable by yesterday's clients. Capture the baseline locally, commit it, and run `check` in CI. Do not rewrite the baseline from the workflow.

```yaml
on: pull_request

jobs:
  mcp-compat:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: MiracAkdag/mcp-compat@v0.4.0
        with:
          baseline: mcp-tools.json
          command: node server.js
          fail-on: breaking
```

Use `command` for a stdio server, or `url` for Streamable HTTP. Trigger the workflow with `pull_request`. See [docs/ci.md](docs/ci.md) for the committed-baseline recipe, fork pull requests, and why CI must not rewrite the baseline. Copy [`.github/workflows/example-mcp-compat.yml`](.github/workflows/example-mcp-compat.yml) into the server repo and delete the `if: false` guard. Pin `uses:` to `v0.4.0` or a commit SHA. The Action builds the checker from that tag.

## What this is not

- Not a security scanner for prompt injection.
- Not a YAML test runner that calls tools.
- Not a replacement for MCP Inspector.

Those jobs already have tools. This repository owns the compatibility question: can the old caller still call? Snapshot and check list tools. They do not invoke them.

## Source install

Clone and run from source:

```bash
git clone https://github.com/MiracAkdag/mcp-compat.git
cd mcp-compat
npm install
npm run build
node dist/cli.js compare examples/baseline.json examples/breaking.json
node dist/cli.js compare examples/baseline.json examples/optional-add.json
node dist/cli.js snapshot --out mcp-tools.json -- node path/to/server.js
node dist/cli.js check mcp-tools.json -- node path/to/server.js
```

The local binary is `dist/cli.js`. Public install-free commands use the GitHub package form above.

Recorded fixture and three-commit output is in [docs/demo.md](docs/demo.md). Search pages: [MCP tool renamed](docs/mcp-tool-renamed.md), [required parameter added](docs/required-parameter-added.md), [Cursor MCP tool renamed](docs/cursor-mcp-tool-renamed.md). The pinned `tools/list` corpus is in [corpus/README.md](corpus/README.md) and [docs/corpus-report.md](docs/corpus-report.md).

## Usage

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat compare baseline.json candidate.json
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat compare baseline.json candidate.json --json
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat compare baseline.json candidate.json --fail-on review
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat compare baseline.json candidate.json --markdown
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat compare baseline.json candidate.json --sarif

npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat snapshot --out baseline.json -- npx -y some-mcp-server
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat snapshot --http https://example.com/mcp --header "Authorization: Bearer …"
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat check baseline.json --fail-on review -- node server.js
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat check baseline.json --http https://example.com/mcp
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat update baseline.json -- node server.js
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat host baseline.json candidate.json --host claude-code --server-key notes
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat behavior --allow search_notes -- node server.js
```

Accepted catalog files:

- `{ "tools": [ ... ] }`
- a JSON-RPC `tools/list` response
- a bare array of tools
- a snapshot or lockfile written by `snapshot`

Exit codes: `0` pass, `1` findings at the fail level, `2` bad input or capture failure.

Live capture speaks both protocol eras: `2026-07-28` per-request metadata, and the older `initialize` handshake. It drains `tools/list` pagination, including an empty-string cursor. On Windows it launches `npx` through `node` and `npx-cli.js`. Details are in [docs/live-capture.md](docs/live-capture.md).

Rewrite a committed baseline only after a reviewed change, on a developer machine, with `update`. CI runs `check` and never writes the baseline. `snapshot --out` and `update` refuse to write when `CI` is set.

## What it catches today

| Change | Verdict |
| --- | --- |
| Tool removed or renamed | breaking |
| Optional input became required | breaking |
| Input type or enum narrowed | breaking |
| Input bounds tightened | breaking |
| `additionalProperties` closed | breaking |
| Required output field no longer guaranteed | breaking |
| Tool or optional input added | compatible |
| Input enum or bounds widened | compatible |
| Output type, enum, or bounds widened | review |
| Description, title, or annotation changed | review |
| `oneOf` branch required field added | breaking |
| Unproven `$ref` / unknown keyword changed | review |

Same-document local `$ref` values that point at `#/$defs/Name` or `#/definitions/Name` are inlined, then the existing rules run. `oneOf` branches are compared pairwise when the branch counts match. Remote, recursive, or unresolvable refs stay `review`. Composition the checker cannot prove is `review`, never a silent pass.

## Library

Install the GitHub package, then import:

```bash
npm install github:MiracAkdag/mcp-compat#v0.4.0
```

```ts
import { captureCatalog, compareTools, loadToolsFile } from "mcp-catalog-compat";

const live = await captureCatalog({
  transport: "stdio",
  stdio: { command: "node", args: ["server.js"] },
});

const result = compareTools(loadToolsFile("baseline.json"), live.tools);
```

`host` assembles the catalog a named client would present, then runs the same compare. `behavior` is opt-in: dry-run by default, and it calls tools only with `--call` plus an explicit `--allow` list. `readOnlyHint` is not permission. See [docs/host.md](docs/host.md) and [docs/behavior.md](docs/behavior.md).

A local playground pastes two catalogs and runs the same engine: `npm run build && npm run playground`, then open `http://127.0.0.1:4173`.

## License

MIT
