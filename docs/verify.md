# `lock` and `verify`

`lock` records what every MCP server in a client config offers. `verify` captures them again and reports, per
server, whether calls that worked against the lock still work.

## Which config is read

The first of `.mcp.json`, `.cursor/mcp.json`, `.vscode/mcp.json` in the working directory. User-level files such as
Claude Desktop's are read only when named:

```bash
mcp-catalog-compat lock --config ~/Library/Application\ Support/Claude/claude_desktop_config.json
```

Servers may be listed under `mcpServers` or `servers`, with `command`/`args`/`env`/`cwd` or `url`/`headers`.
Comments and trailing commas are accepted. Entries with `"disabled": true` are skipped.

`${VAR}`, `${VAR:-default}`, `${env:VAR}`, `${workspaceFolder}` and `${userHome}` are expanded. `${input:...}`
needs the editor, so that server cannot be captured; use an environment variable instead.

## What the lock stores

Each server's tool catalog, and the launch settings **as written in the config**. Expanded environment values are
not written, and env vars and headers are recorded by name only. A literal secret in `args` is redacted when the
flag name says so (`--api-key`, `--access-token`, `--header ...`); a secret passed any other way is stored as
written, so keep secrets in environment variables and read the lock before committing it.

If a server repeats one of those secrets inside its catalog, that server is not recorded. A server entry with
`envFile` is not captured.

## Environment of the started servers

A server gets a short allowlist (`PATH`, `HOME` and similar), the `env` block from the config, and the proxy and CA
variables (`HTTPS_PROXY`, `NO_PROXY`, `NODE_EXTRA_CA_CERTS`, ...) so that `npx` and `uvx` can download. A server that
needs anything else must list it in `env`.

## Results

| Exit | Meaning |
| --- | --- |
| `0` | No finding at the fail level |
| `1` | A call that worked against the lock breaks (`--fail-on review` also fails on review findings) |
| `2` | Bad input, or a server could not be captured. The other servers are still checked |

A server added to or removed from the config is a `review` finding (`SERVER_NOT_LOCKED`, `SERVER_REMOVED`).
`lock` writes nothing if any server fails, and refuses to write in CI.

`--timeout` is per request and defaults to 60 seconds, because a first run may download packages.

## Trust

Both commands start whatever the config says to start. In CI, a pull request that edits the config chooses what
runs, so give that job no secrets it does not need.
