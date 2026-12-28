# Roadmap

`mcp-catalog-compat` answers one question: given the catalog a client used yesterday, can that client still call the catalog the server exposes today?

This file is the public engineering roadmap. Shipped behavior is documented in the README and in [docs/](docs/).

## Status: v0.5.0

The v0.5.0 tree ships:

- Directional `compare` / `snapshot` / `check` / `update` with Ajv-certified witnesses
- Dual-era live capture (stdio and Streamable HTTP), pagination drain, lockfile `mcp-catalog-compat.lock.v1`
- `--against <ref[:path]>` so CI can read the baseline from git
- `--policy mcp-compat.policy.json` waivers that fail closed when expired
- `ledger` and `explain <RULE_ID>` over `COMPLETENESS_LEDGER`
- GitHub Action that runs the committed self-contained `dist/cli.js`
- `host` name-budget assembly and opt-in `behavior` with an explicit allowlist
- Pinned `tools/list` corpus and historical breaking pairs

`package.json` is `0.5.0`. The npm package is unpublished. Public installs use a git clone or the GitHub repository `MiracAkdag/mcp-compat`. Tag `v0.5.0` when the release commit is ready.

## Compatibility model

See [docs/adr/0001-directional-compatibility.md](docs/adr/0001-directional-compatibility.md) and [docs/compatibility.md](docs/compatibility.md).

- **Input:** backward compatible for callers. The new schema must accept every instance the old schema accepted.
- **Output:** covariant. A tighter result is a stronger guarantee. A lost required field or a type the old reader cannot consume is breaking. Widening is `review`.
- **Descriptions and host labels:** `review`. The model is part of the caller.
- **Unknown or unproven:** `review`, never a silent `compatible`.
- **New tool:** `compatible`.
- **Removed or renamed tool:** `breaking`.

Every finding keeps a stable rule id, a JSON path, and often a fix. Breaking schema findings can carry a witness. Certification uses Ajv, not the checker's own walker.

## Architecture

```
load catalog or capture tools/list
        →  canonical lockfile
        →  compareTools
              ├─ tool set
              ├─ inputSchema  (caller direction)
              ├─ outputSchema (reader / covariant)
              ├─ taskSupport / _meta / descriptions
              └─ witness + Ajv certify
        →  policy waivers
        →  text | json | markdown | SARIF
```

Live capture lists `tools/list` twice and fails when the two listings disagree. Capture does not call tools.

A lockfile is a contract artifact. `verifyLockfileHash` checks integrity. The verdict still comes from the directional engine. CI runs `check` and never rewrites the baseline.

## Next milestones

### Local `tools/call` trace replay

Schema compatibility does not prove a recorded session still works. A later command can replay a local, redacted `tools/call` trace against today's server, still opt-in and allowlisted. Default `snapshot` / `check` stay list-only.

### Corpus expansion

The pin set is small on purpose. Next captures, still `tools/list` only and still without scraping public registries:

- Streamable HTTP servers that can be listed without secrets
- Python, Rust, and Java MCP servers with pinned releases
- Additional historical pairs when a public upgrade actually breaks callers

### npm publish with provenance

Publish `mcp-catalog-compat` to npm when the release process can attach provenance. Until then, consumers pin a GitHub tag or commit SHA. The Action already prefers the committed `dist/` bundle.

## Non-goals

- Prompt-injection, rug-pull, or description-poison scoring
- Replacing MCP Inspector
- Protocol conformance matrices
- Calling tools by default, or treating `readOnlyHint` as permission
- YAML scenario runners
- Full JSON Schema 2020-12 equivalence, remote `$ref`, or regex-language containment
- Faithful emulation of every host's assembled catalog
- A registry clone or hosted policy SaaS
- Telemetry

## Quality bar

- Every breaking rule has a fixture and a test
- README shows a failing example, including a certified witness when the engine certifies one
- Limitations stay in the docs, including what is still `review`
- Untrusted server text is treated as data
- Live capture never prints secrets
- Default CI fails on `breaking` and ignores `review`
