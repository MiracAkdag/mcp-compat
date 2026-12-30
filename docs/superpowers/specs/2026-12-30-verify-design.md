# Design: `lock` / `verify` over an MCP client config

## Why

The engine answers "can yesterday's call still reach today's tool?". Today a user has to capture and check one
server at a time and already know each launch command. People who *consume* MCP servers already have that list:
the client config. They are also the ones who get broken by someone else's upgrade.

Lockfile drift tools for MCP already exist and report that a definition changed. This tool reports whether the
change breaks a caller, and shows the call that fails.

## Scope

Order matters: each step depends on the one before it.

1. **Every breaking schema finding is certified or is not breaking.** Close the 13 uncertified findings from the
   1000-pair sample oracle. False alarms stop being `breaking`; real breaks get a witness.
2. **`lock` and `verify`.**
3. **README first screen** built around those two commands.
4. **Release preparation** (version, changelog). Tagging, merging to `main` and npm publishing stay manual.

Out of scope: new schema keywords, a hosted service, resources/prompts, GitHub Action changes.

## Approaches considered

| Approach | Trade-off |
| --- | --- |
| Keep hardening the schema engine | Better correctness, no new reason to use the tool |
| `lock` / `verify` over client config (chosen) | Reuses the engine and capture; the idea has competitors, the verdict is the difference |
| Public drift feed of popular servers | Shareable, but needs months of history before it says anything |

## `lock` / `verify` behaviour

- `lock [--config <file>] [--out mcp.lock.json]` captures every server and writes one file.
- `verify [--config <file>] [--lock mcp.lock.json]` captures again and compares per server.
- Without `--config`, only project files are read: `.mcp.json`, `.cursor/mcp.json`, `.vscode/mcp.json`. The first
  one found wins. User-level files (Claude Desktop) need `--config`.
- Accepted shapes: `mcpServers` (Claude, Cursor) and `servers` (VS Code). `command`/`args`/`env`/`cwd` or
  `url`/`headers`.
- `${VAR}`, `${VAR:-default}` and `${env:VAR}` expand from the environment. An unset variable, or `${input:...}`,
  is a capture error for that server.
- The lock file stores the launch profile **as written in the config**, with placeholders, and only the *names*
  of env vars and headers. Expanded values are never written.
- One server failing does not stop the others.
- A server in the lock but not in the config, or one with no entry in the lock, is reported.
- `lock` refuses to write when CI is detected, like `update`, and writes nothing if any server fails.
- Exit codes: `0` no findings at the fail level, `1` findings at the fail level, `2` bad input or any server
  not captured.

`verify` starts the commands in the config file. It is exactly as trusted as that file. In CI, a pull request that
edits the config runs its own command.
