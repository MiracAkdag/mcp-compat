# Cursor MCP tool renamed

A Cursor session can fail after an MCP tool rename even when Inspector still lists today's tools. Cursor presents a rewritten catalog to the model. The wire name and the host name are not always the same string.

Two different breaks show up in search:

1. The server renamed or removed the tool. Yesterday's Cursor config still calls the old wire name. `compare` and `check` report `TOOL_REMOVED`.
2. The server kept a wire-compatible catalog, but Cursor's documented rewrite made two names collide, or the combined server-plus-tool length crossed the 60-character warning budget.

## Wire rename

Playwright MCP renamed `browser_run_code` to `browser_run_code_unsafe`. Cursor still has the old name in the previous catalog. That is a wire break:

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat compare corpus/pairs/playwright-mcp@0.0.71.json corpus/pairs/playwright-mcp@0.0.72.json
```

The same check applies to any server whose `tools/list` dropped a name Cursor already used. Snapshot the catalog Cursor used yesterday, then check today's server.

## Host rewrite

`host --host cursor` applies the documented Cursor rewrite, then runs the same engine:

- `.` in the tool name becomes `_`
- server-key length plus rewritten tool-name length over **60** is `review`; the tool stays
- two tools that rewrite to the same name are `breaking`

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat host baseline.json candidate.json --host cursor --server-key playwright
```

`files.read` and `files_read` can collide after the dot rewrite. That collision is `HOST_NAME_COLLISION`. The 60-character budget is forum-sourced, not a full Cursor emulator. Details are in [host.md](host.md).

A Cursor MCP tool rename is still a compatibility question: can the catalog Cursor used yesterday still be called today, on the wire and after the names Cursor actually shows? Use `check` for the wire catalog. Use `host --host cursor` when the assembled names are what changed.
