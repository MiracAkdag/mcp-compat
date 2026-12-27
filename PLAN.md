# Development plan

## Why this shape

A first sketch of "MCP contract testing" lands in a crowded December 2026 field:

- snapshot diffs of `tools/list`
- schema linters and client-quirk corpora
- config doctors that only check handshake and `tools/list`
- YAML runners that call tools
- security scanners that grade descriptions
- a wave of 0–8 star repos that already ship `npx`, a GitHub Action, and SARIF

Those clones are unused. Inspector is used because it is the official way to look at a server (~11.5k stars, ~690k weekly npm downloads). Compatibility checkers that already advertised directional rules, live capture, and CI still sit at tens to hundreds of weekly downloads. Adding the same extras does not create a product.

Shipping another shallow differ would not be searchable. Shipping a deeper differ that a stranger cannot install would not either.

The durable product is a **compatibility engine** with a published directional model. Stars, if they come, come after a stranger can run that question in one command, then fail a pull request with a path `git diff` cannot express.

Interview sentence: MCP broke my agent without a type error. I wrote the checker that asks whether yesterday's caller can still call today's server.

Searchers do not type `mcp-compat`. They type `MCP breaking change`, `tools/list`, `MCP contract test`, `required parameter added`, `Cursor MCP tool renamed`. The README, topics, and docs have to use that language.

## Current position

0.3 is the first public product. The GitHub Action and `npx --package=github:MiracAkdag/mcp-compat` run without cloning. The public CLI name is `mcp-catalog-compat`.

- CLI identity `mcp-catalog-compat`
- GitHub repository `MiracAkdag/mcp-compat`, release tag `v0.4.0`
- `compare`, `snapshot`, `check`, `update`, `host`, `behavior`
- dual-era stdio and Streamable HTTP, pagination including an empty-string cursor
- lockfile `mcp-catalog-compat.lock.v1` with launch profile and auth-context names
- same-document `$ref` / `$defs` inlining
- GitHub Action, issue template, README first screen, pinned `tools/list` corpus, historical breaking pairs
- local playground

Capture lists `tools/list` twice and fails when the two listings disagree.

Unscoped npm `mcp-compat` remains unpublished on purpose: `mcpcompat` already exists, and npm treats punctuation-only variants as the same name. GitHub `mcp-compat` already names several unrelated tools, including a 185-star bundle checker and a PyPI package that does this same job.

v1 is done when a stranger can break a required field and get a red check without cloning. That loop is `mcp-catalog-compat demo`, `demo live`, then `check` against a committed baseline. The GitHub Action builds the tagged checkout.

## Product

The engine answers one question with evidence:

> Given the catalog a client used yesterday, can that client still call the catalog the server exposes today?

The first public command is not a library demo. It is the failing `tools/list` check, then the same check against a live server:

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat compare examples/baseline.json examples/breaking.json
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat snapshot --out mcp-tools.json -- npx -y some-mcp-server
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat check mcp-tools.json -- node server.js
```

`mcp-catalog-compat` is the CLI identity. Unscoped `mcp-compat` is a crowded GitHub and package name. The GitHub slug can stay `mcp-compat`. Public commands use the GitHub package form above.

Later commands keep the same verdicts:

| Command | Input | Status |
| --- | --- | --- |
| `compare` | two saved catalogs | shipped |
| `snapshot` | live stdio or HTTP server | shipped |
| `check` | baseline file + live server | shipped |
| `update` | rewrite a baseline after a reviewed change | shipped |
| `host` | named client rewrite rules | shipped |
| `behavior` | explicit allowlist of tools to call | shipped, opt-in |

Doctors prove the server started. Inspector shows today's tools. This tool is useful in the moment both of those are green and yesterday's call is no longer valid.

## Compatibility model

See [docs/adr/0001-directional-compatibility.md](docs/adr/0001-directional-compatibility.md) and [docs/compatibility.md](docs/compatibility.md).

- **Input:** backward compatible for callers. New ⊆ old is the wrong direction. The new schema must accept every instance the old schema accepted.
- **Output:** old readers keep working only if every guarantee they relied on is still present.
- **Descriptions:** review, because the model is part of the caller. A schema-identical tool with a rewritten description can change which tool the model picks.
- **Unknown:** review, never a silent compatible.
- **New tool:** compatible for callers. A new tool is not "yesterday's caller cannot call."
- **Removed or renamed tool:** breaking.

The incumbent CI recipe in 2026 is Inspector `--cli --method tools/list`, `jq` sort, `git diff --exit-code`. That fails when an optional `cursor` is added. This tool's reason to exist is the opposite verdict: optional add passes, newly required `workspace` fails, description rewrite is `review`. If a demo does not show that split in one screen, strangers have no reason to add a second checker.

Every finding keeps a stable rule id, a JSON path, and a fix. CI, issues, markdown, and SARIF share that vocabulary. Current ids include `TOOL_REMOVED`, `REQUIRED` changes, `ENUM_NARROWED`, `OUTPUT_SCHEMA_REMOVED`, `DESCRIPTION_CHANGED`, `COMPOSITION_CHANGED`, `UNKNOWN_KEYWORD_CHANGED`. Same-document `#/$defs/Name` and `#/definitions/Name` refs are inlined before the directional rules run, so a break that lived only inside `$defs` can fail default CI. Remote, recursive, or unresolvable refs stay `review`. That is still not a claim of full JSON Schema containment.

Output direction needs to be written down before 1.0. Output type widening and enum widening are `review` today. A maintainer will poke that in the first issue. Leaving it undocumented is worse than leaving `anyOf` unsolved.

`docs/compatibility.md` is the public contract, including the rows that stay `review`. A 12-row table a hiring manager can read beats a 35-rule catalog nobody adopted.

## Architecture

```
load catalog or capture tools/list
        →  canonical snapshot
        →  compareTools
              ├─ tool set
              ├─ inputSchema  (caller direction)
              ├─ outputSchema (reader direction)
              └─ description / annotations
        →  text | json | markdown | SARIF
```

Live mode already:

1. Speaks both MCP eras: `2026-07-28` discovery and legacy `initialize`.
2. Follows `nextCursor` until it is absent. An empty string cursor is a real cursor.
3. Never calls tools.
4. On Windows, launches `npx` as `node` plus `npx-cli.js`, without a shell.
5. Gives the child an environment allowlist.
6. Caps a stdio line at 1 MiB and an HTTP body at 2 MiB.
7. Refuses HTTP redirects and metadata / link-local addresses.
8. Fails closed after 256 pages or a repeated cursor.

A lockfile is a contract artifact, not a dependency pin. Hash equality is a fast path. The verdict still comes from the directional engine. CI runs `check` and never rewrites the baseline. `snapshot` / `update` refuse to write when `CI=true`.

A baseline that stores only `tools[]` cannot prove two captures are comparable. The lockfile also records protocol era and version, server identity, pagination completeness, launch profile, and auth-context names when the list is scoped. `ttlMs` and `cacheScope` belong in the lock as cache metadata. Capture lists `tools/list` twice. Two listings of the same server that disagree on names, schemas, descriptions, or `_meta` fail the capture.

## Five-minute loop

1. Open the GitHub README.
2. Run the bundled breaking example and see exit 1 with tool name, JSON path, and reason.
3. Run `demo live` to snapshot the bundled server and fail `check` after a required-field change.
4. Snapshot a local or `npx` server, then `check` the same server.
5. Copy the Action snippet into a workflow.

The smallest demo that makes a maintainer care is three commits on one fixture server:

- Commit A: optional `format`, required `query`. CI green.
- Commit B: `workspace` becomes required, `markdown` leaves the enum, `list_notebooks` disappears, output no longer guarantees `total`. CI red, with those four findings.
- Commit C: add optional `cursor` and raise `limit` maximum. Snapshot diff fails. This check passes. Then rewrite only the description. Default CI stays green; `--fail-on review` fails.

That is the whole product: direction, not diff.

## Milestones

### M0 — snapshot compare

Done on public `main`.

- Two saved catalogs
- Fixture examples
- Directional rule tests
- CI on Windows and Linux

### M1 — live catalog

Done in 0.3.

- `snapshot -- node server.js` and `--http`
- Dual-era client
- Pagination drain, including an empty-string cursor
- Canonical baseline
- Timeouts, stderr capture, no secret printing
- `check baseline.json -- node server.js`

### M2 — make the engine runnable by a stranger

This is the first public product. 0.3 has the Action, `update`, the README first screen, the compatibility matrix, the issue template, the demo fixtures, and a recorded CLI transcript.

- Installable name `mcp-catalog-compat`, `bin`, zero runtime deps, `examples/` in the package.
- README first screen: failing output, one `npx` command, one live `check`. Source install stays below. Keep the "what this is not" section.
- npm keywords in query language. GitHub description and topics use the same search language.
- Changelog names user-visible verdicts. Tagged release `v0.4.0`.
- Stable rule ids on every finding. Compatibility matrix, including `review`.
- Issue template that requires baseline JSON, candidate JSON or a server command, expected verdict, and actual verdict.
- Thin GitHub Action: committed baseline, start or point at the PR server, fail on `breaking`, print path and fix. Job summary. `pull_request`, never `pull_request_target`. Node 24. Fork PRs do not get write comments and do not receive repository secrets. Untrusted tool names are escaped so they cannot inject workflow commands.
- `update` as the only baseline rewrite. `CI=true` refuses to write.
- Unproven `$ref` / unpaired composition / unknown keywords stay `review`. Document that default CI will not fail on them. Paired `oneOf` branches use the directional rules.
- Dual-era capture, Windows spawn, secret redaction, and `review` for unproven schemas.
- Demo fixtures for optional-add vs required-add. Recorded CLI output is in [docs/demo.md](docs/demo.md).
- Distinct exit codes: `0` pass, `1` findings, `2` could not run.

### M3 — honest verdicts on real catalogs

Shipped in 0.3.

- `$defs` is a known keyword. Same-document `$ref` / `$defs` are inlined, then the existing rules run. Unresolvable or recursive refs stay `review`.
- Pairwise `anyOf` / `allOf` only when both sides have the same number of branches and each pair is comparable; otherwise `review` with a reason.
- `format` changes, tool `title` / `icons`, and a documented output-widening rule.
- Lockfile fields: era, pagination completeness, launch profile, auth-context names, `ttlMs` / `cacheScope`.
- Cache-stability check: two listings of the same server must agree enough for a host that caches `tools/list`.
- `--fail-on review` remains the way to gate description drift.
- PR comment when the event is not a fork. `--markdown` and `--sarif` exist.

M3 is also when `$ref` stopped hiding an enum shrink that default CI would miss, for refs the prover can inline.

### M4 — evidence corpus

A small pinned set is committed, with historical breaking pairs and search pages.

- Snapshots: filesystem 2.6.0, memory 2.2.4, everything 2.5.1, Context7 4.9.20, Playwright MCP 0.0.88, Chrome DevTools MCP 1.17.0, sequential-thinking 2.2.2. `time` / `git` stay skipped because those npm packages are unpublished.
- Snapshot `tools/list` only. Never call tools. Never scrape PulseMCP, mcp.so, Glama, or Smithery.
- `corpus/index.json` records capture date, protocol era, package version, and launch profile. Skipped servers belong in the index when a later capture cannot list them.
- Known breaking pairs: Playwright `0.0.71` → `0.0.72` rename, Context7 `1.0.33` → `2.0.0`, Chrome DevTools required `pageId` in `1.8.0`, GitHub MCP tool consolidation from `server-github@2025.4.8` to official `github-mcp-server@2.4.2`.
- Search pages: [MCP tool renamed](docs/mcp-tool-renamed.md), [required parameter added](docs/required-parameter-added.md), [Cursor MCP tool renamed](docs/cursor-mcp-tool-renamed.md).

The official registry listed on the order of 10^5 entries in late December 2026. That is a source of pins, not a product to rebuild, and not a claim to cover the whole universe.

### M5 — host-visible catalog

The model often does not see raw `tools/list`. Claude Code builds `mcp__<server>__<tool>` and drops names over 128 characters. Cursor has warned on combined length and rewrites dots. VS Code has a 64-character budget. Two tools named `files.read` and `files_read` can collide after a rewrite. A wire-compatible change can still disappear in a named host.

`host` applies documented rewrite and sanitizer rules for a named client, then runs the same engine. 0.3 has name-budget and collision lints for `claude-code`, `cursor`, `vscode`, and `raw`. Cursor 60 and VS Code 64 remain forum-sourced budgets, not full emulators. A faithful emulator of every host is not on the path to 1.0.

### M6 — behavior, opt-in

Schema compatibility does not prove the server returns `structuredContent` that matches `outputSchema`, or that a declared-optional argument is not required by the handler. That is a real gap and a different product.

0.3 has a separate `behavior` command. Default is dry-run. `--call` invokes only `--allow` tools. `readOnlyHint` is not authorization. Schema-generated arguments are used only when the prover can produce them. Invalid arguments must error and leave the process alive. No write tools, no default calls, no YAML runner.

## Versioning before 1.0

Users pin tools they can trust.

- Rule ids are stable.
- A verdict change is a minor bump.
- Snapshot / lockfile format is public API.
- `--fail-on` defaults do not change in a patch.
- Before 1.0, CLI flags may still move; after 1.0 they do not break inside a major.

## Later, still the same engine

- Browser playground: two catalog panes, same `compareTools` result. Live `npx some-server` stays in the CLI.
- Markdown changelog for PRs: the Action writes a job-summary table.
- Shareable side-by-side review link, after the CLI is trusted.
- Public corpus report: [docs/corpus-report.md](docs/corpus-report.md) records snapshot count, unclassified schemas, date, and era. `corpus/` remains a small pin set, not a registry.
- Optional `prompts/list` and `resources/list` if someone is actually diffing those surfaces.

A playground with no installable CLI is a demo. A CLI with no playground is still a product.

## Non-goals

These are how December 2026 clones start to look identical:

- Prompt-injection, rug-pull, or description-poison scoring
- Replacing MCP Inspector
- Protocol conformance or version matrices
- Calling tools by default, or treating `readOnlyHint` as permission
- YAML scenario runners and generated argument fuzzing
- Full JSON Schema 2020-12 equivalence, `$dynamicRef`, remote `$ref`, regex-language containment
- Faithful emulation of every host's assembled catalog
- A registry clone, hosted policy plane, or approval SaaS
- Signed snapshots, custom check plugins, per-rule YAML before anyone has a baseline file
- VS Code extension, Discord, i18n, HTML report designer
- Rust rewrite, telemetry, or wrapping the checker as an MCP server
- Kitchen-sink READMEs that promise lint + fuzz + evals + security + doctor

## Quality bar

- Every breaking rule has a fixture and a test
- README shows a failing example on the first screen
- Limitations stay in the docs, including what is still `review`
- No telemetry
- Issues get a reproduction catalog, not a schema screenshot
- Untrusted server text is treated as data
- Live capture never prints secrets
- Default CI fails on `breaking` and ignores `review`

## Success

A stranger can:

1. run one install-free command,
2. see the breaking fixture fail with a path and a fix,
3. snapshot yesterday's `tools/list`,
4. change a required field,
5. get a failing CI check that `git diff` would have gotten wrong on an optional add.

That is the whole product. Compatibility tools get used in CI long before they get Playwright-scale stars. `oasdiff` is the existence proof: about 1.5k stars and claimed tens of millions of downloads. The first users of this repo will be server authors who pin a baseline, not a star count.

Stars come after that loop works. Depth after that loop is what keeps a maintainer: dual-era capture, directional input and output rules, honest `review`, `$ref` that no longer hides a break, a corpus of real catalogs, and later the catalog a named host actually shows the model.
