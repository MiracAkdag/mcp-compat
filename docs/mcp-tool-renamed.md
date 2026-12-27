# MCP tool renamed

An MCP client that already knows yesterday's catalog still calls the old tool name. If today's `tools/list` dropped that name, the call fails even when a replacement tool exists under a new name.

`mcp-catalog-compat` treats a rename as `TOOL_REMOVED` plus `TOOL_ADDED`. The missing old name is **breaking**. The new name is **compatible**, because yesterday's caller was not using it.

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.3.5 mcp-catalog-compat compare corpus/pairs/playwright-mcp@0.0.71.json corpus/pairs/playwright-mcp@0.0.72.json
```

Playwright MCP `0.0.71` listed `browser_run_code`. Version `0.0.72` listed `browser_run_code_unsafe` instead. The checker reports:

```text
BREAKING TOOL_REMOVED browser_run_code /tools/browser_run_code
  Tool "browser_run_code" is missing from the candidate.
COMPATIBLE TOOL_ADDED browser_run_code_unsafe /tools/browser_run_code_unsafe
  Tool "browser_run_code_unsafe" was added.
```

A `git diff` of the two catalogs also shows the new name. The directional check is the one that fails the old caller.

GitHub MCP made the same kind of change at a larger scale. `@modelcontextprotocol/server-github@2025.4.8` listed `get_pull_request`, `get_issue`, `create_issue`, and `update_issue`. Official `github-mcp-server@2.4.2` listed `pull_request_read`, `issue_read`, and `issue_write`. Those old names are `TOOL_REMOVED`.

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.3.5 mcp-catalog-compat compare corpus/pairs/server-github@2025.4.8.json corpus/pairs/github-mcp-server@2.4.2.json
```

Keep the old name as an alias, or bump a major version and document the removal. Snapshot yesterday's catalog, then `check` today's server:

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.3.5 mcp-catalog-compat snapshot --out mcp-tools.json -- npx -y some-mcp-server
npx --yes --package=github:MiracAkdag/mcp-compat#v0.3.5 mcp-catalog-compat check mcp-tools.json -- npx -y some-mcp-server
```

A host can also hide a rename after rewriting names. See [Cursor MCP tool renamed](cursor-mcp-tool-renamed.md). The full matrix is in [compatibility.md](compatibility.md). The committed catalogs are in [corpus/README.md](../corpus/README.md).
