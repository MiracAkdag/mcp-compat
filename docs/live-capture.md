# Live catalog capture

`snapshot` and `check` start or contact a server, list every tool, and feed that catalog to the same compatibility engine as `compare`. They never call a tool.

The public CLI name is `mcp-catalog-compat`.

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.3.5 mcp-catalog-compat snapshot --out mcp-tools.json -- npx -y some-mcp-server
npx --yes --package=github:MiracAkdag/mcp-compat#v0.3.5 mcp-catalog-compat snapshot --http https://example.com/mcp --out mcp-tools.json
npx --yes --package=github:MiracAkdag/mcp-compat#v0.3.5 mcp-catalog-compat check mcp-tools.json -- node server.js
```

Capture the baseline locally and commit it. CI runs `check` against that file. See [ci.md](ci.md).

## Protocol eras

MCP `2026-07-28` dropped the `initialize` handshake. Version, client identity, and capabilities travel on every request in `_meta`. Most servers in the wild still expect `initialize`.

The client is dual-era:

1. **stdio.** Probe with `server/discover`. A `DiscoverResult` or a modern protocol error (`-32020`, `-32021`, `-32022`) means the server is modern. Any other error means fall back to `initialize`, then `notifications/initialized`.
2. **Streamable HTTP.** Send a modern request first. HTTP `400` with a recognized modern JSON-RPC error stays modern. An empty or unrecognized `400` / `404` / `405`, or a legacy JSON-RPC failure, falls back to `initialize`. HTTP `401` and other auth failures do not fall back.

Legacy stdio servers may still send `ping`. The client answers those requests and rejects any other server-initiated method.

## Pagination

`tools/list` is drained until `nextCursor` is absent. The cursor is opaque. An empty string is a real cursor and is sent back on the next request. A repeated cursor fails the capture. More than 256 pages fails the capture.

After the first drain, capture lists tools a second time on the same session. If the two listings disagree on names, schemas, descriptions, or `_meta`, capture fails. A host that caches `tools/list` cannot treat an unstable catalog as yesterday's contract.

## Canonical files

Snapshots are written as a lockfile (`mcp-catalog-compat.lock.v1`) with sorted object keys and tools sorted by name, so a committed baseline diffs cleanly. The file records `protocolVersion`, `era`, `pagination`, a catalog `hash`, and `serverInfo` when the server provided them. `ttlMs` and `cacheScope` are stored when `tools/list` returned them. `launch` records the stdio command or redacted HTTP URL. `auth` records `--env` or `--header` names only.

`compare` and `check` read the `tools` array for the directional verdict. A baseline that records `launch` or `auth` also emits `LAUNCH_PROFILE_CHANGED` or `AUTH_CONTEXT_CHANGED` as `review` when the candidate context differs or is missing. Hash equality is not a substitute for the directional verdict.

Accepted inputs also include `{ "tools": [ ... ] }`, a JSON-RPC `tools/list` response, and a bare tool array.

## Windows

`npx`, `npm`, `pnpm`, and `yarn` are launched as `node` plus the JS entry their `.cmd` shim would run. Node 20.12 and later refuse to spawn `.cmd` files unless `shell` is true, so the client keeps `shell: false` and starts the JS file directly. `bunx` is launched as `bunx.exe` when that binary is on `PATH`.

## Environment, limits, and HTTP

A stdio child does not inherit the full parent environment. It receives an allowlist of process variables such as `PATH`, home, and temp directories, plus names passed with `--env`. Extra variables a server needs must be passed explicitly.

Stdout lines and unterminated stdout buffers are capped. HTTP bodies are capped. A hostile or broken server fails the capture instead of growing without bound.

HTTP capture allows `http:` and `https:` only. Redirects are not followed. Link-local and cloud metadata addresses are refused.

## Timeouts and secrets

Each request has a timeout (`--timeout`, default 15000 ms). A hung server fails the capture. Server stderr is kept out of the default error and printed only with `--verbose`. HTTP header values, including `Authorization`, are never written to the report.

## What capture does not do

- It does not call `tools/call`.
- It does not rewrite a committed baseline during CI.
- It is not a sandbox. A stdio server runs as a child process on the machine that started it.
- Behavioral checks that invoke tools are opt-in, allowlisted, and separate from `snapshot` and `check`.
