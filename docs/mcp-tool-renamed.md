# MCP tool renamed

An MCP client that already knows yesterday's catalog still calls the old tool name. If today's `tools/list` dropped that name, the call fails even when a replacement tool exists under a new name.

`mcp-catalog-compat` treats a rename as `TOOL_REMOVED` plus `TOOL_ADDED`. The missing old name is **breaking**. The new name is **compatible**, because yesterday's caller was not using it.

The reports below are the complete text output of `node dist/cli.js compare` on the committed corpus lockfiles. Review findings and capture-context rows are included. Default CI fails on the breaking rows. Exit code was 1 for both pairs.

## Playwright MCP 0.0.71 → 0.0.72

`@playwright/mcp@0.0.71` listed `browser_run_code`. Version `0.0.72` listed `browser_run_code_unsafe` instead. The 0.0.71 input schema for `browser_run_code` accepted optional `code` and `filename`. The 0.0.72 schema for `browser_run_code_unsafe` kept those same two properties. The wire name changed. A caller that still invokes `browser_run_code` misses the tool.

The same pair also changed `browser_network_requests`. On 0.0.71 that tool required `static`, `requestBody`, and `requestHeaders`, with `additionalProperties: false`. On 0.0.72 those two request flags left the schema, so callers that still send them are rejected. `browser_network_request` (singular) was added.

Launch profiles also differ: the lockfiles record `npx -y @playwright/mcp@0.0.71` versus `@playwright/mcp@0.0.72`. That is `LAUNCH_PROFILE_CHANGED` (`review`), not a tool-schema break.

Catalog-only `compareTools` is **3 breaking, 1 review, 2 compatible**. The CLI report is **3 breaking, 2 review, 2 compatible** because it adds the launch-profile review.

```bash
node dist/cli.js compare corpus/pairs/playwright-mcp@0.0.71.json corpus/pairs/playwright-mcp@0.0.72.json
```

```text
mcp-catalog-compat  22 baseline tools, 23 candidate tools
3 breaking, 2 review, 2 compatible

BREAKING TOOL_REMOVED browser_run_code /tools/browser_run_code
  Tool "browser_run_code" is missing from the candidate.
  fix: Keep the old name as an alias, or bump a major version and document the removal.
BREAKING PROPERTY_REMOVED browser_network_requests /tools/browser_network_requests/inputSchema/properties/requestBody
  Property "requestBody" was removed and additionalProperties is false, so callers that still send it are rejected.
  witness (certified): {"static":true,"requestBody":true,"requestHeaders":true}
  proof: witness
BREAKING PROPERTY_REMOVED browser_network_requests /tools/browser_network_requests/inputSchema/properties/requestHeaders
  Property "requestHeaders" was removed and additionalProperties is false, so callers that still send it are rejected.
  witness (certified): {"static":true,"requestBody":true,"requestHeaders":true}
  proof: witness
REVIEW DESCRIPTION_CHANGED browser_network_requests /tools/browser_network_requests/description
  Description of "browser_network_requests" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW LAUNCH_PROFILE_CHANGED /launch
  Launch profile changed. The two catalogs may not have been listed the same way.
  fix: Recapture the baseline with the same command, arguments, working directory, or URL.
COMPATIBLE TOOL_ADDED browser_network_request /tools/browser_network_request
  Tool "browser_network_request" was added.
COMPATIBLE TOOL_ADDED browser_run_code_unsafe /tools/browser_run_code_unsafe
  Tool "browser_run_code_unsafe" was added.
```

Keep the old name as an alias, or bump a major version and document the removal.

## GitHub MCP consolidation

This pair is two different servers, not a patch bump of one package.

- Baseline: `@modelcontextprotocol/server-github@2025.4.8`, launch `npx -y @modelcontextprotocol/server-github@2025.4.8`, 26 tools, legacy protocol `2024-11-05`.
- Candidate: official `github-mcp-server@2.4.2`, launch `github-mcp-server stdio`, 48 tools, modern protocol `2026-07-28`.

Yesterday's caller still uses the 2025.4.8 names. The compare reports nine `TOOL_REMOVED` findings:

- `create_issue`, `get_issue`, `update_issue` — candidate lists `issue_read` and `issue_write` instead
- `get_pull_request`, `get_pull_request_comments`, `get_pull_request_files`, `get_pull_request_reviews`, `get_pull_request_status` — candidate lists `pull_request_read`
- `create_pull_request_review` — candidate lists `pull_request_review_write`

Those new names are `TOOL_ADDED` and **compatible**. The old names are gone, so the rename/consolidation is breaking for the previous caller.

The full report is larger than the rename rows. Tools that kept their names still changed: required fields renamed (`q` → `query`, `pull_number` → `pullNumber`), enums narrowed, bounds added, descriptions / icons / annotations / `x-mcp-header` mappings / `_meta` changed, and many tools were added.

Counts from the CLI run below: **29 breaking, 101 review, 83 compatible**. Catalog-only `compareTools` is **29 breaking, 98 review, 83 compatible**. The CLI count is 101 because `compare` adds 3 capture-context reviews: `LAUNCH_PROFILE_CHANGED`, `PROTOCOL_ERA_CHANGED`, and `CACHE_CONTRACT_CHANGED`.

```bash
node dist/cli.js compare corpus/pairs/server-github@2025.4.8.json corpus/pairs/github-mcp-server@2.4.2.json
```

```text
mcp-catalog-compat  26 baseline tools, 48 candidate tools
29 breaking, 101 review, 83 compatible

BREAKING TOOL_REMOVED create_issue /tools/create_issue
  Tool "create_issue" is missing from the candidate.
  fix: Keep the old name as an alias, or bump a major version and document the removal.
BREAKING TOOL_REMOVED create_pull_request_review /tools/create_pull_request_review
  Tool "create_pull_request_review" is missing from the candidate.
  fix: Keep the old name as an alias, or bump a major version and document the removal.
BREAKING TOOL_REMOVED get_issue /tools/get_issue
  Tool "get_issue" is missing from the candidate.
  fix: Keep the old name as an alias, or bump a major version and document the removal.
BREAKING TOOL_REMOVED get_pull_request /tools/get_pull_request
  Tool "get_pull_request" is missing from the candidate.
  fix: Keep the old name as an alias, or bump a major version and document the removal.
BREAKING TOOL_REMOVED get_pull_request_comments /tools/get_pull_request_comments
  Tool "get_pull_request_comments" is missing from the candidate.
  fix: Keep the old name as an alias, or bump a major version and document the removal.
BREAKING TOOL_REMOVED get_pull_request_files /tools/get_pull_request_files
  Tool "get_pull_request_files" is missing from the candidate.
  fix: Keep the old name as an alias, or bump a major version and document the removal.
BREAKING TOOL_REMOVED get_pull_request_reviews /tools/get_pull_request_reviews
  Tool "get_pull_request_reviews" is missing from the candidate.
  fix: Keep the old name as an alias, or bump a major version and document the removal.
BREAKING TOOL_REMOVED get_pull_request_status /tools/get_pull_request_status
  Tool "get_pull_request_status" is missing from the candidate.
  fix: Keep the old name as an alias, or bump a major version and document the removal.
BREAKING TOOL_REMOVED update_issue /tools/update_issue
  Tool "update_issue" is missing from the candidate.
  fix: Keep the old name as an alias, or bump a major version and document the removal.
BREAKING MIN_LENGTH_ADDED add_issue_comment /tools/add_issue_comment/inputSchema/properties/body
  Candidate adds minLength: 1.
  witness (certified): {"owner":"","repo":"","issue_number":0,"body":""}
  proof: witness
BREAKING MINIMUM_ADDED list_commits /tools/list_commits/inputSchema/properties/page
  Candidate adds a lower bound of >= 1.
  witness (certified): {"owner":"","repo":"","page":0}
  proof: witness
BREAKING MINIMUM_ADDED list_commits /tools/list_commits/inputSchema/properties/perPage
  Candidate adds a lower bound of >= 1.
  witness (certified): {"owner":"","repo":"","perPage":0}
  proof: witness
BREAKING MAXIMUM_ADDED list_commits /tools/list_commits/inputSchema/properties/perPage
  Candidate adds a upper bound of <= 100.
  witness (certified): {"owner":"","repo":"","perPage":0}
  proof: witness
BREAKING ENUM_NARROWED list_issues /tools/list_issues/inputSchema/properties/direction
  Finite value set changed; rejected previously accepted values: "asc", "desc".
  witness (certified): {"owner":"","repo":"","direction":"asc"}
  proof: witness
BREAKING ENUM_NARROWED list_issues /tools/list_issues/inputSchema/properties/state
  Finite value set changed; rejected previously accepted values: "open", "closed", "all".
  witness (certified): {"owner":"","repo":"","state":"open"}
  proof: witness
BREAKING MINIMUM_ADDED list_pull_requests /tools/list_pull_requests/inputSchema/properties/page
  Candidate adds a lower bound of >= 1.
  witness (certified): {"owner":"","repo":"","page":0}
  proof: witness
BREAKING PROPERTY_REMOVED merge_pull_request /tools/merge_pull_request/inputSchema/properties/pull_number
  Property "pull_number" was removed. Callers may still send it.
  witness (certified): {"owner":"","repo":"","pull_number":0}
  proof: witness
BREAKING REQUIRED_ADDED merge_pull_request /tools/merge_pull_request/inputSchema/properties/pullNumber
  Property "pullNumber" is now required. Callers that omit it will fail.
  witness (certified): {"owner":"","repo":"","pull_number":0}
  proof: witness
  fix: Keep "pullNumber" optional, or ship a new tool name.
BREAKING PROPERTY_REMOVED search_code /tools/search_code/inputSchema/properties/q
  Property "q" was removed. Callers may still send it.
  witness (certified): {"q":""}
  proof: witness
BREAKING REQUIRED_ADDED search_code /tools/search_code/inputSchema/properties/query
  Property "query" is now required. Callers that omit it will fail.
  witness (certified): {"q":""}
  proof: witness
  fix: Keep "query" optional, or ship a new tool name.
BREAKING PROPERTY_REMOVED search_issues /tools/search_issues/inputSchema/properties/q
  Property "q" was removed. Callers may still send it.
  witness (certified): {"q":""}
  proof: witness
BREAKING REQUIRED_ADDED search_issues /tools/search_issues/inputSchema/properties/query
  Property "query" is now required. Callers that omit it will fail.
  witness (certified): {"q":""}
  proof: witness
  fix: Keep "query" optional, or ship a new tool name.
BREAKING MINIMUM_ADDED search_repositories /tools/search_repositories/inputSchema/properties/page
  Candidate adds a lower bound of >= 1.
  witness (certified): {"query":"","page":0}
  proof: witness
BREAKING MINIMUM_ADDED search_repositories /tools/search_repositories/inputSchema/properties/perPage
  Candidate adds a lower bound of >= 1.
  witness (certified): {"query":"","perPage":0}
  proof: witness
BREAKING MAXIMUM_ADDED search_repositories /tools/search_repositories/inputSchema/properties/perPage
  Candidate adds a upper bound of <= 100.
  witness (certified): {"query":"","perPage":0}
  proof: witness
BREAKING PROPERTY_REMOVED search_users /tools/search_users/inputSchema/properties/q
  Property "q" was removed. Callers may still send it.
  witness (certified): {"q":""}
  proof: witness
BREAKING REQUIRED_ADDED search_users /tools/search_users/inputSchema/properties/query
  Property "query" is now required. Callers that omit it will fail.
  witness (certified): {"q":""}
  proof: witness
  fix: Keep "query" optional, or ship a new tool name.
BREAKING PROPERTY_REMOVED update_pull_request_branch /tools/update_pull_request_branch/inputSchema/properties/pull_number
  Property "pull_number" was removed. Callers may still send it.
  witness (certified): {"owner":"","repo":"","pull_number":0}
  proof: witness
BREAKING REQUIRED_ADDED update_pull_request_branch /tools/update_pull_request_branch/inputSchema/properties/pullNumber
  Property "pullNumber" is now required. Callers that omit it will fail.
  witness (certified): {"owner":"","repo":"","pull_number":0}
  proof: witness
  fix: Keep "pullNumber" optional, or ship a new tool name.
REVIEW MCP_HEADER_CHANGED add_issue_comment /tools/add_issue_comment/inputSchema/properties/owner/x-mcp-header
  The Streamable HTTP header mapping for this parameter changed. Tool arguments stay the same; intermediaries that keyed off the header may not.
  proof: unproven
REVIEW MCP_HEADER_CHANGED add_issue_comment /tools/add_issue_comment/inputSchema/properties/repo/x-mcp-header
  The Streamable HTTP header mapping for this parameter changed. Tool arguments stay the same; intermediaries that keyed off the header may not.
  proof: unproven
REVIEW OUTPUT_SCHEMA_ADDED add_issue_comment /tools/add_issue_comment/outputSchema
  Tool "add_issue_comment" now declares an outputSchema. Clients that validate structuredContent may start rejecting old result shapes.
REVIEW DESCRIPTION_CHANGED add_issue_comment /tools/add_issue_comment/description
  Description of "add_issue_comment" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW ICONS_CHANGED add_issue_comment /tools/add_issue_comment/icons
  Icons of "add_issue_comment" changed. Hosts may present different artwork for this tool.
REVIEW ANNOTATIONS_CHANGED add_issue_comment /tools/add_issue_comment/annotations
  Annotations of "add_issue_comment" changed. Hosts may treat read-only or destructive hints differently.
REVIEW MCP_HEADER_CHANGED create_branch /tools/create_branch/inputSchema/properties/owner/x-mcp-header
  The Streamable HTTP header mapping for this parameter changed. Tool arguments stay the same; intermediaries that keyed off the header may not.
  proof: unproven
REVIEW MCP_HEADER_CHANGED create_branch /tools/create_branch/inputSchema/properties/repo/x-mcp-header
  The Streamable HTTP header mapping for this parameter changed. Tool arguments stay the same; intermediaries that keyed off the header may not.
  proof: unproven
REVIEW OUTPUT_SCHEMA_ADDED create_branch /tools/create_branch/outputSchema
  Tool "create_branch" now declares an outputSchema. Clients that validate structuredContent may start rejecting old result shapes.
REVIEW ICONS_CHANGED create_branch /tools/create_branch/icons
  Icons of "create_branch" changed. Hosts may present different artwork for this tool.
REVIEW ANNOTATIONS_CHANGED create_branch /tools/create_branch/annotations
  Annotations of "create_branch" changed. Hosts may treat read-only or destructive hints differently.
REVIEW MCP_HEADER_CHANGED create_or_update_file /tools/create_or_update_file/inputSchema/properties/owner/x-mcp-header
  The Streamable HTTP header mapping for this parameter changed. Tool arguments stay the same; intermediaries that keyed off the header may not.
  proof: unproven
REVIEW MCP_HEADER_CHANGED create_or_update_file /tools/create_or_update_file/inputSchema/properties/repo/x-mcp-header
  The Streamable HTTP header mapping for this parameter changed. Tool arguments stay the same; intermediaries that keyed off the header may not.
  proof: unproven
REVIEW OUTPUT_SCHEMA_ADDED create_or_update_file /tools/create_or_update_file/outputSchema
  Tool "create_or_update_file" now declares an outputSchema. Clients that validate structuredContent may start rejecting old result shapes.
REVIEW DESCRIPTION_CHANGED create_or_update_file /tools/create_or_update_file/description
  Description of "create_or_update_file" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW ICONS_CHANGED create_or_update_file /tools/create_or_update_file/icons
  Icons of "create_or_update_file" changed. Hosts may present different artwork for this tool.
REVIEW ANNOTATIONS_CHANGED create_or_update_file /tools/create_or_update_file/annotations
  Annotations of "create_or_update_file" changed. Hosts may treat read-only or destructive hints differently.
REVIEW MCP_HEADER_CHANGED create_pull_request /tools/create_pull_request/inputSchema/properties/owner/x-mcp-header
  The Streamable HTTP header mapping for this parameter changed. Tool arguments stay the same; intermediaries that keyed off the header may not.
  proof: unproven
REVIEW MCP_HEADER_CHANGED create_pull_request /tools/create_pull_request/inputSchema/properties/repo/x-mcp-header
  The Streamable HTTP header mapping for this parameter changed. Tool arguments stay the same; intermediaries that keyed off the header may not.
  proof: unproven
REVIEW OUTPUT_SCHEMA_ADDED create_pull_request /tools/create_pull_request/outputSchema
  Tool "create_pull_request" now declares an outputSchema. Clients that validate structuredContent may start rejecting old result shapes.
REVIEW DESCRIPTION_CHANGED create_pull_request /tools/create_pull_request/description
  Description of "create_pull_request" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW ICONS_CHANGED create_pull_request /tools/create_pull_request/icons
  Icons of "create_pull_request" changed. Hosts may present different artwork for this tool.
REVIEW ANNOTATIONS_CHANGED create_pull_request /tools/create_pull_request/annotations
  Annotations of "create_pull_request" changed. Hosts may treat read-only or destructive hints differently.
REVIEW TOOL_META_CHANGED create_pull_request /tools/create_pull_request/_meta
  Tool _meta of "create_pull_request" changed. Hosts and intermediaries may key behavior off this metadata.
REVIEW OUTPUT_SCHEMA_ADDED create_repository /tools/create_repository/outputSchema
  Tool "create_repository" now declares an outputSchema. Clients that validate structuredContent may start rejecting old result shapes.
REVIEW DESCRIPTION_CHANGED create_repository /tools/create_repository/description
  Description of "create_repository" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW ICONS_CHANGED create_repository /tools/create_repository/icons
  Icons of "create_repository" changed. Hosts may present different artwork for this tool.
REVIEW ANNOTATIONS_CHANGED create_repository /tools/create_repository/annotations
  Annotations of "create_repository" changed. Hosts may treat read-only or destructive hints differently.
REVIEW MCP_HEADER_CHANGED fork_repository /tools/fork_repository/inputSchema/properties/owner/x-mcp-header
  The Streamable HTTP header mapping for this parameter changed. Tool arguments stay the same; intermediaries that keyed off the header may not.
  proof: unproven
REVIEW MCP_HEADER_CHANGED fork_repository /tools/fork_repository/inputSchema/properties/repo/x-mcp-header
  The Streamable HTTP header mapping for this parameter changed. Tool arguments stay the same; intermediaries that keyed off the header may not.
  proof: unproven
REVIEW OUTPUT_SCHEMA_ADDED fork_repository /tools/fork_repository/outputSchema
  Tool "fork_repository" now declares an outputSchema. Clients that validate structuredContent may start rejecting old result shapes.
REVIEW ICONS_CHANGED fork_repository /tools/fork_repository/icons
  Icons of "fork_repository" changed. Hosts may present different artwork for this tool.
REVIEW ANNOTATIONS_CHANGED fork_repository /tools/fork_repository/annotations
  Annotations of "fork_repository" changed. Hosts may treat read-only or destructive hints differently.
REVIEW PROPERTY_REMOVED get_file_contents /tools/get_file_contents/inputSchema/properties/branch
  Property "branch" was removed. Callers may still send it.
  proof: unproven
REVIEW MCP_HEADER_CHANGED get_file_contents /tools/get_file_contents/inputSchema/properties/owner/x-mcp-header
  The Streamable HTTP header mapping for this parameter changed. Tool arguments stay the same; intermediaries that keyed off the header may not.
  proof: unproven
REVIEW MCP_HEADER_CHANGED get_file_contents /tools/get_file_contents/inputSchema/properties/repo/x-mcp-header
  The Streamable HTTP header mapping for this parameter changed. Tool arguments stay the same; intermediaries that keyed off the header may not.
  proof: unproven
REVIEW OUTPUT_SCHEMA_ADDED get_file_contents /tools/get_file_contents/outputSchema
  Tool "get_file_contents" now declares an outputSchema. Clients that validate structuredContent may start rejecting old result shapes.
REVIEW ICONS_CHANGED get_file_contents /tools/get_file_contents/icons
  Icons of "get_file_contents" changed. Hosts may present different artwork for this tool.
REVIEW ANNOTATIONS_CHANGED get_file_contents /tools/get_file_contents/annotations
  Annotations of "get_file_contents" changed. Hosts may treat read-only or destructive hints differently.
REVIEW MCP_HEADER_CHANGED list_commits /tools/list_commits/inputSchema/properties/owner/x-mcp-header
  The Streamable HTTP header mapping for this parameter changed. Tool arguments stay the same; intermediaries that keyed off the header may not.
  proof: unproven
REVIEW MCP_HEADER_CHANGED list_commits /tools/list_commits/inputSchema/properties/repo/x-mcp-header
  The Streamable HTTP header mapping for this parameter changed. Tool arguments stay the same; intermediaries that keyed off the header may not.
  proof: unproven
REVIEW OUTPUT_SCHEMA_ADDED list_commits /tools/list_commits/outputSchema
  Tool "list_commits" now declares an outputSchema. Clients that validate structuredContent may start rejecting old result shapes.
REVIEW DESCRIPTION_CHANGED list_commits /tools/list_commits/description
  Description of "list_commits" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW ICONS_CHANGED list_commits /tools/list_commits/icons
  Icons of "list_commits" changed. Hosts may present different artwork for this tool.
REVIEW ANNOTATIONS_CHANGED list_commits /tools/list_commits/annotations
  Annotations of "list_commits" changed. Hosts may treat read-only or destructive hints differently.
REVIEW MCP_HEADER_CHANGED list_issues /tools/list_issues/inputSchema/properties/owner/x-mcp-header
  The Streamable HTTP header mapping for this parameter changed. Tool arguments stay the same; intermediaries that keyed off the header may not.
  proof: unproven
REVIEW PROPERTY_REMOVED list_issues /tools/list_issues/inputSchema/properties/page
  Property "page" was removed. Callers may still send it.
  proof: unproven
REVIEW PROPERTY_REMOVED list_issues /tools/list_issues/inputSchema/properties/per_page
  Property "per_page" was removed. Callers may still send it.
  proof: unproven
REVIEW MCP_HEADER_CHANGED list_issues /tools/list_issues/inputSchema/properties/repo/x-mcp-header
  The Streamable HTTP header mapping for this parameter changed. Tool arguments stay the same; intermediaries that keyed off the header may not.
  proof: unproven
REVIEW PROPERTY_REMOVED list_issues /tools/list_issues/inputSchema/properties/sort
  Property "sort" was removed. Callers may still send it.
  proof: unproven
REVIEW OUTPUT_SCHEMA_ADDED list_issues /tools/list_issues/outputSchema
  Tool "list_issues" now declares an outputSchema. Clients that validate structuredContent may start rejecting old result shapes.
REVIEW DESCRIPTION_CHANGED list_issues /tools/list_issues/description
  Description of "list_issues" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW ICONS_CHANGED list_issues /tools/list_issues/icons
  Icons of "list_issues" changed. Hosts may present different artwork for this tool.
REVIEW ANNOTATIONS_CHANGED list_issues /tools/list_issues/annotations
  Annotations of "list_issues" changed. Hosts may treat read-only or destructive hints differently.
REVIEW MCP_HEADER_CHANGED list_pull_requests /tools/list_pull_requests/inputSchema/properties/owner/x-mcp-header
  The Streamable HTTP header mapping for this parameter changed. Tool arguments stay the same; intermediaries that keyed off the header may not.
  proof: unproven
REVIEW PROPERTY_REMOVED list_pull_requests /tools/list_pull_requests/inputSchema/properties/per_page
  Property "per_page" was removed. Callers may still send it.
  proof: unproven
REVIEW MCP_HEADER_CHANGED list_pull_requests /tools/list_pull_requests/inputSchema/properties/repo/x-mcp-header
  The Streamable HTTP header mapping for this parameter changed. Tool arguments stay the same; intermediaries that keyed off the header may not.
  proof: unproven
REVIEW OUTPUT_SCHEMA_ADDED list_pull_requests /tools/list_pull_requests/outputSchema
  Tool "list_pull_requests" now declares an outputSchema. Clients that validate structuredContent may start rejecting old result shapes.
REVIEW DESCRIPTION_CHANGED list_pull_requests /tools/list_pull_requests/description
  Description of "list_pull_requests" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW ICONS_CHANGED list_pull_requests /tools/list_pull_requests/icons
  Icons of "list_pull_requests" changed. Hosts may present different artwork for this tool.
REVIEW ANNOTATIONS_CHANGED list_pull_requests /tools/list_pull_requests/annotations
  Annotations of "list_pull_requests" changed. Hosts may treat read-only or destructive hints differently.
REVIEW MCP_HEADER_CHANGED merge_pull_request /tools/merge_pull_request/inputSchema/properties/owner/x-mcp-header
  The Streamable HTTP header mapping for this parameter changed. Tool arguments stay the same; intermediaries that keyed off the header may not.
  proof: unproven
REVIEW MCP_HEADER_CHANGED merge_pull_request /tools/merge_pull_request/inputSchema/properties/repo/x-mcp-header
  The Streamable HTTP header mapping for this parameter changed. Tool arguments stay the same; intermediaries that keyed off the header may not.
  proof: unproven
REVIEW OUTPUT_SCHEMA_ADDED merge_pull_request /tools/merge_pull_request/outputSchema
  Tool "merge_pull_request" now declares an outputSchema. Clients that validate structuredContent may start rejecting old result shapes.
REVIEW DESCRIPTION_CHANGED merge_pull_request /tools/merge_pull_request/description
  Description of "merge_pull_request" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW ICONS_CHANGED merge_pull_request /tools/merge_pull_request/icons
  Icons of "merge_pull_request" changed. Hosts may present different artwork for this tool.
REVIEW ANNOTATIONS_CHANGED merge_pull_request /tools/merge_pull_request/annotations
  Annotations of "merge_pull_request" changed. Hosts may treat read-only or destructive hints differently.
REVIEW MCP_HEADER_CHANGED push_files /tools/push_files/inputSchema/properties/owner/x-mcp-header
  The Streamable HTTP header mapping for this parameter changed. Tool arguments stay the same; intermediaries that keyed off the header may not.
  proof: unproven
REVIEW MCP_HEADER_CHANGED push_files /tools/push_files/inputSchema/properties/repo/x-mcp-header
  The Streamable HTTP header mapping for this parameter changed. Tool arguments stay the same; intermediaries that keyed off the header may not.
  proof: unproven
REVIEW OUTPUT_SCHEMA_ADDED push_files /tools/push_files/outputSchema
  Tool "push_files" now declares an outputSchema. Clients that validate structuredContent may start rejecting old result shapes.
REVIEW ICONS_CHANGED push_files /tools/push_files/icons
  Icons of "push_files" changed. Hosts may present different artwork for this tool.
REVIEW ANNOTATIONS_CHANGED push_files /tools/push_files/annotations
  Annotations of "push_files" changed. Hosts may treat read-only or destructive hints differently.
REVIEW PROPERTY_REMOVED search_code /tools/search_code/inputSchema/properties/per_page
  Property "per_page" was removed. Callers may still send it.
  proof: unproven
REVIEW OUTPUT_SCHEMA_ADDED search_code /tools/search_code/outputSchema
  Tool "search_code" now declares an outputSchema. Clients that validate structuredContent may start rejecting old result shapes.
REVIEW DESCRIPTION_CHANGED search_code /tools/search_code/description
  Description of "search_code" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW ICONS_CHANGED search_code /tools/search_code/icons
  Icons of "search_code" changed. Hosts may present different artwork for this tool.
REVIEW ANNOTATIONS_CHANGED search_code /tools/search_code/annotations
  Annotations of "search_code" changed. Hosts may treat read-only or destructive hints differently.
REVIEW PROPERTY_REMOVED search_issues /tools/search_issues/inputSchema/properties/per_page
  Property "per_page" was removed. Callers may still send it.
  proof: unproven
REVIEW OUTPUT_SCHEMA_ADDED search_issues /tools/search_issues/outputSchema
  Tool "search_issues" now declares an outputSchema. Clients that validate structuredContent may start rejecting old result shapes.
REVIEW DESCRIPTION_CHANGED search_issues /tools/search_issues/description
  Description of "search_issues" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW ICONS_CHANGED search_issues /tools/search_issues/icons
  Icons of "search_issues" changed. Hosts may present different artwork for this tool.
REVIEW ANNOTATIONS_CHANGED search_issues /tools/search_issues/annotations
  Annotations of "search_issues" changed. Hosts may treat read-only or destructive hints differently.
REVIEW OUTPUT_SCHEMA_ADDED search_repositories /tools/search_repositories/outputSchema
  Tool "search_repositories" now declares an outputSchema. Clients that validate structuredContent may start rejecting old result shapes.
REVIEW DESCRIPTION_CHANGED search_repositories /tools/search_repositories/description
  Description of "search_repositories" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW ICONS_CHANGED search_repositories /tools/search_repositories/icons
  Icons of "search_repositories" changed. Hosts may present different artwork for this tool.
REVIEW ANNOTATIONS_CHANGED search_repositories /tools/search_repositories/annotations
  Annotations of "search_repositories" changed. Hosts may treat read-only or destructive hints differently.
REVIEW PROPERTY_REMOVED search_users /tools/search_users/inputSchema/properties/per_page
  Property "per_page" was removed. Callers may still send it.
  proof: unproven
REVIEW OUTPUT_SCHEMA_ADDED search_users /tools/search_users/outputSchema
  Tool "search_users" now declares an outputSchema. Clients that validate structuredContent may start rejecting old result shapes.
REVIEW DESCRIPTION_CHANGED search_users /tools/search_users/description
  Description of "search_users" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW ICONS_CHANGED search_users /tools/search_users/icons
  Icons of "search_users" changed. Hosts may present different artwork for this tool.
REVIEW ANNOTATIONS_CHANGED search_users /tools/search_users/annotations
  Annotations of "search_users" changed. Hosts may treat read-only or destructive hints differently.
REVIEW PROPERTY_REMOVED update_pull_request_branch /tools/update_pull_request_branch/inputSchema/properties/expected_head_sha
  Property "expected_head_sha" was removed. Callers may still send it.
  proof: unproven
REVIEW MCP_HEADER_CHANGED update_pull_request_branch /tools/update_pull_request_branch/inputSchema/properties/owner/x-mcp-header
  The Streamable HTTP header mapping for this parameter changed. Tool arguments stay the same; intermediaries that keyed off the header may not.
  proof: unproven
REVIEW MCP_HEADER_CHANGED update_pull_request_branch /tools/update_pull_request_branch/inputSchema/properties/repo/x-mcp-header
  The Streamable HTTP header mapping for this parameter changed. Tool arguments stay the same; intermediaries that keyed off the header may not.
  proof: unproven
REVIEW OUTPUT_SCHEMA_ADDED update_pull_request_branch /tools/update_pull_request_branch/outputSchema
  Tool "update_pull_request_branch" now declares an outputSchema. Clients that validate structuredContent may start rejecting old result shapes.
REVIEW DESCRIPTION_CHANGED update_pull_request_branch /tools/update_pull_request_branch/description
  Description of "update_pull_request_branch" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW ICONS_CHANGED update_pull_request_branch /tools/update_pull_request_branch/icons
  Icons of "update_pull_request_branch" changed. Hosts may present different artwork for this tool.
REVIEW ANNOTATIONS_CHANGED update_pull_request_branch /tools/update_pull_request_branch/annotations
  Annotations of "update_pull_request_branch" changed. Hosts may treat read-only or destructive hints differently.
REVIEW LAUNCH_PROFILE_CHANGED /launch
  Launch profile changed. The two catalogs may not have been listed the same way.
  fix: Recapture the baseline with the same command, arguments, working directory, or URL.
REVIEW PROTOCOL_ERA_CHANGED /era
  Protocol era or version changed. The two catalogs may not have been listed under the same handshake.
  fix: Recapture both catalogs against servers that share a protocol era, or review the era change explicitly.
REVIEW CACHE_CONTRACT_CHANGED /cache
  Cache contract changed. ttlMs or cacheScope is not the same as the baseline.
  fix: Recapture with the same cache contract, or review whether callers rely on ttlMs or cacheScope.
COMPATIBLE TOOL_ADDED add_comment_to_pending_review /tools/add_comment_to_pending_review
  Tool "add_comment_to_pending_review" was added.
COMPATIBLE TOOL_ADDED add_reply_to_pull_request_comment /tools/add_reply_to_pull_request_comment
  Tool "add_reply_to_pull_request_comment" was added.
COMPATIBLE TOOL_ADDED assign_copilot_to_issue /tools/assign_copilot_to_issue
  Tool "assign_copilot_to_issue" was added.
COMPATIBLE TOOL_ADDED delete_file /tools/delete_file
  Tool "delete_file" was added.
COMPATIBLE TOOL_ADDED get_commit /tools/get_commit
  Tool "get_commit" was added.
COMPATIBLE TOOL_ADDED get_file_blame /tools/get_file_blame
  Tool "get_file_blame" was added.
COMPATIBLE TOOL_ADDED get_label /tools/get_label
  Tool "get_label" was added.
COMPATIBLE TOOL_ADDED get_latest_release /tools/get_latest_release
  Tool "get_latest_release" was added.
COMPATIBLE TOOL_ADDED get_me /tools/get_me
  Tool "get_me" was added.
COMPATIBLE TOOL_ADDED get_release_by_tag /tools/get_release_by_tag
  Tool "get_release_by_tag" was added.
COMPATIBLE TOOL_ADDED get_tag /tools/get_tag
  Tool "get_tag" was added.
COMPATIBLE TOOL_ADDED get_team_members /tools/get_team_members
  Tool "get_team_members" was added.
COMPATIBLE TOOL_ADDED get_teams /tools/get_teams
  Tool "get_teams" was added.
COMPATIBLE TOOL_ADDED issue_read /tools/issue_read
  Tool "issue_read" was added.
COMPATIBLE TOOL_ADDED issue_write /tools/issue_write
  Tool "issue_write" was added.
COMPATIBLE TOOL_ADDED list_branches /tools/list_branches
  Tool "list_branches" was added.
COMPATIBLE TOOL_ADDED list_issue_fields /tools/list_issue_fields
  Tool "list_issue_fields" was added.
COMPATIBLE TOOL_ADDED list_issue_types /tools/list_issue_types
  Tool "list_issue_types" was added.
COMPATIBLE TOOL_ADDED list_releases /tools/list_releases
  Tool "list_releases" was added.
COMPATIBLE TOOL_ADDED list_repository_collaborators /tools/list_repository_collaborators
  Tool "list_repository_collaborators" was added.
COMPATIBLE TOOL_ADDED list_tags /tools/list_tags
  Tool "list_tags" was added.
COMPATIBLE TOOL_ADDED pull_request_read /tools/pull_request_read
  Tool "pull_request_read" was added.
COMPATIBLE TOOL_ADDED pull_request_review_write /tools/pull_request_review_write
  Tool "pull_request_review_write" was added.
COMPATIBLE TOOL_ADDED request_copilot_review /tools/request_copilot_review
  Tool "request_copilot_review" was added.
COMPATIBLE TOOL_ADDED search_commits /tools/search_commits
  Tool "search_commits" was added.
COMPATIBLE TOOL_ADDED search_pull_requests /tools/search_pull_requests
  Tool "search_pull_requests" was added.
COMPATIBLE TOOL_ADDED sub_issue_write /tools/sub_issue_write
  Tool "sub_issue_write" was added.
COMPATIBLE TOOL_ADDED ui_get /tools/ui_get
  Tool "ui_get" was added.
COMPATIBLE TOOL_ADDED update_issue_comment /tools/update_issue_comment
  Tool "update_issue_comment" was added.
COMPATIBLE TOOL_ADDED update_issue_status /tools/update_issue_status
  Tool "update_issue_status" was added.
COMPATIBLE TOOL_ADDED update_pull_request /tools/update_pull_request
  Tool "update_pull_request" was added.
COMPATIBLE REQUIRED_REMOVED add_issue_comment /tools/add_issue_comment/inputSchema/properties/body
  Property "body" is now optional.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED add_issue_comment /tools/add_issue_comment/inputSchema/properties/comment_id
  Property "comment_id" was added.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED add_issue_comment /tools/add_issue_comment/inputSchema/properties/reaction
  Property "reaction" was added.
  proof: proven
COMPATIBLE ADDITIONAL_PROPERTIES_OPENED add_issue_comment /tools/add_issue_comment/inputSchema/additionalProperties
  Candidate now accepts undeclared properties.
  proof: proven
COMPATIBLE ADDITIONAL_PROPERTIES_OPENED create_branch /tools/create_branch/inputSchema/additionalProperties
  Candidate now accepts undeclared properties.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED create_or_update_file /tools/create_or_update_file/inputSchema/properties/allow_symlink_write
  Property "allow_symlink_write" was added.
  proof: proven
COMPATIBLE ADDITIONAL_PROPERTIES_OPENED create_or_update_file /tools/create_or_update_file/inputSchema/additionalProperties
  Candidate now accepts undeclared properties.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED create_pull_request /tools/create_pull_request/inputSchema/properties/reviewers
  Property "reviewers" was added.
  proof: proven
COMPATIBLE ADDITIONAL_PROPERTIES_OPENED create_pull_request /tools/create_pull_request/inputSchema/additionalProperties
  Candidate now accepts undeclared properties.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED create_repository /tools/create_repository/inputSchema/properties/organization
  Property "organization" was added.
  proof: proven
COMPATIBLE ADDITIONAL_PROPERTIES_OPENED create_repository /tools/create_repository/inputSchema/additionalProperties
  Candidate now accepts undeclared properties.
  proof: proven
COMPATIBLE ADDITIONAL_PROPERTIES_OPENED fork_repository /tools/fork_repository/inputSchema/additionalProperties
  Candidate now accepts undeclared properties.
  proof: proven
COMPATIBLE REQUIRED_REMOVED get_file_contents /tools/get_file_contents/inputSchema/properties/path
  Property "path" is now optional.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED get_file_contents /tools/get_file_contents/inputSchema/properties/fields
  Property "fields" was added.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED get_file_contents /tools/get_file_contents/inputSchema/properties/ref
  Property "ref" was added.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED get_file_contents /tools/get_file_contents/inputSchema/properties/sha
  Property "sha" was added.
  proof: proven
COMPATIBLE ADDITIONAL_PROPERTIES_OPENED get_file_contents /tools/get_file_contents/inputSchema/additionalProperties
  Candidate now accepts undeclared properties.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED list_commits /tools/list_commits/inputSchema/properties/author
  Property "author" was added.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED list_commits /tools/list_commits/inputSchema/properties/fields
  Property "fields" was added.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED list_commits /tools/list_commits/inputSchema/properties/path
  Property "path" was added.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED list_commits /tools/list_commits/inputSchema/properties/since
  Property "since" was added.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED list_commits /tools/list_commits/inputSchema/properties/until
  Property "until" was added.
  proof: proven
COMPATIBLE ADDITIONAL_PROPERTIES_OPENED list_commits /tools/list_commits/inputSchema/additionalProperties
  Candidate now accepts undeclared properties.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED list_issues /tools/list_issues/inputSchema/properties/after
  Property "after" was added.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED list_issues /tools/list_issues/inputSchema/properties/field_filters
  Property "field_filters" was added.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED list_issues /tools/list_issues/inputSchema/properties/fields
  Property "fields" was added.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED list_issues /tools/list_issues/inputSchema/properties/orderBy
  Property "orderBy" was added.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED list_issues /tools/list_issues/inputSchema/properties/perPage
  Property "perPage" was added.
  proof: proven
COMPATIBLE ADDITIONAL_PROPERTIES_OPENED list_issues /tools/list_issues/inputSchema/additionalProperties
  Candidate now accepts undeclared properties.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED list_pull_requests /tools/list_pull_requests/inputSchema/properties/fields
  Property "fields" was added.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED list_pull_requests /tools/list_pull_requests/inputSchema/properties/perPage
  Property "perPage" was added.
  proof: proven
COMPATIBLE ADDITIONAL_PROPERTIES_OPENED list_pull_requests /tools/list_pull_requests/inputSchema/additionalProperties
  Candidate now accepts undeclared properties.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED merge_pull_request /tools/merge_pull_request/inputSchema/properties/expectedHeadSha
  Property "expectedHeadSha" was added.
  proof: proven
COMPATIBLE ADDITIONAL_PROPERTIES_OPENED merge_pull_request /tools/merge_pull_request/inputSchema/additionalProperties
  Candidate now accepts undeclared properties.
  proof: proven
COMPATIBLE ADDITIONAL_PROPERTIES_OPENED push_files /tools/push_files/inputSchema/additionalProperties
  Candidate now accepts undeclared properties.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED search_code /tools/search_code/inputSchema/properties/fields
  Property "fields" was added.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED search_code /tools/search_code/inputSchema/properties/perPage
  Property "perPage" was added.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED search_code /tools/search_code/inputSchema/properties/sort
  Property "sort" was added.
  proof: proven
COMPATIBLE ADDITIONAL_PROPERTIES_OPENED search_code /tools/search_code/inputSchema/additionalProperties
  Candidate now accepts undeclared properties.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED search_issues /tools/search_issues/inputSchema/properties/fields
  Property "fields" was added.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED search_issues /tools/search_issues/inputSchema/properties/owner
  Property "owner" was added.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED search_issues /tools/search_issues/inputSchema/properties/perPage
  Property "perPage" was added.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED search_issues /tools/search_issues/inputSchema/properties/repo
  Property "repo" was added.
  proof: proven
COMPATIBLE ADDITIONAL_PROPERTIES_OPENED search_issues /tools/search_issues/inputSchema/additionalProperties
  Candidate now accepts undeclared properties.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED search_repositories /tools/search_repositories/inputSchema/properties/minimal_output
  Property "minimal_output" was added.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED search_repositories /tools/search_repositories/inputSchema/properties/order
  Property "order" was added.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED search_repositories /tools/search_repositories/inputSchema/properties/sort
  Property "sort" was added.
  proof: proven
COMPATIBLE ADDITIONAL_PROPERTIES_OPENED search_repositories /tools/search_repositories/inputSchema/additionalProperties
  Candidate now accepts undeclared properties.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED search_users /tools/search_users/inputSchema/properties/perPage
  Property "perPage" was added.
  proof: proven
COMPATIBLE ADDITIONAL_PROPERTIES_OPENED search_users /tools/search_users/inputSchema/additionalProperties
  Candidate now accepts undeclared properties.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED update_pull_request_branch /tools/update_pull_request_branch/inputSchema/properties/expectedHeadSha
  Property "expectedHeadSha" was added.
  proof: proven
COMPATIBLE ADDITIONAL_PROPERTIES_OPENED update_pull_request_branch /tools/update_pull_request_branch/inputSchema/additionalProperties
  Candidate now accepts undeclared properties.
  proof: proven
```

A host can also hide a rename after rewriting names. See [Cursor MCP tool renamed](cursor-mcp-tool-renamed.md). The full matrix is in [compatibility.md](compatibility.md). The committed catalogs are in [corpus/README.md](../corpus/README.md). Snapshot yesterday's catalog, then `check` today's server.
