# MCP `tools/list` breaking-change checker

[![CI](https://github.com/MiracAkdag/mcp-compat/actions/workflows/ci.yml/badge.svg)](https://github.com/MiracAkdag/mcp-compat/actions/workflows/ci.yml)
[![Latest Release](https://img.shields.io/github/v/release/MiracAkdag/mcp-compat)](https://github.com/MiracAkdag/mcp-compat/releases)
[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Corpus](https://img.shields.io/badge/corpus-29%20snapshots%20%C2%B7%200%20unledgered-2ea44f)](docs/corpus-report.md)

Catch MCP `tools/list` breaking changes before your agents fail — with a concrete failing payload for every break.

`mcp-catalog-compat` reads a saved MCP `tools/list` catalog or captures a live one, then classifies every change as **breaking**, **review**, or **compatible**. A tool rename, a newly required argument, or a narrowed enum does not produce a compiler error. The agent calls the old shape and fails in the session.

![mcp-catalog-compat terminal demo](assets/demo.svg)

The repository is [MiracAkdag/mcp-compat](https://github.com/MiracAkdag/mcp-compat). The CLI is `mcp-catalog-compat`. npm publishing is pending. The working public install path is GitHub `--package=`.

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat demo
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat demo breaking
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat compare corpus/pairs/context7-mcp@1.0.33.json corpus/pairs/context7-mcp@2.0.0.json
```

`demo` and `compare corpus/pairs/...` resolve catalogs bundled with the package. `snapshot` and `check` list `tools/list`. They do not call tools. Everything after `--` is the server argv and is never parsed as a checker flag.

`replay` resolves both bundled `<catalog>` and bundled `examples/traces.jsonl` from any empty directory (or reads a local traces file from your working directory):

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat replay corpus/pairs/chrome-devtools-mcp@1.8.0.json examples/traces.jsonl
```

A failing compare of Context7 `1.0.33` → `2.0.0` from the committed corpus:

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

**Caught live: AWS Marketplace regex break.** On 2026-12-28, the first live drift observatory run ([GitHub Actions run 52289468353](https://github.com/MiracAkdag/mcp-compat/actions/runs/52289468353)) found that AWS Marketplace's public HTTP MCP server had narrowed `solution_ids` on three tools from `^[a-zA-Z0-9_-]+$` to `^prodview-[a-z0-9]{13,14}$`. The NFA regex inclusion prover reported `PATTERN_NARROWED` with the shortest certified witness `{"solution_ids":["a"]}` and exited `1`. A heuristic differ, including `v0.6.0`, would have marked the regex change `review` and exited `0`. Full output and explanation: [docs/aws-marketplace-regex-break.md](docs/aws-marketplace-regex-break.md).

Committed historical pairs:

| Pair | Counts | What yesterday's caller loses |
| --- | --- | --- |
| Playwright MCP `0.0.71` → `0.0.72` | 3 breaking, 2 review, 2 compatible | `browser_run_code` is gone (`TOOL_REMOVED`). `browser_network_requests` drops `requestBody` and `requestHeaders` under `additionalProperties: false`. Certified witness: `{"static":true,"requestBody":true,"requestHeaders":true}`. |
| Chrome DevTools MCP `1.7.0` → `1.8.0` | 27 breaking, 10 review, 2 compatible | Page-scoped tools such as `click` now require `pageId`. Certified witness: `{"uid":""}`. |
| Context7 `1.0.33` → `2.0.0` | 2 breaking, 2 review, 1 compatible | `get-library-docs` is gone. `resolve-library-id` now requires `query`. Certified witness: `{"libraryName":""}`. |
| Python `mcp-server-git` `2026.7.10` → `2026.12.25` | 5 breaking, 9 review, 3 compatible | `git_add.files` gains `minItems: 1`. `git_log.max_count` gains `minimum: 1`. Certified witnesses include `{"repo_path":"","files":[]}` and `{"repo_path":"","max_count":0}`. |
| GitHub MCP `@modelcontextprotocol/server-github@2025.4.8` → official `github-mcp-server@2.4.2` | 29 breaking, 101 review, 83 compatible | Nine old names disappear (`create_issue`, `get_issue`, `get_pull_request`, …). New names such as `issue_read` are `TOOL_ADDED`. |

Case studies: [docs/aws-marketplace-regex-break.md](docs/aws-marketplace-regex-break.md), [docs/mcp-tool-renamed.md](docs/mcp-tool-renamed.md), [docs/required-parameter-added.md](docs/required-parameter-added.md). Pin counts: [docs/corpus-report.md](docs/corpus-report.md).

## Replay recorded agent calls

`replay <catalog> <traces>` checks real recorded `tools/call` arguments against a catalog. It answers which of yesterday's agent calls break on today's tools. Validation is offline Ajv. The command never starts a server and never executes a tool.

Chrome DevTools MCP `1.7.0` accepted `click` with `{ "uid": "1_1" }`. Version `1.8.0` requires `pageId`, so the same recorded call is `BROKEN INVALID_ARGUMENTS`. Playwright MCP `0.0.71` accepted `browser_run_code`; `0.0.72` removed that name, so the recorded call is `BROKEN TOOL_REMOVED`. Guide: [docs/replay.md](docs/replay.md).

[`examples/traces.jsonl`](examples/traces.jsonl) holds that `click` call and a `navigate_page` call. `replay` resolves that bundled file from any directory. Both calls are `ok` on `1.7.0` (exit `0`) and both are `BROKEN INVALID_ARGUMENTS` on `1.8.0` (exit `1`):

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat replay corpus/pairs/chrome-devtools-mcp@1.7.0.json examples/traces.jsonl
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat replay corpus/pairs/chrome-devtools-mcp@1.8.0.json examples/traces.jsonl
```

For your own recordings, pass your local traces file:

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat replay corpus/pairs/playwright-mcp@0.0.72.json my-traces.json
```

## Directional split

Input schemas are judged from the caller: the new server must still accept every argument object the old schema accepted. Output schemas are covariant: a tighter result (`number` → `integer`, a raised `minLength`) is a stronger guarantee. A lost required field, an opened closed object, or a type the old reader cannot consume is breaking. When candidate outputs break the baseline contract — a widened type, enum, or bound that produces a value yesterday's reader schema rejects — the engine emits `OUTPUT_GUARANTEE_WEAKENED` (**breaking**, exit `1`) with a certified `output-violated` witness (since v0.5.0).

| Change | Fixture | Default CI |
| --- | --- | --- |
| Optional `cursor` added and `limit` maximum raised | [`examples/optional-add.json`](examples/optional-add.json) | pass (`compatible`) |
| `workspace` becomes required, `markdown` leaves the enum, `list_notebooks` disappears, `total` is no longer guaranteed | [`examples/breaking.json`](examples/breaking.json) | fail (`breaking`) |
| Only the tool description is rewritten | [`examples/description-only.json`](examples/description-only.json) | pass; the finding is `review` |

`--fail-on review` fails the description rewrite. Default CI fails only on `breaking`. Full matrix: [docs/compatibility.md](docs/compatibility.md).

## Workflows

### `compare` with certified witnesses

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat compare baseline.json candidate.json
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat compare baseline.json candidate.json --json
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat compare baseline.json candidate.json --sarif
```

Each breaking schema finding can carry a witness. Certification is Ajv, not the checker's own walker.

### `extract-traces` from a call log

`extract-traces` turns `tools/call` requests in a JSONL, JSON, or mixed server log into replay JSONL. It runs offline and removes duplicate calls by default. `--strip-key` redacts matching argument keys, and `--no-dedupe` keeps repeats.

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat extract-traces mcp.log --out traces.jsonl --strip-key token
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat replay mcp-tools.json traces.jsonl
```

### `check --against origin/main:mcp-tools.json`

A pull request can edit the working-tree lockfile and hide a break. `--against` loads the baseline from a git ref and never writes that file:

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat check mcp-tools.json --against origin/main:mcp-tools.json -- node server.js
```

`--against origin/main` uses the path of the baseline argument. The Action input `base-ref` forwards the same flag. See [docs/ci.md](docs/ci.md).

### `--policy mcp-compat.policy.json`

Waivers need `rule`, `owner`, `expires`, and `reason`. Optional `tool`, `path`, and `adr`. Wildcard `*` is rejected. An expired waiver becomes `WAIVER_EXPIRED` (`breaking`) so CI fails closed.

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat check mcp-tools.json --policy mcp-compat.policy.json -- node server.js
```

Schema: [schemas/policy.v1.schema.json](schemas/policy.v1.schema.json).

### `ledger` and `explain`

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat ledger
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat explain REQUIRED_ADDED
```

`ledger` prints `COMPLETENESS_LEDGER`: every JSON Schema keyword and MCP catalog field the engine knows, with status `proven` / `witnessed` / `review` / `annotation` / `excluded`. Current summary: proven 11, witnessed 38, review 18, annotation 10, excluded 12.

### GitHub Action

The Action runs the committed self-contained `dist/cli.js`. Consuming workflows skip `npm ci`.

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
      - uses: MiracAkdag/mcp-compat@v0.7.0
        with:
          baseline: mcp-tools.json
          command: node server.js
          fail-on: breaking
          base-ref: ${{ github.event.pull_request.base.sha }}
          policy: mcp-compat.policy.json
          sarif-file: mcp-compat.sarif
```

Pin `uses:` to a full commit SHA for the strongest supply-chain pin. `v0.7.0` is the release tag. Major tags can move. Sticky pull-request comments stay off unless `comment: true`; fork PRs never get a write comment. Trigger with `pull_request`, never `pull_request_target`. Copy [`.github/workflows/example-mcp-compat.yml`](.github/workflows/example-mcp-compat.yml) and delete the `if: false` guard.

### Weekly drift observatory

[`.github/workflows/corpus-drift.yml`](.github/workflows/corpus-drift.yml) re-checks the pinned public HTTP catalogs every Monday at 06:00 UTC, and on `workflow_dispatch`. The job runs `check` only. It never rewrites `corpus/` and never commits. Permissions stay `contents: read`. The same `snapshot` / `check` loop works on a third-party server you consume: capture yesterday's catalog, commit it, then fail CI or a cron job when today's published server is no longer callable. Example cron recipe: [docs/ci.md](docs/ci.md).

## Verification

Schema-compare soundness is a **sample oracle**, not a proof of universal JSON Schema containment.

The seeded dual-strategy campaign (`node scripts/fuzz-oracle.mjs`, seed `0x5eed2026`) currently reports:

- sample oracle, **146 Ajv-confirmed breaks / 1000 pairs (14.6%)** (600 input + 400 output, 30 mixed-dialect)
- **0 observed silent FNs under that oracle**
- 0 false witnesses, 0 decidable misses
- witness certification 201/214 breaking findings (93.9%; input 144/156, output 57/58; includes `pattern` mutations)

The oracle compiles each original schema with Ajv under that schema's own `$schema` dialect. An Ajv-confirmed input break (`old` accepts, `new` rejects) or output break (`new` accepts, `old` rejects) must not be reported as `compatible`. This does not prove universal JSON Schema containment. Labeled corpus pairs and the completeness ledger live in [docs/corpus-report.md](docs/corpus-report.md).

## From source

Clone when you need a local checkout. Public use does not require it.

```bash
git clone https://github.com/MiracAkdag/mcp-compat.git
cd mcp-compat
npm ci
node dist/cli.js compare examples/baseline.json examples/breaking.json
node dist/cli.js compare corpus/pairs/context7-mcp@1.0.33.json corpus/pairs/context7-mcp@2.0.0.json
node dist/cli.js replay corpus/pairs/chrome-devtools-mcp@1.8.0.json examples/traces.jsonl
node dist/cli.js demo
node dist/cli.js demo breaking
node dist/cli.js demo live
node dist/cli.js snapshot --out mcp-tools.json -- npx -y @modelcontextprotocol/server-everything
node dist/cli.js check mcp-tools.json -- npx -y @modelcontextprotocol/server-everything
```

`dist/` is committed. Pin a release tag or a commit SHA.

## What this is not

- A security scanner for prompt injection.
- A YAML test runner that calls tools.
- A replacement for MCP Inspector.

`behavior` is opt-in: dry-run by default, and it calls tools only with `--call` plus an explicit `--allow` list. `readOnlyHint` is not permission.

## Commands

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat compare baseline.json candidate.json
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat replay catalog.json traces.jsonl
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat extract-traces mcp.log --out traces.jsonl
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat snapshot --out baseline.json -- node server.js
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat snapshot --http https://example.com/mcp --header "Authorization: Bearer …"
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat check baseline.json -- node server.js
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat check baseline.json --http https://example.com/mcp
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat update baseline.json -- node server.js
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat host baseline.json candidate.json --host claude-code --server-key notes
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat behavior --allow search_notes -- node server.js
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat ledger
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat explain TOOL_REMOVED
```

Accepted catalog files: `{ "tools": [ ... ] }`, a JSON-RPC `tools/list` response, a bare tool array, or a lockfile written by `snapshot`. Traces: a JSON array, `{ "traces": [ ... ] }`, or JSONL. Schema: [schemas/traces.v1.schema.json](schemas/traces.v1.schema.json).

Exit codes: `0` pass, `1` findings at the fail level, `2` bad input or capture failure.

Live capture speaks `2026-07-28` per-request metadata and the older `initialize` handshake. It drains pagination, including an empty-string cursor. HTTP capture pins the connection to the DNS address it validated, which closes DNS rebinding. Details: [docs/live-capture.md](docs/live-capture.md).

Rewrite a committed baseline only after a reviewed change, on a developer machine, with `update`. CI runs `check` and never writes the baseline. `snapshot --out` and `update` refuse to write when `CI`, `GITHUB_ACTIONS`, `TF_BUILD`, `JENKINS_URL`, `BUILDKITE`, `GITLAB_CI`, or `CIRCLECI` is set to a truthy value.

## What it catches today

| Change | Verdict |
| --- | --- |
| Tool removed or renamed | breaking |
| Optional input became required | breaking |
| Input type or enum narrowed | breaking |
| Input bounds tightened | breaking |
| Input `pattern` narrowed | breaking |
| `additionalProperties` closed, or open → schema | breaking |
| `oneOf` overlap after a widened branch | breaking |
| `execution.taskSupport` moved to `required` | breaking |
| Required output field no longer guaranteed | breaking |
| Tool or optional input added | compatible |
| Input enum, bounds, or `pattern` widened | compatible |
| Output type, enum, or bounds tightened | compatible (stronger guarantee) |
| Output type, enum, or bounds widened so the candidate can produce a value the baseline reader rejects | breaking (`OUTPUT_GUARANTEE_WEAKENED`) |
| Description, title, annotation, or tool `_meta` changed | review |
| Unproven `$ref` / unknown keyword changed | review |
| `pattern` change outside the supported regex fragment | review |

Same-document `$ref` values, including nested JSON Pointers, are inlined together with sibling keywords, then the directional rules run. `$dynamicRef` uses a static `$defs` / `$dynamicAnchor` fallback when that target is unique. Remote, recursive, or unresolvable refs stay `review`. Composition the checker cannot prove is `review`, never a silent pass. Changed `pattern` values are decided by an NFA regex inclusion prover, and equivalent rewrites produce no finding.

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

JSON Schemas for the lockfile, policy file, traces, and JSON report live in [schemas/](schemas/). Security reports: [SECURITY.md](SECURITY.md). Contribution rules, including the witness process for false negatives: [CONTRIBUTING.md](CONTRIBUTING.md).

A local playground pastes two catalogs and runs the same engine: `npm run build && npm run playground`, then open `http://127.0.0.1:4173`.

Recorded fixture output: [docs/demo.md](docs/demo.md). Finding ids: [docs/rules.md](docs/rules.md). Replay: [docs/replay.md](docs/replay.md).

## License

MIT
