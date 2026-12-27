# Host-visible catalog

The model often does not see raw `tools/list`. A named client rewrites tool names, applies a length budget, and may drop or collide tools before the model chooses one. `assembleHostCatalog` applies the documented rewrite rules for one named host, then the caller compares the assembled catalogs with the existing `compareTools` engine.

This module is **not** a full host emulator. It does not start Claude Code, Cursor, or VS Code. It does not parse real client config files. It does not rewrite schemas, truncate names with a hash, or generate VS Code `mcp_` prefixes.

## API

```ts
assembleHostCatalog({ host, serverKey, tools }) => { tools, findings }
```

- `host`: `claude-code` | `cursor` | `vscode` | `raw`
- `serverKey`: the MCP server key the host would use in the assembled name or combined-length check
- `tools`: one server catalog
- assembled `tools` keep descriptions, schemas, and other fields; only `name` changes, or a tool is omitted
- `findings` use the same `breaking` / `review` / `compatible` severities as the rest of the checker

A tiny fixture shape is enough: `{ "host", "serverKey", "tools" }`. `loadHostCatalogFile` reads that shape.

Typical use: assemble yesterday's catalog and today's catalog for the same host, then pass both tool arrays to `compareTools`.

## Profiles

| Host | Name rewrite | Length rule | Collision |
| --- | --- | --- | --- |
| `claude-code` | `mcp__<server>__<tool>` | assembled name over **128** is a hard drop (`breaking`, tool omitted) | two tools with the same assembled name are `breaking` |
| `cursor` | `.` in the tool name becomes `_` | server-key length plus rewritten tool-name length over **60** is a warning budget (`review`); the tool stays | two tools with the same rewritten name are `breaking` |
| `vscode` | `.` in the tool name becomes `_` | rewritten tool name over **64** is a budget (`review`); the tool stays, unsliced | two tools with the same rewritten name are `breaking` |
| `raw` | identity | none | two tools with the same wire name are `breaking` |

Exceeding a hard drop limit is `breaking` because the tool disappears from the assembled catalog. Exceeding a documented warning budget is `review`.

Later tools in a collision are omitted so the assembled catalog has unique names for `compareTools`.

## Length limits used by this checker

- **Claude Code 128.** Official Claude Code docs say MCP tools are named `mcp__<server>__<tool>` and that Claude Code leaves a tool out when that full name is over 128 characters: [Connect Claude Code to tools via MCP](https://code.claude.com/docs/en/mcp) (`Tools with names longer than 128 characters`) and [Agent SDK MCP naming](https://code.claude.com/docs/en/agent-sdk/mcp). Server-key characters outside `[A-Za-z0-9_-]` are replaced with `_`, matching the Agent SDK examples (`my.server` → `mcp__my_server__list_issues`). Plugin-bundled names of the form `mcp__plugin_<plugin>_<server>__<tool>` are out of scope.
- **Cursor 60.** Cursor staff on the public forum described a 60-character combined server-name plus tool-name check, and later said a warning can appear while the agent still calls the tool after truncation: [Google GWS CLI tool names too long?](https://forum.cursor.com/t/google-gws-cli-tool-names-too-long/153918), [PostHog MCP Tool Names Too Long](https://forum.cursor.com/t/posthog-mcp-tool-names-too-long/155408). This checker did not find that number on Cursor product docs, so 60 is a **documented host limit used by this checker**. Exceeding 60 is `review`, not a drop. Dot rewrite is from a staff reply that `act.click` becomes `act_click`: [Cursor incorrectly filters out MCP tool names containing dots](https://forum.cursor.com/t/cursor-incorrectly-filters-out-mcp-tool-names-containing-dots-and-hyphens-despite-being-valid-per-mcp-spec/157635). Combined length is `serverKey.length + rewrittenToolName.length`; this module does not invent a Cursor prefix or hash truncation.
- **VS Code 64.** VS Code source defines `McpToolName.MaxLength = 64` and builds an id as `(prefix + toolName)` with dots replaced, then sliced to 64: [`mcpTypes.ts`](https://github.com/microsoft/vscode/blob/main/src/vs/workbench/contrib/mcp/common/mcpTypes.ts), [`mcpServer.ts`](https://github.com/microsoft/vscode/blob/main/src/vs/workbench/contrib/mcp/common/mcpServer.ts). This v1 checker rewrites `.` to `_` and flags rewritten tool names over 64 as `review`. It does **not** generate the `mcp_` prefix or apply the slice. A collision after the documented dot rewrite is `breaking`.

## Schema sanitizer

Some hosts have been reported to mishandle `$ref` / `$defs`. This v1 module does not rewrite schemas. If a non-`raw` host catalog contains those keywords in `inputSchema` or `outputSchema`, it emits `HOST_SANITIZER_UNPROVEN` as `review`. That finding means the checker cannot prove the schema the model sees. It is not a claim of full Cursor or Claude schema emulation.

## Finding codes

| Code | Severity | Meaning |
| --- | --- | --- |
| `HOST_TOOL_DROPPED` | breaking | Assembled name exceeded a hard drop limit; the tool is omitted |
| `HOST_NAME_COLLISION` | breaking | Two tools map to the same assembled name |
| `HOST_NAME_BUDGET` | review | Assembled or combined name exceeded a warning or unsliced budget |
| `HOST_SANITIZER_UNPROVEN` | review | Schema contains `$ref` or `$defs`; schemas were left unchanged |

## What this is not

- Not a live host, Inspector replacement, or config doctor
- Not a reverse-engineer of `~/.cursor/mcp.json`, `.vscode/mcp.json`, or Claude Desktop config
- Not a promise that every Cursor, Claude, or VS Code version still uses these rules
- Not a substitute for `compareTools` on the assembled catalogs
