# Catalog playground

Local page that pastes two catalogs and runs the same `compareTools` engine as the CLI.

Live `npx`, stdio, and HTTP capture stay in the CLI. This page only compares catalogs you paste.

## Run

From the repository root:

```bash
npm install
npm run build
npm run playground
```

`npm run playground` runs `node scripts/playground-server.mjs`.

Open [http://127.0.0.1:4173](http://127.0.0.1:4173).

The server binds to `127.0.0.1` only. Override the port with `PLAYGROUND_PORT` if needed.

`npm run build` is required so the playground can import `dist/index.js`. Do not open `playground/index.html` as a `file://` page; start the local server.

## Use

1. Paste a baseline catalog and a candidate catalog.
2. Press Compare.
3. Read breaking, review, and compatible findings with rule id, path, and fix.

Accepted catalog shapes match the CLI:

- `{ "tools": [ ... ] }`
- a JSON-RPC `tools/list` response
- a bare array of tools

The page can load the bundled `examples/baseline.json` fixture against `examples/breaking.json` or `examples/compatible.json`.
