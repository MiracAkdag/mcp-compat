# mcp-catalog-compat

[![CI](https://github.com/MiracAkdag/mcp-compat/actions/workflows/ci.yml/badge.svg)](https://github.com/MiracAkdag/mcp-compat/actions/workflows/ci.yml)
[![Latest Release](https://img.shields.io/github/v/release/MiracAkdag/mcp-compat)](https://github.com/MiracAkdag/mcp-compat/releases)
[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Corpus](https://img.shields.io/badge/corpus-29%20snapshots%20%C2%B7%200%20unledgered-2ea44f)](docs/corpus-report.md)

**Know which MCP server upgrade breaks your calls, before your agent finds out.**

An MCP server can rename a tool, require a new argument or narrow an enum, and nothing fails until an agent makes the old call in the middle of a session. `mcp-catalog-compat` records what every server in your MCP client config offers today, then tells you whether a call that worked yesterday still works, and shows the call that does not.

```bash
# in a project with .mcp.json, .cursor/mcp.json or .vscode/mcp.json
npx --yes --package=github:MiracAkdag/mcp-compat mcp-catalog-compat lock
git add mcp.lock.json

# later, or in CI
npx --yes --package=github:MiracAkdag/mcp-compat mcp-catalog-compat verify
```

This is real output after moving Playwright MCP from `0.0.71` to `0.0.72` in a config with three servers (shortened at `...`):

```text
== memory: 9 tools, no differences

== filesystem: 11 tools, no differences

== playwright
mcp-catalog-compat  22 baseline tools, 23 candidate tools
3 breaking, 2 review, 2 compatible

BREAKING TOOL_REMOVED browser_run_code /tools/browser_run_code
  Tool "browser_run_code" is missing from the candidate.
  fix: Keep the old name as an alias, or bump a major version and document the removal.
BREAKING PROPERTY_REMOVED browser_network_requests /tools/browser_network_requests/inputSchema/properties/requestBody
  Property "requestBody" was removed and additionalProperties is false, so callers that still send it are rejected.
  witness (certified): {"static":true,"requestBody":true,"requestHeaders":true}
...

1 of 3 server(s) break calls that worked against the lock.
```

Exit codes: `0` nothing breaks, `1` something does, `2` a server could not be captured. Both commands **start the commands your config declares**, so run them only on a config you trust. Details: [docs/verify.md](docs/verify.md).

## Why not just diff the tool list?

A diff says something changed. Most changes are harmless: a new optional argument, a longer description, a wider enum. This checker judges direction, the way a compiler would:

- **Inputs** are judged from the caller. Every argument object the old schema accepted must still be accepted.
- **Outputs** are judged from the reader. The new result must not produce something the old schema rules out.

Every `breaking` verdict about a schema comes with a payload that an independent JSON Schema validator ([Ajv](https://ajv.js.org)) confirmed against both original schemas. When no such payload can be found, the finding is `review`, not `breaking`. A removed tool is breaking on its face.

| Change | Verdict |
| --- | --- |
| Tool removed or renamed | breaking |
| Argument became required, type or enum narrowed, bound or `pattern` tightened | breaking |
| Required output field no longer guaranteed | breaking |
| Tool or optional argument added, input widened | compatible |
| Description, title or annotation changed | review |
| A change the checker cannot prove either way | review |

The full matrix is in [docs/compatibility.md](docs/compatibility.md).

## Caught in real catalogs

- **AWS Marketplace, live, 2026-12-28.** The public HTTP server narrowed `solution_ids` on three tools from `^[a-zA-Z0-9_-]+$` to `^prodview-[a-z0-9]{13,14}$`, so `{"solution_ids":["a"]}` stopped being accepted. [Write-up](docs/aws-marketplace-regex-break.md).
- **Chrome DevTools MCP `1.7.0` → `1.8.0`.** Page tools such as `click` started requiring `pageId`. [Write-up](docs/required-parameter-added.md).
- **Playwright MCP `0.0.71` → `0.0.72`** and **GitHub's MCP server moving to `github-mcp-server`.** Tools renamed or removed. [Write-up](docs/mcp-tool-renamed.md).

Across 162 upgrades of 28 popular servers, 9 servers removed a tool or narrowed what a tool accepts at least once: [release scan](docs/release-scan.md).

More pinned catalogs and how they were measured: [docs/corpus-report.md](docs/corpus-report.md).

## One server at a time

If you publish a server, keep a baseline in its repository:

```bash
npx --yes --package=github:MiracAkdag/mcp-compat mcp-catalog-compat snapshot --out mcp-tools.json -- node server.js
npx --yes --package=github:MiracAkdag/mcp-compat mcp-catalog-compat check mcp-tools.json --against origin/main:mcp-tools.json -- node server.js
```

`--against` reads the baseline from git, so a pull request cannot hide a break by editing the file. The same check as a GitHub Action:

```yaml
- uses: actions/checkout@v4
  with:
    fetch-depth: 0
- uses: MiracAkdag/mcp-compat@v0.8.0 # pin a commit SHA for the strongest guarantee
  with:
    baseline: mcp-tools.json
    command: node server.js
    base-ref: ${{ github.event.pull_request.base.sha }}
```

Trigger it with `pull_request`, never `pull_request_target`. Waivers, SARIF and fork behaviour: [docs/ci.md](docs/ci.md).

## Other commands

| Command | What it does |
| --- | --- |
| `compare old.json new.json` | Compare two saved catalogs. `--json`, `--markdown`, `--sarif` |
| `replay catalog.json traces.jsonl` | Check recorded `tools/call` arguments against a catalog, without calling anything ([docs/replay.md](docs/replay.md)) |
| `extract-traces mcp.log` | Turn a call log into replay input |
| `host old.json new.json` | Compare the catalogs as a named client presents them ([docs/host.md](docs/host.md)) |
| `behavior --allow <tool>` | Opt-in live check of named tools, dry-run by default ([docs/behavior.md](docs/behavior.md)) |
| `explain <RULE_ID>`, `ledger` | What a finding means, and every schema keyword the engine handles |
| `demo`, `demo breaking` | Try it on bundled catalogs |

`--help` lists every option. File formats are described by the JSON Schemas in [schemas/](schemas/).

## Limits

- Schema soundness is checked by a seeded differential fuzzer against Ajv ([scripts/fuzz-oracle.mjs](scripts/fuzz-oracle.mjs)). That is a sample of JSON Schema, not a proof.
- A break the witness search cannot construct is reported as `review`. Use `--fail-on review` where that risk matters.
- Only `tools/list` is compared. A server can change what a tool does without changing its definition.
- This is not a prompt-injection scanner or a replacement for MCP Inspector.
- Not yet on npm; `npx` installs from GitHub.

Security reports: [SECURITY.md](SECURITY.md). Contributing: [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT
