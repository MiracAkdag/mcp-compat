# CI for MCP tools/list compatibility

Pin yesterday's catalog in git. On every pull request, check today's server against that file. Fail the job when a yesterday caller can no longer call today's tools.

The GitHub repository is `MiracAkdag/mcp-compat`. The CLI name is `mcp-catalog-compat`. Public commands use `npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat`.

## Commit a baseline

Capture the catalog on a developer machine, then commit the file:

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat snapshot --out mcp-tools.json -- node server.js
git add mcp-tools.json
git commit -m "Record MCP tools/list baseline"
```

`snapshot` writes a canonical lockfile: sorted keys, tools sorted by name, protocol era, and pagination completeness. Commit that file. Do not generate it in CI.

From a local clone, the same capture is:

```bash
node dist/cli.js snapshot --out mcp-tools.json -- node server.js
```

## Run check, never rewrite

CI runs `check` against the committed baseline and the pull request's server:

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat check mcp-tools.json -- node server.js
npx --yes --package=github:MiracAkdag/mcp-compat#v0.4.0 mcp-catalog-compat check mcp-tools.json --http https://example.com/mcp
```

`check` lists `tools/list` and compares. It does not call tools. It does not write `mcp-tools.json`.

Never run `snapshot` or `update` in CI. Those commands rewrite the baseline. A workflow that recaptures on every pull request cannot fail: today's catalog becomes the new yesterday. `snapshot --out` and `update` refuse to write when `CI=true`.

After a reviewed compatible or breaking change, update the baseline on a developer machine and commit it in the same pull request as the server change, or in a follow-up once the new catalog is the intended contract.

## pull_request, not pull_request_target

Trigger compatibility workflows with `pull_request`.

Do not use `pull_request_target`. That event runs in the base repository context, with a write-capable token and repository secrets, against code from the pull request. A fork can change `server.js` or the workflow and inherit that privilege.

```yaml
on: pull_request

permissions:
  contents: read

jobs:
  mcp-compat:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: MiracAkdag/mcp-compat@v0.4.0
        with:
          baseline: mcp-tools.json
          command: node server.js
          fail-on: breaking
```

Use `url` instead of `command` when the server is Streamable HTTP. Default `fail-on` is `breaking`. Set `fail-on: review` only when description drift or unproven composition should fail the check.

Keep `permissions.contents: read` unless a same-repository comment needs `pull-requests: write`.

## Fork pull requests

Fork pull requests do not receive repository secrets. They also should not receive a write token.

- The job still checks out the pull request, starts or points at that revision's server, and runs `check`.
- Findings can go to the job summary and the check run.
- Do not post a pull request comment from a fork. The Action skips write comments when the head repository is a fork or differs from the base.
- Do not pass `Authorization` headers or other secrets into a fork job. A public `tools/list` path is enough for this check.

Untrusted tool names and descriptions are data. Reports must not turn that text into workflow commands.

## Default fail level

| Finding | Default CI (`fail-on: breaking`) | `--fail-on review` |
| --- | --- | --- |
| Optional input added | pass | pass |
| Required input added | fail | fail |
| Description rewritten | pass (`review`) | fail |
| Required field added inside a paired `oneOf` branch | fail | fail |
| Unproven `$ref` | pass (`review`) | fail |

Exit codes: `0` pass, `1` findings at the fail level, `2` could not run.

## What CI does not do

- It does not rewrite the committed baseline.
- It does not call tools.
- It does not replace MCP Inspector.
- It does not scan descriptions for prompt injection.

Capture and protocol details are in [live-capture.md](live-capture.md). Verdicts are in [compatibility.md](compatibility.md).
