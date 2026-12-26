# Development plan

## Why this shape

A first sketch of "MCP contract testing" lands in a crowded December 2026 field:

- snapshot diffs of `tools/list`
- schema linters and client-quirk corpora
- config doctors that only check handshake and `tools/list`
- YAML runners that call tools
- security scanners that grade descriptions

Shipping another shallow differ would not be searchable or impressive. The durable product is a **compatibility engine** with a published directional model, then a live client that feeds that engine the catalog a host actually uses.

Interview sentence: MCP broke my agent without a type error. I wrote the checker that asks whether yesterday's caller can still call today's server.

## Product

`mcp-compat` answers one question with evidence:

> Given the catalog a client used yesterday, can that client still call the catalog the server exposes today?

Later commands keep the same engine:

| Command | Input | Status |
| --- | --- | --- |
| `compare` | two saved catalogs | v0.1, this commit |
| `snapshot` | live stdio or HTTP server | next |
| `check` | baseline file + live server | next |
| `host` | Cursor / Claude / `.mcp.json` | after live capture |

## Compatibility model

See [docs/adr/0001-directional-compatibility.md](docs/adr/0001-directional-compatibility.md).

- **Input:** backward compatible for callers. New ⊆ old is the wrong direction. The new schema must accept every instance the old schema accepted.
- **Output:** old readers keep working only if every guarantee they relied on is still present.
- **Descriptions:** review, because the model is part of the caller.
- **Unknown:** review, never a silent compatible.

## Architecture

```
load catalog  →  normalize tools/list pages  →  compareTools
                                              ├─ tool set
                                              ├─ inputSchema  (caller direction)
                                              ├─ outputSchema (reader direction)
                                              └─ description / annotations
report text | json | later sarif
```

Live mode, when it lands, must:

1. Speak MCP as a client, including `initialize`.
2. Follow `nextCursor` until it is absent. An empty string cursor is a real cursor.
3. Refuse to call tools unless they are allowlisted or marked read-only.
4. On Windows, spawn `npx.cmd` correctly.

## Milestones

### M0 — this repo

- Snapshot compare
- Fixture examples
- Tests for the directional rules
- CI on Windows and Linux

### M1 — live catalog

- `mcp-compat snapshot --stdio -- node server.js`
- Drain pagination
- Write a canonical baseline with sorted keys
- Timeouts, stderr capture, no secret printing

### M2 — CI action

- GitHub Action that snapshots, compares to the committed baseline, uploads SARIF
- `--fail-on review` for description drift

### M3 — schema depth

- Local `$ref` / `$defs` resolution
- Conservative `anyOf` containment or explicit review with a reason
- `format` changes

### M4 — host surface

- Read a real client config
- Apply documented name rewriting (`mcp__server__tool`, 128-char drop)
- Compare the assembled catalog the model would see

### M5 — behavior, opt-in

- Generate a minimal valid argument object from `inputSchema`
- Call allowlisted tools
- Validate `structuredContent` against `outputSchema`
- Check that invalid arguments return an error and leave the process alive

## Non-goals

- Prompt-injection grading
- Replacing MCP Inspector
- Calling destructive tools by default
- Claiming full JSON Schema 2020-12 equivalence in v0.1

## Quality bar

- Every breaking rule has a fixture and a test
- README shows a failing example in the first screen
- Limitations stay in the docs
- No telemetry
- Issues get a reproduction catalog, not a vague "schema broke"

## Success

A stranger can save yesterday's `tools/list`, change a required field, and get a failing CI check with the path and the fix. That is the whole product. Stars come after that loop works.
