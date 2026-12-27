# Required parameter added

Yesterday's MCP caller omits a field the old schema marked optional, or never sent that field at all. If today's `tools/list` makes the field required, the same arguments fail. Agents do not get a compiler error. They call the old shape.

`mcp-catalog-compat` reports that change as `REQUIRED_ADDED`. Default CI fails.

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat demo breaking
```

The bundled fixture adds required `workspace` on `search_notes`:

```text
BREAKING REQUIRED_ADDED search_notes /tools/search_notes/inputSchema/properties/workspace
  Property "workspace" is now required. Callers that omit it will fail.
  fix: Keep "workspace" optional, or ship a new tool name.
```

An optional add is the opposite verdict. Adding `cursor` and raising `limit` stays compatible:

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat demo optional-add
```

Real catalogs show the same split.

Chrome DevTools MCP `1.7.0` required only `uid` on `click`. Version `1.8.0` required `pageId` as well. A caller that still sends `{ "uid": "..." }` is rejected.

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat compare corpus/pairs/chrome-devtools-mcp@1.7.0.json corpus/pairs/chrome-devtools-mcp@1.8.0.json
```

```text
BREAKING REQUIRED_ADDED click /tools/click/inputSchema/properties/pageId
  Property "pageId" is now required. Callers that omit it will fail.
```

Context7 `2.0.0` made `query` required on `resolve-library-id`, and removed `get-library-docs`:

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat compare corpus/pairs/context7-mcp@1.0.33.json corpus/pairs/context7-mcp@2.0.0.json
```

Keep the new parameter optional, or ship a new tool name. After a reviewed change, rewrite the committed baseline with `update` on a developer machine. CI runs `check` and never writes the baseline.

See [mcp-tool-renamed.md](mcp-tool-renamed.md) for rename breaks, [breaking-changes.md](breaking-changes.md) for the search-oriented matrix, and [ci.md](ci.md) for the pull-request recipe.
