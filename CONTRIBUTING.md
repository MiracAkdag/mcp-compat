# Contributing

Issues need a reproduction catalog, not a schema screenshot. The public CLI name is `mcp-catalog-compat`. The GitHub repository is `MiracAkdag/mcp-compat`.

## Local setup

Node.js 20 or later.

```bash
git clone https://github.com/MiracAkdag/mcp-compat.git
cd mcp-compat
npm ci
npm run build
npm run check
```

`npm run check` is `tsc -p tsconfig.json --noEmit` plus `vitest run`. The local binary is `dist/cli.js`.

```bash
node dist/cli.js compare examples/baseline.json examples/breaking.json
node dist/cli.js demo
```

## Build reproducibility

`dist/` is committed. Git installs and the Action run that tree. After `npm run build`, `dist/` must match the files already in git.

CI rebuilds on Ubuntu with Node 24 and fails when `git diff --exit-code dist/` is dirty. Commit the rebuilt `dist/` in the same pull request as the source change.

Do not hand-edit `dist/`. Change `src/`, rebuild, then commit both.

## Rules and the completeness ledger

The directional engine compares JSON Schema keywords and MCP catalog fields that tools actually ship. Anything it cannot prove is `review`, never a silent `compatible`. Rule ids and verdicts are listed in [docs/rules.md](docs/rules.md) and [docs/compatibility.md](docs/compatibility.md).

Every **new** JSON Schema keyword or MCP field needs both of the following before the pull request is complete:

1. A completeness-ledger entry in `src/compat/ledger.ts` (`COMPLETENESS_LEDGER`): `name`, `domain` (`json-schema` | `mcp-tool` | `mcp-catalog`), `status` (`proven` | `witnessed` | `review` | `annotation` | `excluded`), and a `note`.
2. An independent Ajv oracle test. Certification lives in `src/compat/certify.ts` and uses Ajv (`ajv` and `ajv-formats`). The checker must not grade its own homework. When a rule claims a concrete payload distinguishes the two schemas, the test certifies that witness with Ajv (`witnessCertified`).

A keyword with no ledger entry is unledgered. Until the entry and oracle test exist, a change to that keyword stays `review`, never a silent `compatible`.

Add or change a rule only with a fixture that shows the caller impact. If the checker cannot prove compatibility, emit `review`.

## Commits and pull requests

- Keep a pull request focused on one compatibility question.
- Run `npm ci`, `npm run build`, and `npm run check` before opening it.
- Rebuild and commit `dist/` when `src/` changes.
- Fill in [`.github/PULL_REQUEST_TEMPLATE.md`](.github/PULL_REQUEST_TEMPLATE.md).
- Breaking-change claims need a witness payload (see below).
- Docs that quote CLI output must match a real run of `node dist/cli.js ...` on the committed files. Do not paste a subset and call it the report.
- Do not commit secrets, `.env` files, or lockfile edits that embed credentials. `package-lock.json` belongs in the pull request when dependencies change; it must not contain tokens.

CI runs `check` against a committed baseline. Do not add a workflow step that rewrites that baseline. Capture and `update` on a developer machine.

Safety rules that stay in force:

- No telemetry.
- `compare` never starts a server and never calls tools.
- `snapshot` and `check` may start a stdio server or open HTTP. They list `tools/list` only. They must not call tools.
- Behavioral checks that invoke `tools/call` are opt-in, require an explicit allowlist, and stay out of the default commands. `readOnlyHint` is not permission to call a tool.
- Untrusted server text is data. Do not treat a tool description as instructions.

## Report a false negative with a witness payload

A false negative is a catalog pair the checker called `compatible` or `review` while yesterday's caller cannot make today's call (or today's result no longer satisfies yesterday's output guarantee).

Open a bug with the [bug template](.github/ISSUE_TEMPLATE/bug.yml) and include:

1. Baseline JSON (or the subset that still reproduces).
2. Candidate JSON, or the stdio command / HTTP URL.
3. Expected verdict and actual verdict, with rule ids and JSON paths.
4. A **witness payload**:
   - Input break: a JSON argument object the baseline `inputSchema` accepts and the candidate `inputSchema` rejects.
   - Output break: a JSON `structuredContent` object the baseline `outputSchema` required or allowed, which the candidate no longer guarantees, or a candidate result the old reader cannot consume.
5. The command you ran, Node version, OS, and protocol era.

Validate the witness with Ajv against both schemas before you file, and paste that result. Do not paste secrets, bearer tokens, or private catalog contents you cannot share.

Security reports go through [SECURITY.md](SECURITY.md), not a public false-negative issue.

## Code of conduct

Participation is governed by [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
