# MCP `tools/list` breaking-change checker

Ajv-certified witness payloads. Yesterday's caller, today's catalog.

`mcp-catalog-compat` captures a live MCP `tools/list` catalog or reads a saved one, then classifies every change as **breaking**, **review**, or **compatible**. A tool rename, a newly required argument, or a narrowed enum does not produce a compiler error. The agent calls the old shape and fails in the session.

A failing compare looks like this. This is Context7 `1.0.33` → `2.0.0` from the committed corpus:

```text
mcp-catalog-compat  2 baseline tools, 2 candidate tools
2 breaking, 2 review, 1 compatible

BREAKING TOOL_REMOVED get-library-docs /tools/get-library-docs
  Tool "get-library-docs" is missing from the candidate.
  fix: Keep the old name as an alias, or bump a major version and document the removal.
BREAKING REQUIRED_ADDED resolve-library-id /tools/resolve-library-id/inputSchema/properties/query
  Property "query" is now required. Callers that omit it will fail.
  witness (certified): {"libraryName":""}
  proof: witness
  fix: Keep "query" optional, or ship a new tool name.
REVIEW DESCRIPTION_CHANGED resolve-library-id /tools/resolve-library-id/description
  Description of "resolve-library-id" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW LAUNCH_PROFILE_CHANGED /launch
  Launch profile changed. The two catalogs may not have been listed the same way.
  fix: Recapture the baseline with the same command, arguments, working directory, or URL.
COMPATIBLE TOOL_ADDED query-docs /tools/query-docs
  Tool "query-docs" was added.
```

`witness (certified)` means an independent Ajv oracle confirmed the payload: the baseline schema accepts it and the candidate schema rejects it (input), or the payload distinguishes the two output schemas. A payload that could not be certified is printed as `witness:` with `proof: heuristic`.

## Real catalogs this checker already fails

Committed historical pairs, compared with the v0.5.0 engine:

| Pair | Counts | What yesterday's caller loses |
| --- | --- | --- |
| Playwright MCP `0.0.71` → `0.0.72` | 3 breaking, 2 review, 2 compatible | `browser_run_code` is gone (`TOOL_REMOVED`). `browser_network_requests` drops `requestBody` and `requestHeaders` under `additionalProperties: false`. |
| Chrome DevTools MCP `1.7.0` → `1.8.0` | 27 breaking, 10 review, 2 compatible | Page-scoped tools such as `click` now require `pageId`. |
| Context7 `1.0.33` → `2.0.0` | 2 breaking, 2 review, 1 compatible | `get-library-docs` is gone. `resolve-library-id` now requires `query`. Certified witness: `{"libraryName":""}`. |
| GitHub MCP `@modelcontextprotocol/server-github@2025.4.8` → official `github-mcp-server@2.4.2` | 29 breaking, 101 review, 83 compatible | Nine old names disappear (`create_issue`, `get_issue`, `get_pull_request`, …). New names such as `issue_read` are `TOOL_ADDED`. |

Case studies: [docs/mcp-tool-renamed.md](docs/mcp-tool-renamed.md), [docs/required-parameter-added.md](docs/required-parameter-added.md). Pin counts: [docs/corpus-report.md](docs/corpus-report.md).

## Install and run

The CLI name is `mcp-catalog-compat`. Source lives at [MiracAkdag/mcp-compat](https://github.com/MiracAkdag/mcp-compat). The npm package `mcp-catalog-compat` is unpublished; install from a clone or from GitHub.

```bash
git clone https://github.com/MiracAkdag/mcp-compat.git
cd mcp-compat
npm ci
node dist/cli.js compare examples/baseline.json examples/breaking.json
node dist/cli.js compare corpus/pairs/context7-mcp@1.0.33.json corpus/pairs/context7-mcp@2.0.0.json
```

`dist/` is committed. After a release tag exists, pin that tag or a commit SHA. Until then, run the commit you cloned.

```bash
node dist/cli.js demo
node dist/cli.js demo breaking
node dist/cli.js demo live
node dist/cli.js snapshot --out mcp-tools.json -- npx -y @modelcontextprotocol/server-everything
node dist/cli.js check mcp-tools.json -- npx -y @modelcontextprotocol/server-everything
```

`demo`, `compare examples/...`, and `compare corpus/pairs/...` resolve fixtures bundled with the package. `snapshot` and `check` list `tools/list`. They do not call tools. Everything after `--` is the server argv and is never parsed as a checker flag.

## Directional split

Input schemas are judged from the caller: the new server must still accept every argument object the old schema accepted. Output schemas are covariant: a tighter result (`number` → `integer`, a raised `minLength`) is a stronger guarantee. A lost required field, an opened closed object, or a type the old reader cannot consume is breaking. Output widening is `review`.

| Change | Fixture | Default CI |
| --- | --- | --- |
| Optional `cursor` added and `limit` maximum raised | [`examples/optional-add.json`](examples/optional-add.json) | pass (`compatible`) |
| `workspace` becomes required, `markdown` leaves the enum, `list_notebooks` disappears, `total` is no longer guaranteed | [`examples/breaking.json`](examples/breaking.json) | fail (`breaking`) |
| Only the tool description is rewritten | [`examples/description-only.json`](examples/description-only.json) | pass; the finding is `review` |

`--fail-on review` fails the description rewrite. Default CI fails only on `breaking`. Full matrix: [docs/compatibility.md](docs/compatibility.md).

## Workflows

### `compare` with certified witnesses

```bash
node dist/cli.js compare baseline.json candidate.json
node dist/cli.js compare baseline.json candidate.json --json
node dist/cli.js compare baseline.json candidate.json --sarif
```

Each breaking schema finding can carry a witness. Certification is Ajv, not the checker's own walker.

### `check --against origin/main:mcp-tools.json`

A pull request can edit the working-tree lockfile and hide a break. `--against` loads the baseline from a git ref and never writes that file:

```bash
node dist/cli.js check mcp-tools.json --against origin/main:mcp-tools.json -- node server.js
```

`--against origin/main` uses the path of the baseline argument. The Action input `base-ref` forwards the same flag. See [docs/ci.md](docs/ci.md).

### `--policy mcp-compat.policy.json`

Waivers need `rule`, `owner`, `expires`, and `reason`. Optional `tool`, `path`, and `adr`. Wildcard `*` is rejected. An expired waiver becomes `WAIVER_EXPIRED` (`breaking`) so CI fails closed.

```bash
node dist/cli.js check mcp-tools.json --policy mcp-compat.policy.json -- node server.js
```

Schema: [schemas/policy.v1.schema.json](schemas/policy.v1.schema.json).

### `ledger` and `explain`

```bash
node dist/cli.js ledger
node dist/cli.js explain REQUIRED_ADDED
```

`ledger` prints `COMPLETENESS_LEDGER`: every JSON Schema keyword and MCP catalog field the engine knows, with status `proven` / `witnessed` / `review` / `annotation` / `excluded`. Current summary: proven 11, witnessed 37, review 18, annotation 10, excluded 12.

### GitHub Action

The Action runs the committed self-contained `dist/cli.js`. Consuming workflows do not run `npm ci`.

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
          policy: mcp-compat.policy.json
          sarif-file: mcp-compat.sarif
```

Pin `uses:` to a full commit SHA. Major tags can move. Sticky pull-request comments stay off unless `comment: true`; fork PRs never get a write comment. Trigger with `pull_request`, never `pull_request_target`. Copy [`.github/workflows/example-mcp-compat.yml`](.github/workflows/example-mcp-compat.yml) and delete the `if: false` guard.

### Consumer drift

The same `snapshot` / `check` loop works on a third-party server you consume, not only on a server you author. Capture the catalog the client used yesterday, commit it, then fail CI or a cron job when today's published server is no longer callable. Example cron recipe: [docs/ci.md](docs/ci.md).

## What this is not

- Not a security scanner for prompt injection.
- Not a YAML test runner that calls tools.
- Not a replacement for MCP Inspector.

`behavior` is opt-in: dry-run by default, and it calls tools only with `--call` plus an explicit `--allow` list. `readOnlyHint` is not permission.

## Commands

```bash
node dist/cli.js compare baseline.json candidate.json
node dist/cli.js snapshot --out baseline.json -- node server.js
node dist/cli.js snapshot --http https://example.com/mcp --header "Authorization: Bearer …"
node dist/cli.js check baseline.json -- node server.js
node dist/cli.js check baseline.json --http https://example.com/mcp
node dist/cli.js update baseline.json -- node server.js
node dist/cli.js host baseline.json candidate.json --host claude-code --server-key notes
node dist/cli.js behavior --allow search_notes -- node server.js
node dist/cli.js ledger
node dist/cli.js explain TOOL_REMOVED
```

Accepted catalog files: `{ "tools": [ ... ] }`, a JSON-RPC `tools/list` response, a bare tool array, or a lockfile written by `snapshot`.

Exit codes: `0` pass, `1` findings at the fail level, `2` bad input or capture failure.

Live capture speaks `2026-07-28` per-request metadata and the older `initialize` handshake. It drains pagination, including an empty-string cursor. Details: [docs/live-capture.md](docs/live-capture.md).

Rewrite a committed baseline only after a reviewed change, on a developer machine, with `update`. CI runs `check` and never writes the baseline. `snapshot --out` and `update` refuse to write when `CI`, `GITHUB_ACTIONS`, `TF_BUILD`, `JENKINS_URL`, `BUILDKITE`, `GITLAB_CI`, or `CIRCLECI` is set to a truthy value.

## What it catches today

| Change | Verdict |
| --- | --- |
| Tool removed or renamed | breaking |
| Optional input became required | breaking |
| Input type or enum narrowed | breaking |
| Input bounds tightened | breaking |
| `additionalProperties` closed, or open → schema | breaking |
| `oneOf` overlap after a widened branch | breaking |
| `execution.taskSupport` moved to `required` | breaking |
| Required output field no longer guaranteed | breaking |
| Tool or optional input added | compatible |
| Input enum or bounds widened | compatible |
| Output type, enum, or bounds tightened | compatible (stronger guarantee) |
| Output type, enum, or bounds widened | review |
| Description, title, annotation, or tool `_meta` changed | review |
| Unproven `$ref` / unknown keyword changed | review |

Same-document `$ref` values, including nested JSON Pointers, are inlined together with sibling keywords, then the directional rules run. `$dynamicRef` uses a static `$defs` / `$dynamicAnchor` fallback when that target is unique. Remote, recursive, or unresolvable refs stay `review`. Composition the checker cannot prove is `review`, never a silent pass.

## Library

```ts
import { captureCatalog, compareTools, loadToolsFile } from "mcp-catalog-compat";

const live = await captureCatalog({
  transport: "stdio",
  stdio: { command: "node", args: ["server.js"] },
});

const result = compareTools(loadToolsFile("baseline.json"), live.tools);
```

`host` assembles the catalog a named client would present, then runs the same compare. See [docs/host.md](docs/host.md) and [docs/behavior.md](docs/behavior.md).

JSON Schemas for the lockfile, policy file, and JSON report live in [schemas/](schemas/). Security reports: [SECURITY.md](SECURITY.md). Contribution rules, including the witness process for false negatives: [CONTRIBUTING.md](CONTRIBUTING.md).

A local playground pastes two catalogs and runs the same engine: `npm run build && npm run playground`, then open `http://127.0.0.1:4173`.

Recorded fixture output: [docs/demo.md](docs/demo.md). Finding ids: [docs/rules.md](docs/rules.md).

## License

MIT
