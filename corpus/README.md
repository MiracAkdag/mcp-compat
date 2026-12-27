# tools/list corpus

This directory holds pinned `tools/list` snapshots from public MCP packages. It is evidence for the compatibility engine, not a server registry.

## What is captured

Each successful snapshot is the catalog returned by `mcp-catalog-compat snapshot`: protocol era, protocol version, and the full `tools` array after pagination drain. Capture lists tools. It does not call them.

Packages are pinned to exact npm versions, or to an official GitHub release binary when that is how the server is published. `index.json` records name, version, era, protocol version, tool count, capture time, launch command, and a skip reason when a server could not be listed.

The 26 Dec 2026 pin capture listed all six original candidates. A 27 Dec 2026 follow-up added sequential-thinking and recorded unpublished `time` / `git` packages as skipped:

| Package | Tools | Era |
| --- | --- | --- |
| `@modelcontextprotocol/server-filesystem@2.6.0` | 18 | modern `2026-07-28` |
| `@modelcontextprotocol/server-memory@2.2.4` | 9 | modern `2026-07-28` |
| `@modelcontextprotocol/server-everything@2.5.1` | 23 | modern `2026-07-28` |
| `@upstash/context7-mcp@4.9.20` | 2 | modern `2026-07-28` |
| `@playwright/mcp@0.0.88` | 25 | legacy `2025-11-25` |
| `chrome-devtools-mcp@1.17.0` | 38 | legacy `2025-11-25` |
| `@modelcontextprotocol/server-sequential-thinking@2.2.2` | 1 | modern `2026-07-28` |

Playwright MCP and Chrome DevTools MCP listed tools without a browser or Chrome install. Context7 and everything listed tools without API keys. The filesystem server was launched with allowed directory `.`. `serverInfo.version` is whatever the server reported; Playwright MCP `0.0.88` reported `1.67.0-alpha-2026-12-17`.

## Historical breaking pairs

`pairs/` holds older catalogs used as known breaks. Compare the committed files; do not recapture them in CI.

| Pair | What yesterday's caller loses |
| --- | --- |
| Playwright MCP `0.0.71` → `0.0.72` | `browser_run_code` is gone. `browser_run_code_unsafe` is a new name, so the rename is `TOOL_REMOVED`. `browser_network_requests` also drops `requestBody` and `requestHeaders`. |
| Context7 `1.0.33` → `2.0.0` | `get-library-docs` is gone. `query-docs` is added. `resolve-library-id` now requires `query`. |
| Chrome DevTools MCP `1.7.0` → `1.8.0` | Page-scoped tools such as `click` now require `pageId`. Yesterday's caller that sent only `uid` fails. |
| GitHub MCP `@modelcontextprotocol/server-github@2025.4.8` → official `github-mcp-server@2.4.2` | Consolidated names replaced older tools: `get_pull_request`, `get_issue`, `create_issue`, and `update_issue` are missing. `pull_request_read` and `issue_read` are new names. |

These compares resolve the bundled catalogs from any working directory. From a clone, `node dist/cli.js` is the same command.

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.3.5 mcp-catalog-compat compare corpus/pairs/playwright-mcp@0.0.71.json corpus/pairs/playwright-mcp@0.0.72.json
npx --yes --package=github:MiracAkdag/mcp-compat#v0.3.5 mcp-catalog-compat compare corpus/pairs/context7-mcp@1.0.33.json corpus/pairs/context7-mcp@2.0.0.json
npx --yes --package=github:MiracAkdag/mcp-compat#v0.3.5 mcp-catalog-compat compare corpus/pairs/chrome-devtools-mcp@1.7.0.json corpus/pairs/chrome-devtools-mcp@1.8.0.json
npx --yes --package=github:MiracAkdag/mcp-compat#v0.3.5 mcp-catalog-compat compare corpus/pairs/server-github@2025.4.8.json corpus/pairs/github-mcp-server@2.4.2.json
```

Those compares also report `LAUNCH_PROFILE_CHANGED` as `review`, because the pinned launch command includes the package version or a different binary. Default CI still fails on the breaking tool and schema findings.

Search pages that use these pairs:

- [MCP tool renamed](../docs/mcp-tool-renamed.md)
- [required parameter added](../docs/required-parameter-added.md)
- [Cursor MCP tool renamed](../docs/cursor-mcp-tool-renamed.md)

The public counts live in [docs/corpus-report.md](../docs/corpus-report.md).

## Provenance

Catalogs are taken from the published npm package or the official GitHub release started locally. The GitHub MCP 2.4.2 snapshot listed 48 tools without credentials. Official and third-party registry sites are not scraped. A skipped entry stays in the index with the reason: unpublished package, non-JSON stdout, missing browser, Chrome required, auth required, timeout, or start failure.

`@modelcontextprotocol/server-time`, `@modelcontextprotocol/server-git`, and `mcp-server-time` returned npm 404. `mcp-server-git@0.0.1-security` is a placeholder, not an official catalog package. The unofficial npm name `github-mcp-server@1.8.7` wrote a non-JSON line to stdout.

`synthetic-baseline.json` appears only when no live package could be listed. It is copied from `examples/baseline.json` so offline tests still have a tools array.

## What this is not

- Not a catalog of every MCP server.
- Not a ranking, install guide, or hosted directory.
- Not a security review of tool descriptions.

Re-capture current pins with `npm run build` and `node scripts/capture-corpus.mjs`. Unit tests read the committed files and do not start these servers. `node scripts/corpus-report.mjs` rewrites the public report from the committed JSON.
