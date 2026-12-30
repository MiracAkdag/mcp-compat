# Which MCP server updates broke calls

Measured 2026-12-30. Consecutive stable npm releases of popular MCP servers, at most the last seven of each.

- **28** servers compared, **162** upgrades.
- **9** servers had at least one upgrade that removed a tool or narrowed what a tool accepts (16 upgrades).
- 2 more only changed an output schema in a way that violates the old one.

## Read this before quoting it

- This compares **declared schemas** from `tools/list`. No tool was called. A server may accept more than it declares, for example by ignoring an unknown argument.
- Most MCP clients list tools again each session, so a model adapts to many of these. They hurt saved calls, scripts, workflows, allowlists and prompts that name a tool or argument.
- A payload containing `__mcp_compat_extra__` only affects callers that send arguments the tool never declared.
- The server list was picked by hand from well-known packages; it is not a ranking of all MCP servers. Releases that did not start are left out, so an upgrade can span more than one version.
- Servers were started with placeholder credentials. A server that shows different tools to a real account may differ.
- Each payload shown is confirmed by Ajv against the whole tool schema. When one upgrade has several changes, a payload can be rejected because of another of them.

## Upgrades that break calls

### `chrome-devtools-mcp` (2,866,303 weekly downloads)

**1.11.0 → 1.12.0**

- `list_network_requests`: ENUM_NARROWED. Rejected now: `{"pageId":0,"resourceTypes":["websocket"]}`

**1.13.0 → 1.14.0**

- `list_console_messages`: PROPERTY_REMOVED. Rejected now: `{"pageId":0,"serviceWorkerId":""}`

**1.16.0 → 1.17.0**

- `take_snapshot`: PROPERTY_REMOVED. Rejected now: `{"pageId":0,"selector":"a"}`

### `mongodb-mcp-server` (524,663 weekly downloads)

**3.5.0 → 3.6.0**

- `create-index`: MIN_ITEMS_ADDED, MAX_ITEMS_ADDED. Rejected now: `{"connectionId":"","database":"","collection":"","definition":[]}`
- `explain`: MIN_ITEMS_ADDED, MAX_ITEMS_ADDED. Rejected now: `{"connectionId":"","database":"","collection":"","method":[]}`
- `export`: MIN_ITEMS_ADDED, MAX_ITEMS_ADDED. Rejected now: `{"connectionId":"","database":"","collection":"","exportTitle":"","exportTarget":[]}`
- `insert-many`: MIN_ITEMS_ADDED. Rejected now: `{"connectionId":"","database":"","collection":"","documents":[]}`

### `next-devtools-mcp` (201,792 weekly downloads)

**0.3.10 → 0.4.0**

- Tools removed or renamed: `enable_cache_components`, `init`, `upgrade_nextjs_16`

**0.4.0 → 0.4.1**

- `browser_eval`: ADDITIONAL_PROPERTIES_CLOSED. Rejected now: `{"__mcp_compat_extra__":"x","a":"ok"}`
- `nextjs_call`: REQUIRED_ADDED, TYPE_NARROWED, ADDITIONAL_PROPERTIES_NARROWED, SCHEMA_NARROWED_FROM_TRUE, ADDITIONAL_PROPERTIES_CLOSED. Rejected now: `{}`
- `nextjs_docs`: ADDITIONAL_PROPERTIES_CLOSED. Rejected now: `{"__mcp_compat_extra__":"x","a":"ok"}`
- `nextjs_index`: ADDITIONAL_PROPERTIES_CLOSED. Rejected now: `{"__mcp_compat_extra__":"x","a":"ok"}`

### `@sentry/mcp-server` (193,677 weekly downloads)

**4.8.0 → 4.9.0**

- `get_profile`: REQUIRED_ADDED, MIN_LENGTH_ADDED. Rejected now: `{}`

### `firecrawl-mcp` (110,347 weekly downloads)

**3.42.0 → 3.43.0**

- `firecrawl_scrape`: ENUM_NARROWED, PROPERTY_REMOVED. Rejected now: `{"url":"","formats":["query"]}`
- `firecrawl_search`: ENUM_NARROWED, PROPERTY_REMOVED. Rejected now: `{"query":"a","scrapeOptions":{"formats":["query"]}}`

**3.43.1 → 3.44.0**

- Tools removed or renamed: `firecrawl_search_feedback`

**3.45.0 → 3.46.0**

- Tools removed or renamed: `firecrawl_job_create`
- `firecrawl_job_run`: PATTERN_ADDED. Rejected now: `{"jobId":"a","ops":[{"op":"search"}]}`

**3.46.0 → 3.47.0**

- Tools removed or renamed: `firecrawl_agent`, `firecrawl_agent_status`

### `@azure/mcp` (97,290 weekly downloads)

**2.0.5 → 3.0.0**

- Tools removed or renamed: `extension_azqr`
- `extension_cli_generate`: PROPERTY_REMOVED. Rejected now: `{"intent":"","cli-type":"","tenant":""}`
- `extension_cli_install`: PROPERTY_REMOVED. Rejected now: `{"cli-type":"","tenant":""}`
- `group_list`: PROPERTY_REMOVED. Rejected now: `{"auth-method":"Credential"}`
- `group_resource_list`: PROPERTY_REMOVED. Rejected now: `{"resource-group":"","auth-method":"Credential"}`
- `subscription_list`: PROPERTY_REMOVED. Rejected now: `{"auth-method":"Credential"}`

### `@apify/actors-mcp-server` (28,008 weekly downloads)

**0.23.5 → 0.24.0**

- `abort-actor-run`: MAX_LENGTH_ADDED. Rejected now: `{"runId":"aaaaaaaaaaaaaaaaaa"}`
- `get-actor-run`: MAX_LENGTH_ADDED. Rejected now: `{"runId":"aaaaaaaaaaaaaaaaaa"}`
- `report-problem`: MAX_LENGTH_NARROWED. Rejected now: `{"message":"a","actorRunId":"aaaaaaaaaaaaaaaaaa"}`

**0.24.0 → 0.25.0**

- Tools removed or renamed: `report-problem`

### `@heroku/mcp-server` (10,763 weekly downloads)

**1.2.15 → 1.3.0**

- `pg_outliers`: PROPERTY_REMOVED, ADDITIONAL_PROPERTIES_CLOSED. Rejected now: `{"app":"","reset":true}`
- `pg_psql`: REQUIRED_ADDED, PROPERTY_REMOVED, ADDITIONAL_PROPERTIES_CLOSED. Rejected now: `{"app":""}`
- `pg_upgrade`: REQUIRED_ADDED. Rejected now: `{"app":""}`

### `@mapbox/mcp-server` (6,349 weekly downloads)

**0.18.0 → 0.18.1**

- `map_matching_tool`: MINIMUM_RAISED, MAXIMUM_ADDED. Rejected now: `{"coordinates":[{"longitude":-180,"latitude":-90},{"longitude":-180,"latitude":-90}],"radiuses":[0]}`

## Output schema changes

A reader validating results against the schema it saw before would reject some new results. Adding a field to a closed object counts.

| Server | Upgrade | Tools |
| --- | --- | --- |
| `mongodb-mcp-server` | 3.3.0 → 3.4.0 | `collection-schema` |
| `@modelcontextprotocol/server-memory` | 2.2.2 → 2.2.3 | `create_relations` |
| `@sentry/mcp-server` | 4.7.0 → 4.8.0 | `search_agent_conversations`, `search_attributes` |
| `firecrawl-mcp` | 3.42.0 → 3.43.0 | `firecrawl_research_inspect_paper`, `firecrawl_research_read_paper` |
| `firecrawl-mcp` | 3.43.1 → 3.44.0 | `firecrawl_gov_search` |
| `firecrawl-mcp` | 3.44.0 → 3.45.0 | `firecrawl_scrape` |
| `firecrawl-mcp` | 3.45.0 → 3.46.0 | `firecrawl_job_cancel`, `firecrawl_job_export` |
| `@brave/brave-search-mcp-server` | 2.1.4 → 2.1.5 | `brave_place_search` |
| `@apify/actors-mcp-server` | 0.23.5 → 0.24.0 | `fetch-actor-details` |
| `@mapbox/mcp-server` | 0.18.0 → 0.18.1 | `map_matching_tool`, `matrix_tool` |

## No breaking change found

`@playwright/mcp`, `@modelcontextprotocol/server-filesystem`, `@upstash/context7-mcp`, `@notionhq/notion-mcp-server`, `@modelcontextprotocol/server-everything`, `@supabase/mcp-server-supabase`, `@modelcontextprotocol/server-sequential-thinking`, `figma-developer-mcp`, `@shopify/dev-mcp`, `@eslint/mcp`, `tavily-mcp`, `@stripe/mcp`, `exa-mcp-server`, `@mui/mcp`, `airtable-mcp-server`, `@mantine/mcp-server`, `@contentful/mcp-server`

## Not compared

`@storybook/addon-mcp` (did not start), `@modelcontextprotocol/server-github` (no release in the window), `kubernetes-mcp-server` (did not start), `@antv/mcp-server-chart` (no release in the window), `@hubspot/mcp-server` (no release in the window), `@gongrzhe/server-gmail-autoauth-mcp` (no release in the window), `@browserbasehq/mcp` (no release in the window)

## Reproduce

In a throwaway container, because this runs third-party packages:

```bash
node scripts/release-scan.mjs capture
```

```bash
node scripts/release-scan.mjs report
```
