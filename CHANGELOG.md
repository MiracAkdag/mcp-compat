# Changelog

## Unreleased

### Added

- [Release scan](docs/release-scan.md) of popular MCP servers, with `scripts/release-scan.mjs` to reproduce it.

### Fixed

- A tighter output schema (a closed tuple, a forbidden optional property) is no longer reported as breaking.

## 0.8.0

### Added

- `lock` and `verify`: record what every server in `.mcp.json`, Cursor or VS Code config offers, and report per
  server whether calls that worked against the lock still work. See [docs/verify.md](docs/verify.md).

### Changed

- A schema finding is `breaking` only when Ajv confirms a payload against both original schemas. Keyword changes
  with no such payload are `review`. Before this, implied constraints (`minimum` next to `multipleOf`, for example)
  were reported as breaking.

### Fixed

- Real breaks that were reported without a payload now have one.
- Output widening three or more levels deep in a schema is reported as `breaking`, not only at the root.
- The fuzz suite now fails when any breaking finding lacks a certified payload (206/206 certified).

## 0.7.0

- NFA regex inclusion prover for changed `pattern` and `propertyNames.pattern` values. A Thompson NFA and minterm product-automaton search decides containment. On input, a narrowing is `PATTERN_NARROWED` (`breaking`) with a shortest Ajv-certified witness and a widening is `PATTERN_WIDENED` (`compatible`). Output schemas use the reverse direction. Equivalent rewrites produce no finding. Unsupported constructs, oversized repetitions, and state-budget overflows stay `PATTERN_CHANGED` (`review`). Library export: `checkPatternContainment`.
- IP-pinned HTTP/HTTPS transport. Capture resolves a hostname once, validates every returned address, and connects only to the validated address, which closes DNS rebinding. The `Host` header, TLS SNI, certificate verification, redirect refusal, and body-size caps are preserved.
- `extract-traces <log>` extracts `tools/call` requests from JSONL, JSON, or mixed logs into replay JSONL. It runs offline. Flags: `--out` (refuses to overwrite a symlink), `--strip-key`, and `--no-dedupe`. Library exports: `extractTracesFromText`, `extractTracesFromFile`, and `formatTracesJsonl`.
- Bundled `examples/traces.jsonl`. `replay` resolves a missing `examples/<name>.jsonl` to the bundled example from any directory.
- The `github-npx` CI job runs `replay` against Chrome DevTools MCP `1.7.0` (pass) and `1.8.0` (fail).
- Live catch: drift observatory run [52289468353](https://github.com/MiracAkdag/mcp-compat/actions/runs/52289468353) found `PATTERN_NARROWED` on three AWS Marketplace MCP tools on 2026-12-28. Case study: `docs/aws-marketplace-regex-break.md`.
- Public pins move to `v0.7.0`.

## 0.6.0

- Test setup in `test/setup.ts` clears `GITHUB_ACTIONS` and the other CI detection variables (`CI`, `TF_BUILD`, `JENKINS_URL`, `BUILDKITE`, `GITLAB_CI`, `CIRCLECI`). `snapshot --out` and `update` refuse to write when those variables are set, so leaving `GITHUB_ACTIONS=true` in the runner environment made the local-write tests fail on the tagged v0.5.0 CI run `52202190737`.
- `replay <catalog> <traces>` checks recorded `tools/call` arguments against a saved catalog. It never starts a server and never executes a tool. Trace files follow `schemas/traces.v1.schema.json` (JSON array, `{ "traces": [...] }`, or JSONL). Outcomes are `ok`, `broken` (`TOOL_REMOVED`, `TASK_SUPPORT_REQUIRED`, `INVALID_ARGUMENTS`), or `unvalidated` (`SCHEMA_UNCOMPILABLE`). `--json` prints `mcp-catalog-compat.replay.v1`. Exit `1` when any call is broken or unvalidated.
- Weekly corpus drift observatory: `scripts/drift-check.mjs` and `.github/workflows/corpus-drift.yml` re-check pinned public HTTP catalogs. The workflow never rewrites `corpus/`.
- Two real 5-version consecutive-release chains under `corpus/chains/`: `mcp-server-git` (`2026.11.27` through `2026.12.25`) and `@playwright/mcp` (`0.0.84` through `0.0.88`).
- Dual-strategy seeded Ajv differential fuzzer: 1,000 pairs (600 input + 400 output, 30 mixed-dialect), grammar samples plus adversarial boundary samples, with coverage reporting. Under that sample oracle this tree recorded 0 observed silent false negatives and 0 false witnesses. That check does not prove universal JSON Schema containment.
- Output `additionalProperties: true` → schema is no longer a false break. Open extras becoming a schema stay `ADDITIONAL_PROPERTIES_NARROWED`; a tighter output guarantee is `compatible`.
- First-screen `README.md` with live badges and `assets/demo.svg`.

## 0.5.0

- Breaking schema findings can carry a witness payload. An independent Ajv oracle (`ajv`, `ajv-formats`) certifies it. Certified payloads print as `witness (certified)`. Uncertified payloads print as `witness` with `proof: heuristic` or `unproven`.
- Formal containment soundness:
  - Open `additionalProperties` → schema is `ADDITIONAL_PROPERTIES_NARROWED`. Open `unevaluatedProperties` → schema is `UNEVALUATED_PROPERTIES_NARROWED`.
  - `minimum` and `exclusiveMinimum` are one effective lower bound. `{exclusiveMinimum:0}` → `{exclusiveMinimum:0, minimum:10}` is breaking on input.
  - `oneOf` uses exact-one semantics. Overlap after a widened branch is `ONE_OF_OVERLAP`, not `anyOf`.
  - `$dynamicRef` resolves a static `$defs` / `$dynamicAnchor` fallback when possible. `$ref` siblings are merged with the inlined target.
  - Output is covariant: tightening type, enum, or bounds is a stronger guarantee (`compatible`). Widening stays `review`. A lost required field or an opened closed object stays breaking.
  - `enum` with one value is equivalent to `const`.
- `execution.taskSupport` moving to `required` is `TASK_SUPPORT_REQUIRED`. Other `taskSupport` moves are `TASK_SUPPORT_CHANGED` (`review`). Tool `_meta` changes are `TOOL_META_CHANGED` (`review`).
- Closed completeness ledger (`COMPLETENESS_LEDGER`). CLI: `ledger` and `explain <RULE_ID>`.
- CLI flags after the first `--` are server argv and are never parsed as checker flags. Unknown flags fail closed.
- `--against <ref[:path]>` loads a baseline from git without touching the working tree. Action input `base-ref` forwards it.
- `--policy mcp-compat.policy.json` applies waivers with owner, expiry, and optional ADR. Expired waivers emit `WAIVER_EXPIRED` and fail closed.
- Lockfile hash verification: mismatch is `LOCKFILE_HASH_MISMATCH` (`review`). `--strict-hash` exits 2.
- Capture context findings: `PROTOCOL_ERA_CHANGED`, `CAPABILITIES_CHANGED`, `INSTRUCTIONS_CHANGED`, `CACHE_CONTRACT_CHANGED`.
- HTTP SSRF checks refuse IPv4-mapped blocked addresses, IPv6 link-local `fe80::/10`, AWS IPv6 IMDS `fd00:ec2::254`, hostname aliases `metadata.google.internal` / `metadata` / `instance-data`, and DNS answers in that set. The client does not pin the later TCP connection to the inspected address.
- Launch-profile argv is stored through `redactArgv`. Child environments do not inherit `NODE_PATH`. Stdio teardown uses a process group on Unix and `taskkill /T` on Windows.
- GitHub Action runs the committed self-contained `dist/cli.js` with no `npm ci` and no npm registry contact when that file is present. Inputs include `base-ref`, `policy`, `sarif-file`, `env-allow`, `header-env`, `strict-hash`, and optional sticky PR comments (`comment: true`).
- `behavior` requires both `content[]` and `structuredContent` when `outputSchema` is declared. Codes: `BEHAVIOR_STRUCTURED_CONTENT_MISSING`, `BEHAVIOR_CONTENT_MISSING`, `BEHAVIOR_CONTENT_MISMATCH`.
- Published JSON Schemas: `schemas/lockfile.v1.schema.json`, `schemas/policy.v1.schema.json`, `schemas/report.v1.schema.json`.
- Added `SECURITY.md`, `CONTRIBUTING.md`, and `CODE_OF_CONDUCT.md`.

### Correction: GitHub Action install

Earlier changelog entries for 0.3.1 and 0.3.2 said the tagged Action built `dist/cli.js` from the checkout, and 0.3.2 added a GitHub-package fallback. Those Action versions ran `npm ci && npm run build` (or equivalent install) on the runner. v0.5.0 runs the committed self-contained bundle and does not contact the npm registry when `dist/cli.js` is present in the Action checkout.

## 0.4.0

- `oneOf` branches are compared pairwise when the branch counts match. A required field added inside a `oneOf` branch is breaking for callers. A required output field dropped inside a `oneOf` branch fails default CI.
- `not` compares inner schemas in reverse, so a constraint that starts rejecting more values is breaking.
- `propertyNames`, `prefixItems`, `dependentRequired`, and `unevaluatedProperties` use the directional schema rules.
- `x-mcp-header` is a known MCP annotation. An unchanged mapping is silent. A changed mapping is `MCP_HEADER_CHANGED` review.
- Official GitHub MCP `2.4.2` schemas in the pinned corpus are classified. Public pins move to `v0.4.0`.

## 0.3.5

- `demo live` snapshots the bundled demo server, checks the same catalog, fails when a required field is added, passes an optional add, and fails the description rewrite at `--fail-on review`.
- `compare corpus/pairs/...` resolves the historical catalogs bundled with the package from any working directory.
- Public pins move to `v0.3.5`. Public commands use the GitHub `--package=` form.

## 0.3.4

- `check` treats snapshot lockfiles and a fresh live capture as the same catalog when only JSON key order differs. Tool `icons` and `annotations` no longer appear as review findings on an unchanged server.
- Public pins move to `v0.3.4`.

## 0.3.3

- The CLI starts when invoked through the npm bin shim `mcp-catalog-compat`, including Linux and macOS `npx` installs.
- Public pins move to `v0.3.3`.

## 0.3.2

- Public commands use the GitHub install form `npx --yes --package=github:MiracAkdag/mcp-compat#v0.3.2 mcp-catalog-compat`.
- `compare examples/...` resolves the fixtures bundled with the package from any working directory.
- The GitHub Action falls back to that same GitHub package when the tagged checkout cannot build `dist/cli.js`.
- This repository runs the Action against the bundled demo servers: unchanged catalog passes, breaking catalog fails.
- Live capture tests allow more time on a loaded Windows machine.

## 0.3.1

- `demo` runs the bundled optional-add / breaking / description-only fixtures from any working directory.
- The GitHub Action builds `dist/cli.js` from the tagged checkout, so `uses: MiracAkdag/mcp-compat@v0.3.1` does not need the npm registry.
- Git installs run `prepare` and compile the CLI. The compiled `dist/` tree is also committed so a GitHub install still has a binary if install scripts are skipped. Published tarballs already contain `dist/` and skip that build.

## 0.3.0

- Installable package and CLI name: `mcp-catalog-compat`. Public `npx` commands use that name. The GitHub repository stays `MiracAkdag/mcp-compat`.
- `compare`, `snapshot`, and `check` remain the public commands for saved catalogs and live `tools/list` capture.
- Snapshot writes a lockfile (`mcp-catalog-compat.lock.v1`) with protocol era, pagination completeness, optional cache metadata, launch profile, auth-context names, and a catalog hash. The verdict still comes from the directional engine.
- Capture lists `tools/list` twice and fails when the two listings disagree.
- Same-document local `$ref` inlining for `#/$defs/Name` and `#/definitions/Name`, then the existing schema rules. Remote, recursive, or unresolvable refs stay `review`.
- Output widening (type, enum, and bounds) is `review`. Description, title, icon, and annotation changes stay `review`.
- GitHub Action usage: committed baseline, `command` or `url`, `fail-on`. CI runs `check` and does not rewrite the baseline. Workflows use `pull_request`, never `pull_request_target`.
- `update` rewrites a baseline after printing the directional report. `snapshot --out` and `update` refuse to write when `CI` is set.
- `host` assembles a named-client catalog (`claude-code`, `cursor`, `vscode`, `raw`) and then runs the same compare.
- `behavior` is opt-in. Default is dry-run. `--call` invokes only `--allow` tools. `readOnlyHint` is not permission. `snapshot` and `check` still do not call tools.
- Capture hardens child environment, stdio/HTTP size limits, HTTP redirects, and metadata addresses.
- Windows `npx` launches as `node` plus `npx-cli.js`, because Node refuses to spawn `.cmd` files without a shell.
- `--markdown` and `--sarif` report formats.
- Pinned `tools/list` corpus, historical breaking pairs, and a public corpus report. Capture still lists tools only.
- Recorded demo output for the optional-add / required-add / description-rewrite split.

## 0.2.0

- Capture a live catalog over stdio or Streamable HTTP.
- Speak MCP `2026-07-28` and fall back to the `initialize` handshake.
- Drain `tools/list` pagination, including an empty-string cursor.
- Add `check` to compare a saved baseline with a live server.
- Launch Windows `npx.cmd` shims, apply request timeouts, and keep header secrets out of errors.

## 0.1.0

- Compare two MCP tool catalogs and classify changes as breaking, review, or compatible.
- Directional rules for input schemas and output schemas.
- Text and JSON reports, CI exit codes.
