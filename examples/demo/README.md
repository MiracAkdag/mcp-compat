# Three-commit demo

These servers list tools over the MCP `2026-07-28` handshake. They never expect a tool call.

| Server | Catalog |
| --- | --- |
| `server-a.mjs` | `search_notes` requires `query`. Optional `format` is `plain` or `markdown`. Optional `limit` maxes at 50. `list_notebooks` is present. Output guarantees `hits` and `total`. |
| `server-b.mjs` | `list_notebooks` is gone. `workspace` is required. `format` keeps only `plain`. Output no longer guarantees `total`. |
| `server-c.mjs` | Same tools as A. `search_notes` adds optional `cursor`, raises `limit` maximum to 100, and rewrites the description. |

`git diff` of `tools/list` fails on B and C. Directional `check` fails only on B. C is compatible for yesterday's caller; `--fail-on review` still fails because the model-facing description changed. Copy each revision onto one `server.mjs` path when you want the recorded launch profile to stay the same. Recorded output is in [docs/demo.md](../../docs/demo.md).

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.5.0 mcp-catalog-compat demo live
```

From a local clone, the same loop is:

```bash
node dist/cli.js snapshot --out baseline.json -- node examples/demo/server-a.mjs
node dist/cli.js check baseline.json -- node examples/demo/server-a.mjs
node dist/cli.js check baseline.json -- node examples/demo/server-b.mjs
node dist/cli.js check baseline.json -- node examples/demo/server-c.mjs
node dist/cli.js check baseline.json --fail-on review -- node examples/demo/server-c.mjs
```

On Windows, launch the server with `node` and the `.mjs` path, as above.
