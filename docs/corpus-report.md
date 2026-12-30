# Public tools/list corpus report

29 unique committed snapshots, 358 tools, 446 declared schemas. Sequential-thinking is stored once at `pairs/server-sequential-thinking@2.2.2.json` and is not counted twice. Inventory capture date 2026-12-28T00:35:49.153Z. Pair capture date 2026-12-28T00:35:49.153Z.

Counts below are unique snapshot files. Capture lists `tools/list` only. It does not call tools. Official and third-party registry sites are not scraped.

Eras in this unique inventory: 14 modern, 15 legacy.

Transport coverage: 21 stdio, 8 http. Language coverage: 14 js/ts, 6 python, 1 go, 8 unspecified (public HTTP catalogs whose implementation language is not recorded).

## Unique inventory

| Metric | Count |
| --- | --- |
| Unique snapshots | 29 |
| Tools | 358 |
| Declared schemas | 446 |
| Unique JSON Schema keywords used | 29 |
| Unledgered keywords | 0 |
| stdio snapshots | 21 |
| http snapshots | 8 |
| js/ts snapshots | 14 |
| python snapshots | 6 |
| go snapshots | 1 |
| language unspecified | 8 |

## Current pins

| Snapshot | Tools | Schemas | Era | Protocol | Transport | Language |
| --- | --- | --- | --- | --- | --- | --- |
| `@modelcontextprotocol-server-filesystem@2.6.0.json` | 18 | 36 | modern | 2026-07-28 | stdio | js/ts |
| `@modelcontextprotocol-server-memory@2.2.4.json` | 9 | 18 | modern | 2026-07-28 | stdio | js/ts |
| `@modelcontextprotocol-server-everything@2.5.1.json` | 23 | 25 | modern | 2026-07-28 | stdio | js/ts |
| `@upstash-context7-mcp@4.9.20.json` | 2 | 2 | modern | 2026-07-28 | stdio | js/ts |
| `@playwright-mcp@0.0.88.json` | 25 | 25 | legacy | 2025-11-25 | stdio | js/ts |
| `chrome-devtools-mcp@1.17.0.json` | 38 | 38 | legacy | 2025-11-25 | stdio | js/ts |
| `pairs/server-sequential-thinking@2.2.2.json` | 1 | 2 | modern | 2026-07-28 | stdio | js/ts |
| `http-cloudflare-docs.json` | 2 | 3 | modern | 2026-07-28 | http | unspecified |
| `http-deepwiki.json` | 3 | 6 | modern | 2026-07-28 | http | unspecified |
| `http-openai-docs.json` | 5 | 5 | modern | 2026-07-28 | http | unspecified |
| `http-microsoft-learn.json` | 3 | 5 | modern | 2026-07-28 | http | unspecified |
| `http-astro-docs.json` | 1 | 1 | legacy | 2025-06-18 | http | unspecified |
| `http-gitmcp-docs.json` | 5 | 5 | legacy | 2025-03-26 | http | unspecified |
| `http-aws-marketplace.json` | 6 | 6 | legacy | 2025-06-18 | http | unspecified |
| `http-context7.json` | 2 | 2 | modern | 2026-07-28 | http | unspecified |
| `python-mcp-server-time@2026.12.25.json` | 3 | 6 | modern | 2026-07-28 | stdio | python |
| `python-mcp-server-fetch@2026.12.25.json` | 1 | 1 | modern | 2026-07-28 | stdio | python |
| `python-mcp-server-git@2026.12.25.json` | 15 | 16 | modern | 2026-07-28 | stdio | python |

## Historical pair snapshots

These files are older catalogs used only as labeled compare baselines or intermediates. Pins already listed above are omitted.

| Snapshot | Tools | Schemas | Era | Protocol | Transport | Language |
| --- | --- | --- | --- | --- | --- | --- |
| `pairs/playwright-mcp@0.0.71.json` | 22 | 22 | legacy | 2025-11-25 | stdio | js/ts |
| `pairs/playwright-mcp@0.0.72.json` | 23 | 23 | legacy | 2025-11-25 | stdio | js/ts |
| `pairs/context7-mcp@1.0.33.json` | 2 | 2 | legacy | 2025-11-25 | stdio | js/ts |
| `pairs/context7-mcp@2.0.0.json` | 2 | 2 | legacy | 2025-11-25 | stdio | js/ts |
| `pairs/chrome-devtools-mcp@1.7.0.json` | 29 | 29 | legacy | 2025-11-25 | stdio | js/ts |
| `pairs/chrome-devtools-mcp@1.8.0.json` | 29 | 29 | legacy | 2025-11-25 | stdio | js/ts |
| `pairs/server-github@2025.4.8.json` | 26 | 26 | legacy | 2024-11-05 | stdio | js/ts |
| `pairs/github-mcp-server@2.4.2.json` | 48 | 96 | modern | 2026-07-28 | stdio | go |
| `pairs/python-mcp-server-time@2026.7.10.json` | 2 | 2 | legacy | 2025-11-25 | stdio | python |
| `pairs/python-mcp-server-fetch@2026.7.10.json` | 1 | 1 | legacy | 2025-11-25 | stdio | python |
| `pairs/python-mcp-server-git@2026.7.10.json` | 12 | 12 | legacy | 2025-11-25 | stdio | python |

## Keyword frequency

Hit counts walk every nested schema object in the unique inventory. A keyword with 0 hits is absent from every committed MCP catalog schema in this corpus, even when the completeness ledger already covers it.

| Keyword | Hits | Ledger status |
| --- | --- | --- |
| `$schema` | 301 | annotation |
| `$id` | 0 | annotation |
| `$anchor` | 0 | proven |
| `$dynamicAnchor` | 0 | review |
| `$ref` | 6 | proven |
| `$dynamicRef` | 0 | review |
| `$defs` | 2 | proven |
| `definitions` | 0 | proven |
| `$comment` | 0 | annotation |
| `$vocabulary` | 0 | excluded |
| `title` | 52 | annotation |
| `description` | 1489 | annotation |
| `default` | 107 | annotation |
| `deprecated` | 0 | annotation |
| `readOnly` | 0 | annotation |
| `writeOnly` | 0 | annotation |
| `examples` | 0 | annotation |
| `type` | 3248 | witnessed |
| `enum` | 179 | witnessed |
| `const` | 4 | witnessed |
| `multipleOf` | 0 | witnessed |
| `maximum` | 66 | witnessed |
| `exclusiveMaximum` | 1 | witnessed |
| `minimum` | 100 | witnessed |
| `exclusiveMinimum` | 11 | witnessed |
| `maxLength` | 17 | witnessed |
| `minLength` | 23 | witnessed |
| `pattern` | 10 | witnessed |
| `format` | 4 | witnessed |
| `maxItems` | 6 | witnessed |
| `minItems` | 14 | witnessed |
| `uniqueItems` | 0 | witnessed |
| `contains` | 0 | witnessed |
| `minContains` | 0 | witnessed |
| `maxContains` | 0 | witnessed |
| `items` | 183 | witnessed |
| `prefixItems` | 0 | witnessed |
| `additionalItems` | 0 | witnessed |
| `maxProperties` | 0 | witnessed |
| `minProperties` | 0 | witnessed |
| `required` | 574 | witnessed |
| `dependentRequired` | 0 | witnessed |
| `dependentSchemas` | 0 | witnessed |
| `properties` | 661 | proven |
| `patternProperties` | 0 | witnessed |
| `additionalProperties` | 483 | witnessed |
| `propertyNames` | 3 | witnessed |
| `unevaluatedProperties` | 0 | witnessed |
| `unevaluatedItems` | 0 | witnessed |
| `allOf` | 0 | witnessed |
| `anyOf` | 28 | witnessed |
| `oneOf` | 15 | witnessed |
| `not` | 73 | witnessed |
| `if` | 0 | witnessed |
| `then` | 0 | witnessed |
| `else` | 0 | witnessed |
| `contentEncoding` | 0 | review |
| `contentMediaType` | 0 | review |
| `contentSchema` | 0 | review |
| `dependencies` | 0 | review |
| `x-mcp-header` | 81 | review |
| `x-fastmcp-wrap-result` | 3 | review |

## Completeness ledger

Status is counted once per unique keyword that actually appears in the corpus, not once per ledger row.

| Status | Keywords used in corpus |
| --- | --- |
| proven | 3 |
| witnessed | 20 |
| review | 2 |
| annotation | 4 |
| excluded | 0 |
| unledgered | 0 |

## Labeled pair accuracy

`expectedVerdict` is `breaking` when yesterday's caller loses a tool or an accepted argument, `review` when `compareTools` reports 0 breaking findings and one or more review findings, and `compatible` when `compareTools` reports 0 breaking findings. Review findings can still appear on a compatible pair. `actualVerdict` is `breaking` iff breaking findings > 0, `review` when the labeled pair expects review and review findings remain, otherwise `compatible`. Witness certification is `witnessCertified` schema-level breaking findings over schema-level breaking findings. `kind: migration` is a package or server identity change, not a same-server upgrade.

The Breaking, Review, and Compatible columns are **catalog-only `compareTools` counts**. They compare the committed `tools` arrays and do not include lockfile capture-context findings. CLI `compare` also appends review findings such as `LAUNCH_PROFILE_CHANGED`, `PROTOCOL_ERA_CHANGED`, and `CACHE_CONTRACT_CHANGED` when the lockfile launch profile, protocol era, or cache contract differs. Those CLI review findings are why a `compare` transcript can show a higher review count than this table.

| Pair | Kind | Expected | Actual | Breaking | Review | Compatible | Review % | Witness certified / schema breaks | Breaking codes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `playwright-rename` | upgrade | breaking | breaking | 3 | 1 | 2 | 16.7 | 2 / 2 | `PROPERTY_REMOVED`, `TOOL_REMOVED` |
| `context7-major` | upgrade | breaking | breaking | 2 | 1 | 1 | 25.0 | 1 / 1 | `REQUIRED_ADDED`, `TOOL_REMOVED` |
| `chrome-pageId` | upgrade | breaking | breaking | 27 | 9 | 2 | 23.7 | 27 / 27 | `PROPERTY_REMOVED`, `REQUIRED_ADDED` |
| `github-consolidation` | migration | breaking | breaking | 29 | 98 | 83 | 46.7 | 20 / 20 | `ENUM_NARROWED`, `MAXIMUM_ADDED`, `MINIMUM_ADDED`, `MIN_LENGTH_ADDED`, `PROPERTY_REMOVED`, `REQUIRED_ADDED`, `TOOL_REMOVED` |
| `playwright-0.0.72-to-0.0.88` | upgrade | breaking | breaking | 1 | 5 | 8 | 35.7 | 1 / 1 | `REQUIRED_ADDED` |
| `chrome-1.8.0-to-1.17.0` | upgrade | breaking | breaking | 47 | 8 | 19 | 10.8 | 47 / 47 | `ADDITIONAL_PROPERTIES_CLOSED`, `ENUM_NARROWED`, `MAXIMUM_ADDED`, `MINIMUM_ADDED`, `PROPERTY_REMOVED`, `TYPE_NARROWED` |
| `context7-2.0.0-to-4.9.20` | upgrade | compatible | compatible | 0 | 6 | 4 | 60.0 | 0 / 0 | — |
| `python-time-2026.7.10-to-2026.12.25` | upgrade | review | review | 0 | 2 | 5 | 28.6 | 0 / 0 | — |
| `python-fetch-2026.7.10-to-2026.12.25` | upgrade | review | review | 0 | 1 | 1 | 50.0 | 0 / 0 | — |
| `python-git-2026.7.10-to-2026.12.25` | upgrade | breaking | breaking | 5 | 5 | 3 | 38.5 | 5 / 5 | `MINIMUM_ADDED`, `MIN_ITEMS_ADDED` |

## Measured verification summary

Schema-compare soundness is measured by the seeded differential fuzzer in `test/fuzz.test.ts` and by the standalone runner `node scripts/fuzz-oracle.mjs` (`npm run fuzz` when that script is registered). Both use a fixed seed so CI is reproducible. The oracle compiles each original schema with Ajv under that schema's own `$schema` dialect and checks input and output directions across Draft-07 and Draft 2020-12, including mixed-dialect pairs.

Hard invariants: an Ajv-confirmed input break (`old` accepts, `new` rejects) or output break (`new` accepts, `old` rejects) must not be reported as `compatible`, and every `witnessCertified` finding must distinguish the original unmodified schemas. `test/corpus.test.ts` re-checks those certified witnesses on the labeled pairs and records exact catalog-only breaking, review, and compatible counts.

The seeded differential fuzzer (including `pattern` mutations) currently certifies **206/206 (100.0%)** of breaking witnesses against the independent Ajv oracle across 1,000 pairs (146/1,000 Ajv-confirmed breaks, 14.6% oracle coverage, 0 observed silent FNs and 0 false witnesses under the sample oracle).

This corpus holds 29 unique `tools/list` snapshots: npm JS/TS pins and pairs, the official Go GitHub MCP binary, pinned Python PyPI servers, and public Streamable HTTP catalogs.

## Known gaps

- No Rust or Java MCP servers are captured yet. Those language corpora are planned milestones.
- Auth-gated SaaS endpoints are not captured. The committed HTTP snapshots are public Streamable HTTP servers that listed tools without secrets.
- Consecutive-release chains under `corpus/chains/`: `mcp-server-git` (`2026.11.27` through `2026.12.25`) and `@playwright/mcp` (`0.0.84` through `0.0.88`). Each chain has five published versions.
- No human-annotated issue URLs are attached to labeled pairs yet.

## Skipped captures

| Package | Version | Reason |
| --- | --- | --- |
| `@modelcontextprotocol/server-time` | unpublished | npm registry returned 404. The package is unpublished. |
| `@modelcontextprotocol/server-git` | unpublished | npm registry returned 404. The package is unpublished. |
| `mcp-server-memory` | 0.0.1 | PyPI package is a reserved empty placeholder, not an official MCP memory server. |
| `mcp-server-sqlite` | 2025.4.25 | Archived official SQLite server. Unpinned uvx resolved mcp 2.x and crashed with AttributeError: 'Server' object has no attribute 'list_resources'. With --exclude-newer 2025-04-26T00:00:00Z the process started, then exited on the dual-era server/discover probe. |
| `mcp-server-time` | 0.6.2 | Unpinned uvx resolved mcp 2.x and failed to import McpError. With --exclude-newer 2024-12-05T00:00:00Z the process started, then exited on the dual-era server/discover probe. |
| `mcp-server-fetch` | 0.6.2 | Unpinned uvx resolved mcp 2.x and failed to import McpError. With --exclude-newer 2024-12-05T00:00:00Z the process started, then exited on the dual-era server/discover probe. |
| `mcp-server-git` | 0.6.2 | Unpinned uvx resolved mcp 2.x and crashed with AttributeError: 'Server' object has no attribute 'list_tools'. With --exclude-newer 2024-12-05T00:00:00Z the process started, then exited on the dual-era server/discover probe. |
| `mcp-server-time` | unpublished | npm registry returned 404. The package is unpublished. |
| `mcp-server-git` | 0.0.1-security | The published npm name is a 0.0.1-security placeholder, not an official MCP catalog package. |
| `github-mcp-server` | 1.8.7 | The npm package wrote a non-JSON line to stdout, so tools/list could not be captured. The official GitHub MCP server is the GitHub release binary, not this npm name. |

Labeled breaking pairs and the search pages that use them are listed in [../corpus/README.md](../corpus/README.md).

