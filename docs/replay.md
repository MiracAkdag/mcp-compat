# Offline `tools/call` replay

Schema compare asks whether yesterday's caller can still call today's catalog. Replay asks a narrower question: which of **this agent's recorded calls** break against that catalog?

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.8.0 mcp-catalog-compat replay <catalog> <traces>
```

From a clone:

```bash
node dist/cli.js replay corpus/pairs/chrome-devtools-mcp@1.8.0.json traces.jsonl
```

`replay` loads a saved `tools/list` catalog and a local traces file. For each recorded call it checks that the tool still exists, that `execution.taskSupport` is not `required`, and that `arguments` still match the tool's `inputSchema` under that schema's dialect. Validation is Ajv. The command never starts a server, never opens HTTP, and never executes a tool.

Accepted catalogs are the same files `compare` accepts: `{ "tools": [ ... ] }`, a JSON-RPC `tools/list` response, a bare tool array, or a lockfile written by `snapshot`.

## Trace formats

Each trace is `{ "tool": "<name>", "arguments": { ... } }`. Optional `id` and `timestamp` strings are copied through to the report.

Three file shapes are accepted:

1. JSON array:

```json
[
  { "id": "click-old", "tool": "click", "arguments": { "uid": "1_1" } }
]
```

2. Wrapper object:

```json
{
  "traces": [
    { "tool": "click", "arguments": { "uid": "1_1" } }
  ]
}
```

3. JSONL, one object per non-empty line:

```jsonl
{"id":"click-old","tool":"click","arguments":{"uid":"1_1"}}
{"tool":"browser_run_code","arguments":{"code":"async (page) => page.title()"}}
```

JSON documents follow [schemas/traces.v1.schema.json](../schemas/traces.v1.schema.json). JSONL is the same objects, one per line. `tool` must be a non-empty string. `arguments` must be a plain object. The loader refuses a symlink by default and refuses a file larger than 20 MiB. Duplicate tool names in the catalog are an input error.

Redact secrets from recorded arguments before committing a traces file. Replay prints tool names and reasons. It does not print the full argument object on a break.

## Report

Text output lists counts, then every non-`ok` outcome:

```text
mcp-catalog-compat replay  1 traces, 1 unique tools
0 ok, 1 broken, 0 unvalidated
broken tools: click

BROKEN INVALID_ARGUMENTS click (click-old)
  Tool "click" arguments are missing required property "pageId".
  dialect: draft-07
```

`--json` prints `mcp-catalog-compat.replay.v1` with `summary` and `outcomes`.

| Status | Meaning |
| --- | --- |
| `ok` | The tool is present, task support is not required, and Ajv accepted `arguments` (or the tool has no `inputSchema`). |
| `broken` | `TOOL_REMOVED`, `TASK_SUPPORT_REQUIRED`, or `INVALID_ARGUMENTS`. |
| `unvalidated` | `SCHEMA_UNCOMPILABLE`. The input schema could not be compiled, so the call is not treated as a silent pass. |

## Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Every trace is `ok`. |
| `1` | At least one trace is `broken` or `unvalidated`. |
| `2` | The catalog or traces file could not be loaded, or the traces file is malformed. |

## Chrome DevTools MCP: `pageId` became required

Chrome DevTools MCP `1.7.0` required only `uid` on `click`. Version `1.8.0` also requires `pageId`. A caller that recorded `{ "uid": "1_1" }` still matches `1.7.0` and fails `1.8.0`.

`traces.jsonl`:

```jsonl
{"id":"click-old","tool":"click","arguments":{"uid":"1_1"}}
```

Against the older catalog, the recorded call is still valid:

```bash
node dist/cli.js replay corpus/pairs/chrome-devtools-mcp@1.7.0.json traces.jsonl
```

```text
mcp-catalog-compat replay  1 traces, 1 unique tools
1 ok, 0 broken, 0 unvalidated

All recorded calls still match the catalog.
```

Exit `0`.

Against `1.8.0`, the same recorded call breaks:

```bash
node dist/cli.js replay corpus/pairs/chrome-devtools-mcp@1.8.0.json traces.jsonl
```

```text
mcp-catalog-compat replay  1 traces, 1 unique tools
0 ok, 1 broken, 0 unvalidated
broken tools: click

BROKEN INVALID_ARGUMENTS click (click-old)
  Tool "click" arguments are missing required property "pageId".
  dialect: draft-07
```

Exit `1`. Compare on the same pair reports `REQUIRED_ADDED` with certified witness `{"uid":""}`. Replay names the actual recorded call that would fail in the session.

## Playwright MCP: `browser_run_code` was removed

`@playwright/mcp@0.0.71` listed `browser_run_code`. Version `0.0.72` lists `browser_run_code_unsafe` instead. A recorded call to the old name is `TOOL_REMOVED`.

```jsonl
{"id":"run-code","tool":"browser_run_code","arguments":{"code":"async (page) => page.title()"}}
```

```bash
node dist/cli.js replay corpus/pairs/playwright-mcp@0.0.72.json traces.jsonl
```

```text
mcp-catalog-compat replay  1 traces, 1 unique tools
0 ok, 1 broken, 0 unvalidated
broken tools: browser_run_code

BROKEN TOOL_REMOVED browser_run_code (run-code)
  Tool "browser_run_code" is not present in the catalog.
```

Exit `1`. The same traces file against `0.0.71` is `ok`.

## Context7 `1.0.33` → `2.0.0`

A session that called `get-library-docs` and `resolve-library-id` with only `libraryName` still matches Context7 `1.0.33`. Against `2.0.0`, replay reports `TOOL_REMOVED` for `get-library-docs` and `INVALID_ARGUMENTS` for `resolve-library-id` because `query` is now required.

## What replay checks

- Missing tool name → `TOOL_REMOVED`
- `execution.taskSupport` is `required` → `TASK_SUPPORT_REQUIRED`
- No `inputSchema` → `ok`
- Ajv accepts `arguments` → `ok`
- Ajv rejects `arguments` → `INVALID_ARGUMENTS`
- Schema cannot be compiled → `SCHEMA_UNCOMPILABLE` (`unvalidated`)

Replay does not re-run the directional catalog compare. Use `compare` or `check` for schema-level breaking changes that no recorded call happened to exercise. Use `replay` when you have the calls the agent actually made.

## Zero live tool execution

`replay` reads two local files. It does not spawn a stdio server, does not `fetch` a Streamable HTTP URL, and does not send `tools/call`. `behavior --call` remains the opt-in live path, and it still requires an explicit `--allow` list.

Related: [compatibility.md](compatibility.md), [ci.md](ci.md), [rules.md](rules.md).
