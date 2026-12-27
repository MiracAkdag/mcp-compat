# Public tools/list corpus report

15 committed snapshots, 297 tools, 57 unclassified schemas out of 375 declared schemas. Pin capture date 2026-12-26T23:54:54.220Z. Pair capture date 2026-12-27T08:20:00.000Z.

A schema is unclassified when it uses `oneOf`, `not`, `if` / `then` / `else`, `$dynamicRef`, a `$ref` that is not a same-document `#/$defs` or `#/definitions` pointer, or a keyword outside the compatibility subset. Unclassified does not mean the catalog is invalid. It means a later compare of that schema can stay `review`.

Capture lists `tools/list` only. It does not call tools. Official and third-party registry sites are not scraped.

Eras in this report: 6 modern, 9 legacy.

## Current pins

| Snapshot | Tools | Era | Protocol | Unclassified schemas |
| --- | --- | --- | --- | --- |
| `@modelcontextprotocol-server-filesystem@2.6.0.json` | 18 | modern | 2026-07-28 | 0 / 36 |
| `@modelcontextprotocol-server-memory@2.2.4.json` | 9 | modern | 2026-07-28 | 0 / 18 |
| `@modelcontextprotocol-server-everything@2.5.1.json` | 23 | modern | 2026-07-28 | 1 / 25 |
| `@upstash-context7-mcp@4.9.20.json` | 2 | modern | 2026-07-28 | 0 / 2 |
| `@playwright-mcp@0.0.88.json` | 25 | legacy | 2025-11-25 | 1 / 25 |
| `chrome-devtools-mcp@1.17.0.json` | 38 | legacy | 2025-11-25 | 0 / 38 |
| `pairs/server-sequential-thinking@2.2.2.json` | 1 | modern | 2026-07-28 | 0 / 2 |

## Historical pairs

| Snapshot | Tools | Era | Protocol | Unclassified schemas |
| --- | --- | --- | --- | --- |
| `pairs/playwright-mcp@0.0.71.json` | 22 | legacy | 2025-11-25 | 1 / 22 |
| `pairs/playwright-mcp@0.0.72.json` | 23 | legacy | 2025-11-25 | 1 / 23 |
| `pairs/context7-mcp@1.0.33.json` | 2 | legacy | 2025-11-25 | 0 / 2 |
| `pairs/context7-mcp@2.0.0.json` | 2 | legacy | 2025-11-25 | 0 / 2 |
| `pairs/chrome-devtools-mcp@1.7.0.json` | 29 | legacy | 2025-11-25 | 0 / 29 |
| `pairs/chrome-devtools-mcp@1.8.0.json` | 29 | legacy | 2025-11-25 | 0 / 29 |
| `pairs/server-github@2025.4.8.json` | 26 | legacy | 2024-11-05 | 0 / 26 |
| `pairs/github-mcp-server@2.4.2.json` | 48 | modern | 2026-07-28 | 53 / 96 |
| `pairs/server-sequential-thinking@2.2.2.json` | 1 | modern | 2026-07-28 | 0 / 2 |

## Unclassified reasons

| Snapshot | Reasons |
| --- | --- |
| `@modelcontextprotocol-server-everything@2.5.1.json` | unknown:x-mcp-header (1) |
| `@playwright-mcp@0.0.88.json` | unknown:propertyNames (1) |
| `pairs/github-mcp-server@2.4.2.json` | unknown:x-mcp-header (40), oneOf (13), not (4) |
| `pairs/playwright-mcp@0.0.71.json` | unknown:propertyNames (1) |
| `pairs/playwright-mcp@0.0.72.json` | unknown:propertyNames (1) |

## Skipped captures

| Package | Version | Reason |
| --- | --- | --- |
| `@modelcontextprotocol/server-time` | unpublished | npm registry returned 404. The package is unpublished. |
| `@modelcontextprotocol/server-git` | unpublished | npm registry returned 404. The package is unpublished. |
| `mcp-server-time` | unpublished | npm registry returned 404. The package is unpublished. |
| `mcp-server-git` | 0.0.1-security | The published npm name is a 0.0.1-security placeholder, not an official MCP catalog package. |
| `github-mcp-server` | 1.8.7 | The npm package wrote a non-JSON line to stdout, so tools/list could not be captured. The official GitHub MCP server is the GitHub release binary, not this npm name. |

Known breaking pairs and the search pages that use them are listed in [../corpus/README.md](../corpus/README.md).

