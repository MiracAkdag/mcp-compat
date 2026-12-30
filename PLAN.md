# Roadmap

`mcp-catalog-compat` answers one question: given the catalog a client used yesterday, can that client still call the catalog the server exposes today?

This file is the public engineering roadmap. Shipped behavior is documented in the README and in [docs/](docs/).

## Status: v0.8.0 (not tagged)

This tree reads `0.8.0`; the latest tag is `v0.7.0`. 0.8.0 adds `lock` / `verify` over MCP client configs and reports a schema change as breaking only with a certified payload. The first live drift observatory run, [52289468353](https://github.com/MiracAkdag/mcp-compat/actions/runs/52289468353), caught a real AWS Marketplace regex break. See [docs/aws-marketplace-regex-break.md](docs/aws-marketplace-regex-break.md).

v0.7.0 adds:

- **Shipped:** regular `pattern` containment. An NFA regex inclusion prover decides changed patterns as `PATTERN_NARROWED`, `PATTERN_WIDENED`, or an equivalent rewrite, with shortest Ajv-certified witnesses for breaks
- **Shipped:** IP-pinned HTTP fetch. HTTP/HTTPS capture connects only to the DNS address it validated, which closes DNS rebinding
- `extract-traces` CLI and library for turning JSON-RPC call logs into replay JSONL
- Bundled `examples/traces.jsonl`, resolved by `replay` from any directory, and a `replay` check in the `github-npx` CI job

v0.7.0 also carries forward:

- Offline `replay <catalog> <traces>` of recorded `tools/call` arguments against a catalog, with zero live tool execution
- Weekly corpus drift observatory (`.github/workflows/corpus-drift.yml`) that re-checks pinned public HTTP catalogs and never rewrites `corpus/`
- Consecutive-release chains under `corpus/chains/` so upgrade hops are measured across adjacent published versions, not only one-hop majors
- Dual-strategy seeded Ajv fuzzer: 1000 pairs (600 input + 400 output, 30 mixed-dialect), grammar sampler plus adversarial boundary samples
- Honest sample-oracle reporting (including `pattern` mutations): 146 Ajv-confirmed breaks / 1000 pairs (14.6%), 0 observed silent FNs under that oracle, 0 false witnesses, and 206/206 (100.0%) certified witnesses, with the caveat that this does not prove universal JSON Schema containment

- Directional `compare` / `snapshot` / `check` / `update` with Ajv-certified witnesses
- Dual-era live capture (stdio and Streamable HTTP), pagination drain, lockfile `mcp-catalog-compat.lock.v1`
- `--against <ref[:path]>` so CI can read the baseline from git
- `--policy mcp-compat.policy.json` waivers that fail closed when expired
- `ledger` and `explain <RULE_ID>` over `COMPLETENESS_LEDGER`
- GitHub Action that runs the committed self-contained `dist/cli.js`
- `host` name-budget assembly and opt-in `behavior` with an explicit allowlist
- Pinned `tools/list` corpus and historical breaking pairs

The npm package is unpublished. Public installs use `npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0`.

## Compatibility model

See [docs/adr/0001-directional-compatibility.md](docs/adr/0001-directional-compatibility.md) and [docs/compatibility.md](docs/compatibility.md).

- **Input:** backward compatible for callers. The new schema must accept every instance the old schema accepted.
- **Output:** covariant. A tighter result is a stronger guarantee. A lost required field or a type the old reader cannot consume is breaking. When candidate outputs break the baseline contract, the engine emits `OUTPUT_GUARANTEE_WEAKENED` (**breaking**, exit `1`) with a certified `output-violated` witness (since v0.5.0).
- **Descriptions and host labels:** `review`. The model is part of the caller.
- **Unknown or unproven:** `review`, never a silent `compatible`.
- **New tool:** `compatible`.
- **Removed or renamed tool:** `breaking`.

Every finding keeps a stable rule id, a JSON path, and often a fix. Breaking schema findings can carry a witness. Certification uses Ajv, not the checker's own walker.

Replay asks a second question: given real recorded `tools/call` arguments, which of those calls still match today's catalog. Replay never executes a tool. [`examples/traces.jsonl`](examples/traces.jsonl) is a two-call sample for the Chrome DevTools MCP `1.7.0` → `1.8.0` pair.

## Architecture

```
load catalog or capture tools/list
        →  canonical lockfile
        →  compareTools
              ├─ tool set
              ├─ inputSchema  (caller direction)
              ├─ outputSchema (reader / covariant)
              ├─ pattern containment (NFA product automaton)
              ├─ taskSupport / _meta / descriptions
              └─ witness + Ajv certify
        →  policy waivers
        →  text | json | markdown | SARIF

JSON-RPC call log
        →  extract-traces
        →  replay JSONL

recorded tools/call traces + catalog
        →  replayTraces (offline Ajv)
        →  ok | broken | unvalidated
```

Live capture lists `tools/list` twice and fails when the two listings disagree. Capture does not call tools.

A lockfile is a contract artifact. `verifyLockfileHash` checks integrity. The verdict still comes from the directional engine. CI runs `check` and never rewrites the baseline.

## Remaining roadmap

### npm publish with provenance

Publish `mcp-catalog-compat` to npm when the release process can attach provenance. Until then, consumers pin a GitHub tag or commit SHA. The Action already prefers the committed `dist/` bundle.

### External Action adoption

The Action is ready for server repositories. The remaining step is a real external MCP server pull request that runs `MiracAkdag/mcp-compat` against a committed baseline.

### Corpus expansion

The pin set is small on purpose. Next captures, still `tools/list` only and still without scraping public registries:

- Rust and Java MCP servers with pinned releases
- Auth-gated SaaS catalogs that can be listed with operator-held credentials, stored as redacted lockfiles

## Non-goals

- Prompt-injection, rug-pull, or description-poison scoring
- Replacing MCP Inspector
- Protocol conformance matrices
- Calling tools by default, or treating `readOnlyHint` as permission
- YAML scenario runners
- Full JSON Schema 2020-12 equivalence, remote `$ref`, or regex containment outside the supported regular fragment
- Faithful emulation of every host's assembled catalog
- A registry clone or hosted policy SaaS
- Telemetry

## Quality bar

- Every breaking rule has a fixture and a test
- README shows a failing example, including a certified witness when the engine certifies one
- Limitations stay in the docs, including what is still `review` and that the fuzzer is a sample oracle
- Untrusted server text is treated as data
- Live capture never prints secrets
- Default CI fails on `breaking` and ignores `review`
