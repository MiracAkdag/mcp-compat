# Live catalog capture

`snapshot` and `check` start or contact a server, list every tool, and feed that catalog to the same compatibility engine as `compare`. They never call a tool.

The CLI name is `mcp-catalog-compat`.

```bash
node dist/cli.js snapshot --out mcp-tools.json -- npx -y some-mcp-server
node dist/cli.js snapshot --http https://example.com/mcp --out mcp-tools.json
node dist/cli.js check mcp-tools.json -- node server.js
node dist/cli.js check mcp-tools.json --against origin/main:mcp-tools.json -- node server.js
```

Capture the baseline locally and commit it. CI runs `check` against that file. See [ci.md](ci.md).

Everything after the first `--` is the server command. Those tokens are never parsed as checker flags.

## Protocol eras

MCP `2026-07-28` dropped the `initialize` handshake. Version, client identity, and capabilities travel on every request in `_meta`. Most servers in the wild still expect `initialize`.

The client is dual-era:

1. **stdio.** Probe with `server/discover`. The discover probe uses half of `--timeout`. A discover timeout falls back to the `initialize` handshake with the remaining timeout. A `DiscoverResult` or a modern protocol error (`-32020`, `-32021`, `-32022`) means the server is modern. Any other error means fall back to `initialize`, then `notifications/initialized`.
2. **Streamable HTTP.** Send a modern request first. HTTP `400` with a recognized modern JSON-RPC error stays modern. An empty or unrecognized `400` / `404` / `405`, or a legacy JSON-RPC failure, falls back to `initialize`. HTTP `401` and other auth failures do not fall back.

Legacy stdio servers may still send `ping`. The client answers those requests and rejects any other server-initiated method.

If a modern `tools/list` result sets `resultType` to `"input_required"`, capture fails. That listing cannot be recorded unattended.

## Pagination

`tools/list` is drained until `nextCursor` is absent. The cursor is opaque. An empty string is a real cursor and is sent back on the next request. A repeated cursor fails the capture. More than 256 pages fails the capture.

After the first drain, capture lists tools a second time on the same session. If the two listings disagree on names, schemas, descriptions, or `_meta`, capture fails.

## Canonical files

Snapshots are written as a lockfile (`mcp-catalog-compat.lock.v1`). The file records `protocolVersion`, `era`, `pagination`, a catalog `hash`, and optional `serverInfo`, `capabilities`, `instructions`, `cache`, `launch`, and `auth`. `launch` records the stdio command or redacted HTTP URL. Stdio `args` are stored through `redactArgv`. `auth` records `--env` or `--header` names only.

`compare` and `check` read the `tools` array for the directional verdict. Capture-context differences emit review findings: `LAUNCH_PROFILE_CHANGED`, `AUTH_CONTEXT_CHANGED`, `PROTOCOL_ERA_CHANGED`, `CAPABILITIES_CHANGED`, `INSTRUCTIONS_CHANGED`, `CACHE_CONTRACT_CHANGED`. Hash equality is an integrity check, not a substitute for the directional verdict. See [snapshot-format.md](snapshot-format.md).

## Windows

`npx`, `npm`, `pnpm`, and `yarn` are launched as `node` plus the JS entry their `.cmd` shim would run. Node 20.12 and later refuse to spawn `.cmd` files unless `shell` is true, so the client keeps `shell: false`. `bunx` is launched as `bunx.exe` when that binary is on `PATH`.

## Process teardown

On Unix the stdio child is started `detached` so it leads a process group. Close sends `SIGTERM` to the group (`kill(-pid)`), then `SIGKILL`. On Windows, force-kill uses `taskkill /PID <pid> /T /F`. stdin is closed first, with a short grace period.

## Environment, limits, and HTTP

A stdio child does not inherit the full parent environment. It receives an allowlist (`PATH`, `PATHEXT`, `SYSTEMROOT`, `WINDIR`, `COMSPEC`, `HOME`, `USERPROFILE`, `APPDATA`, `LOCALAPPDATA`, `TEMP`, `TMP`, `LANG`, `LC_ALL`) plus names passed with `--env`. `NODE_PATH` is not copied from the parent, so a parent module path cannot hijack the child.

Stdout lines and unterminated stdout buffers are capped. HTTP bodies are capped.

HTTP capture allows `http:` and `https:` only. Redirects are not followed.

Before each request the checker:

1. Refuses blocked hostname strings and IP literals: `metadata.google.internal`, `metadata`, `instance-data`, IPv4 `0.0.0.0/8`, `169.254.0.0/16`, Alibaba metadata `100.100.100.200`, IPv4-mapped IPv6 forms of those addresses (`::ffff:169.254.x.x` and dotted mapped forms), IPv6 link-local `fe80::/10`, and AWS IPv6 IMDS `fd00:ec2::254`.
2. Resolves other hostnames with DNS and refuses the URL when **any** returned address is in that blocked set.

`127.0.0.1`, `localhost`, and `::1` skip the DNS lookup so local capture still works. IP literals are checked without DNS.

The lookup is a check, then `fetch` still uses the original URL. The client does not pin the TCP connection to the address that was just inspected. A resolver that returns a public address at check time and a metadata address at connect time is outside that check. Redirect refusal still stops a 3xx hop to a blocked host.

Do not pass an attacker-controlled `--http` URL on a machine that can reach cloud metadata or other link-local services. Full threat model: [../SECURITY.md](../SECURITY.md).

## Timeouts and secrets

Each request has a timeout (`--timeout`, default 15000 ms). Server stderr is printed only with `--verbose`. HTTP header values, including `Authorization`, are never written to the report.

`redactArgv` rewrites common secret flags (`--token`, `--password`, `--api-key`, `--secret`, `--auth`, `--bearer`) and URL userinfo / token query keys before the launch profile is stored. Redaction is not a reason to put a live secret on the command line. Prefer `--env NAME` and `--header`.

## What capture does not do

- It does not call `tools/call`.
- It does not rewrite a committed baseline during CI.
- It is not a sandbox. A stdio server runs as a child process on the machine that started it.
- Behavioral checks that invoke tools are opt-in, allowlisted, and separate from `snapshot` and `check`.
