# Required parameter added

Yesterday's MCP caller omits a field the old schema marked optional, or never sent that field at all. If today's `tools/list` makes the field required, the same arguments fail. Agents do not get a compiler error. They call the old shape.

`mcp-catalog-compat` reports that change as `REQUIRED_ADDED`. Default CI fails.

The bundled fixture `examples/breaking.json` adds required `workspace` on `search_notes`. That demo is separate from the real catalog below. The Chrome DevTools pair is the corpus case.

## Chrome DevTools MCP 1.7.0 → 1.8.0

Chrome DevTools MCP `1.7.0` required only `uid` on `click`. Version `1.8.0` required `pageId` as well. A caller that still sends `{ "uid": "..." }` is rejected. The certified witness for that `click` finding is `{"uid":""}`.

The same `pageId` requirement landed on many other page-scoped tools, not only `click`. `upload_file` changed more than `pageId`:

- 1.7.0 required `uid` and `filePath` (a string).
- 1.8.0 required `pageId`, `uid`, and `filePaths` (an array). `filePath` left the schema.

The compare therefore reports `PROPERTY_REMOVED` on `upload_file.filePath` together with `REQUIRED_ADDED` on `filePaths` and `pageId`. Description rewrites stay `review`. The lockfile launch args changed from `chrome-devtools-mcp@1.7.0` to `1.8.0`, so `LAUNCH_PROFILE_CHANGED` is also in the report.

Counts from the CLI run below: **27 breaking, 10 review, 2 compatible**. Catalog-only `compareTools` is **27 breaking, 9 review, 2 compatible**. The CLI count is 10 because `compare` adds `LAUNCH_PROFILE_CHANGED`. Both catalogs still list 29 tools.

```bash
node dist/cli.js compare corpus/pairs/chrome-devtools-mcp@1.7.0.json corpus/pairs/chrome-devtools-mcp@1.8.0.json
```

```text
mcp-catalog-compat  29 baseline tools, 29 candidate tools
27 breaking, 10 review, 2 compatible

BREAKING REQUIRED_ADDED click /tools/click/inputSchema/properties/pageId
  Property "pageId" is now required. Callers that omit it will fail.
  witness (certified): {"uid":""}
  proof: witness
  fix: Keep "pageId" optional, or ship a new tool name.
BREAKING REQUIRED_ADDED drag /tools/drag/inputSchema/properties/pageId
  Property "pageId" is now required. Callers that omit it will fail.
  witness (certified): {"from_uid":"","to_uid":""}
  proof: witness
  fix: Keep "pageId" optional, or ship a new tool name.
BREAKING REQUIRED_ADDED emulate /tools/emulate/inputSchema/properties/pageId
  Property "pageId" is now required. Callers that omit it will fail.
  witness (certified): {}
  proof: witness
  fix: Keep "pageId" optional, or ship a new tool name.
BREAKING REQUIRED_ADDED evaluate_script /tools/evaluate_script/inputSchema/properties/pageId
  Property "pageId" is now required. Callers that omit it will fail.
  witness (certified): {"function":""}
  proof: witness
  fix: Keep "pageId" optional, or ship a new tool name.
BREAKING REQUIRED_ADDED fill /tools/fill/inputSchema/properties/pageId
  Property "pageId" is now required. Callers that omit it will fail.
  witness (certified): {"uid":"","value":""}
  proof: witness
  fix: Keep "pageId" optional, or ship a new tool name.
BREAKING REQUIRED_ADDED fill_form /tools/fill_form/inputSchema/properties/pageId
  Property "pageId" is now required. Callers that omit it will fail.
  witness (certified): {"elements":[]}
  proof: witness
  fix: Keep "pageId" optional, or ship a new tool name.
BREAKING REQUIRED_ADDED get_console_message /tools/get_console_message/inputSchema/properties/pageId
  Property "pageId" is now required. Callers that omit it will fail.
  witness (certified): {"msgid":0}
  proof: witness
  fix: Keep "pageId" optional, or ship a new tool name.
BREAKING REQUIRED_ADDED get_network_request /tools/get_network_request/inputSchema/properties/pageId
  Property "pageId" is now required. Callers that omit it will fail.
  witness (certified): {}
  proof: witness
  fix: Keep "pageId" optional, or ship a new tool name.
BREAKING REQUIRED_ADDED handle_dialog /tools/handle_dialog/inputSchema/properties/pageId
  Property "pageId" is now required. Callers that omit it will fail.
  witness (certified): {"action":"accept"}
  proof: witness
  fix: Keep "pageId" optional, or ship a new tool name.
BREAKING REQUIRED_ADDED hover /tools/hover/inputSchema/properties/pageId
  Property "pageId" is now required. Callers that omit it will fail.
  witness (certified): {"uid":""}
  proof: witness
  fix: Keep "pageId" optional, or ship a new tool name.
BREAKING REQUIRED_ADDED lighthouse_audit /tools/lighthouse_audit/inputSchema/properties/pageId
  Property "pageId" is now required. Callers that omit it will fail.
  witness (certified): {}
  proof: witness
  fix: Keep "pageId" optional, or ship a new tool name.
BREAKING REQUIRED_ADDED list_console_messages /tools/list_console_messages/inputSchema/properties/pageId
  Property "pageId" is now required. Callers that omit it will fail.
  witness (certified): {}
  proof: witness
  fix: Keep "pageId" optional, or ship a new tool name.
BREAKING REQUIRED_ADDED list_network_requests /tools/list_network_requests/inputSchema/properties/pageId
  Property "pageId" is now required. Callers that omit it will fail.
  witness (certified): {}
  proof: witness
  fix: Keep "pageId" optional, or ship a new tool name.
BREAKING REQUIRED_ADDED navigate_page /tools/navigate_page/inputSchema/properties/pageId
  Property "pageId" is now required. Callers that omit it will fail.
  witness (certified): {}
  proof: witness
  fix: Keep "pageId" optional, or ship a new tool name.
BREAKING REQUIRED_ADDED performance_analyze_insight /tools/performance_analyze_insight/inputSchema/properties/pageId
  Property "pageId" is now required. Callers that omit it will fail.
  witness (certified): {"insightSetId":"","insightName":""}
  proof: witness
  fix: Keep "pageId" optional, or ship a new tool name.
BREAKING REQUIRED_ADDED performance_start_trace /tools/performance_start_trace/inputSchema/properties/pageId
  Property "pageId" is now required. Callers that omit it will fail.
  witness (certified): {}
  proof: witness
  fix: Keep "pageId" optional, or ship a new tool name.
BREAKING REQUIRED_ADDED performance_stop_trace /tools/performance_stop_trace/inputSchema/properties/pageId
  Property "pageId" is now required. Callers that omit it will fail.
  witness (certified): {}
  proof: witness
  fix: Keep "pageId" optional, or ship a new tool name.
BREAKING REQUIRED_ADDED press_key /tools/press_key/inputSchema/properties/pageId
  Property "pageId" is now required. Callers that omit it will fail.
  witness (certified): {"key":""}
  proof: witness
  fix: Keep "pageId" optional, or ship a new tool name.
BREAKING REQUIRED_ADDED resize_page /tools/resize_page/inputSchema/properties/pageId
  Property "pageId" is now required. Callers that omit it will fail.
  witness (certified): {"width":0,"height":0}
  proof: witness
  fix: Keep "pageId" optional, or ship a new tool name.
BREAKING REQUIRED_ADDED take_heapsnapshot /tools/take_heapsnapshot/inputSchema/properties/pageId
  Property "pageId" is now required. Callers that omit it will fail.
  witness (certified): {"filePath":""}
  proof: witness
  fix: Keep "pageId" optional, or ship a new tool name.
BREAKING REQUIRED_ADDED take_screenshot /tools/take_screenshot/inputSchema/properties/pageId
  Property "pageId" is now required. Callers that omit it will fail.
  witness (certified): {}
  proof: witness
  fix: Keep "pageId" optional, or ship a new tool name.
BREAKING REQUIRED_ADDED take_snapshot /tools/take_snapshot/inputSchema/properties/pageId
  Property "pageId" is now required. Callers that omit it will fail.
  witness (certified): {}
  proof: witness
  fix: Keep "pageId" optional, or ship a new tool name.
BREAKING REQUIRED_ADDED type_text /tools/type_text/inputSchema/properties/pageId
  Property "pageId" is now required. Callers that omit it will fail.
  witness (certified): {"text":""}
  proof: witness
  fix: Keep "pageId" optional, or ship a new tool name.
BREAKING PROPERTY_REMOVED upload_file /tools/upload_file/inputSchema/properties/filePath
  Property "filePath" was removed. Callers may still send it.
  witness (certified): {"uid":"","filePath":""}
  proof: witness
BREAKING REQUIRED_ADDED upload_file /tools/upload_file/inputSchema/properties/filePaths
  Property "filePaths" is now required. Callers that omit it will fail.
  witness (certified): {"uid":"","filePath":""}
  proof: witness
  fix: Keep "filePaths" optional, or ship a new tool name.
BREAKING REQUIRED_ADDED upload_file /tools/upload_file/inputSchema/properties/pageId
  Property "pageId" is now required. Callers that omit it will fail.
  witness (certified): {"uid":"","filePath":""}
  proof: witness
  fix: Keep "pageId" optional, or ship a new tool name.
BREAKING REQUIRED_ADDED wait_for /tools/wait_for/inputSchema/properties/pageId
  Property "pageId" is now required. Callers that omit it will fail.
  witness (certified): {"text":["a"]}
  proof: witness
  fix: Keep "pageId" optional, or ship a new tool name.
REVIEW DESCRIPTION_CHANGED emulate /tools/emulate/description
  Description of "emulate" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW DESCRIPTION_CHANGED evaluate_script /tools/evaluate_script/description
  Description of "evaluate_script" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW DESCRIPTION_CHANGED list_console_messages /tools/list_console_messages/description
  Description of "list_console_messages" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW DESCRIPTION_CHANGED list_network_requests /tools/list_network_requests/description
  Description of "list_network_requests" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW DESCRIPTION_CHANGED performance_start_trace /tools/performance_start_trace/description
  Description of "performance_start_trace" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW DESCRIPTION_CHANGED performance_stop_trace /tools/performance_stop_trace/description
  Description of "performance_stop_trace" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW DESCRIPTION_CHANGED resize_page /tools/resize_page/description
  Description of "resize_page" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW DESCRIPTION_CHANGED take_heapsnapshot /tools/take_heapsnapshot/description
  Description of "take_heapsnapshot" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW DESCRIPTION_CHANGED take_snapshot /tools/take_snapshot/description
  Description of "take_snapshot" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW LAUNCH_PROFILE_CHANGED /launch
  Launch profile changed. The two catalogs may not have been listed the same way.
  fix: Recapture the baseline with the same command, arguments, working directory, or URL.
COMPATIBLE OPTIONAL_PROPERTY_ADDED evaluate_script /tools/evaluate_script/inputSchema/properties/waitForStableDom
  Property "waitForStableDom" was added.
  proof: proven
COMPATIBLE OPTIONAL_PROPERTY_ADDED list_console_messages /tools/list_console_messages/inputSchema/properties/includeStackTraces
  Property "includeStackTraces" was added.
  proof: proven
```

## Context7 1.0.33 → 2.0.0

Context7 is a second committed pair. `2.0.0` made `query` required on `resolve-library-id`, removed `get-library-docs`, and added `query-docs`. The certified witness for the required `query` is `{"libraryName":""}`.

CLI counts: **2 breaking, 2 review, 1 compatible**. Catalog-only `compareTools` is **2 breaking, 1 review, 1 compatible**. The CLI count is 2 review because `compare` adds `LAUNCH_PROFILE_CHANGED`.

```bash
node dist/cli.js compare corpus/pairs/context7-mcp@1.0.33.json corpus/pairs/context7-mcp@2.0.0.json
```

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

Keep the new parameter optional, or ship a new tool name. After a reviewed change, rewrite the committed baseline with `update` on a developer machine. CI runs `check` and never writes the baseline.

See [mcp-tool-renamed.md](mcp-tool-renamed.md) for rename breaks, [breaking-changes.md](breaking-changes.md) for the search-oriented matrix, and [ci.md](ci.md) for the pull-request recipe.
