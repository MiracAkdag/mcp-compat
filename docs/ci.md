# CI for MCP tools/list compatibility

Pin yesterday's catalog in git. On every pull request, check today's server against that file. Fail the job when a yesterday caller can no longer call today's tools.

The CLI name is `mcp-catalog-compat`. The GitHub repository is `MiracAkdag/mcp-compat`. The npm package is unpublished. From a clone, the binary is `node dist/cli.js`.

## Commit a baseline

Capture the catalog on a developer machine, then commit the file:

```bash
node dist/cli.js snapshot --out mcp-tools.json -- node server.js
git add mcp-tools.json
git commit -m "Record MCP tools/list baseline"
```

`snapshot` writes a canonical lockfile. Commit that file. Do not generate it in CI.

## Run check, never rewrite

CI runs `check` against a baseline and the pull request's server:

```bash
node dist/cli.js check mcp-tools.json -- node server.js
node dist/cli.js check mcp-tools.json --http https://example.com/mcp
```

`check` lists `tools/list` and compares. It does not call tools. It does not write `mcp-tools.json`.

A pull request can also edit `mcp-tools.json` and make the working-tree file match today's catalog. That is lockfile gaming. Load the baseline from git instead:

```bash
node dist/cli.js check mcp-tools.json --against origin/main:mcp-tools.json -- node server.js
```

`--against origin/main` uses the baseline argument as the repository path. The working tree is not modified. Fetch enough history for that ref (`fetch-depth: 0` on `actions/checkout`).

Never run `snapshot` or `update` in CI. Those commands rewrite the baseline. `snapshot --out` and `update` refuse to write when any of these environment variables is set to a truthy value: `CI`, `GITHUB_ACTIONS`, `TF_BUILD`, `JENKINS_URL`, `BUILDKITE`, `GITLAB_CI`, `CIRCLECI`. Empty, `false`, and `0` do not count as set.

After a reviewed change, update the baseline on a developer machine and commit it with the server change.

## Policy waivers

Commit `mcp-compat.policy.json` when a known finding must stay waived for a bounded time:

```json
{
  "version": 1,
  "failOn": "breaking",
  "waivers": [
    {
      "rule": "REQUIRED_ADDED",
      "tool": "search_notes",
      "path": "/tools/search_notes/inputSchema/properties/workspace",
      "owner": "platform",
      "expires": "2027-03-01",
      "reason": "Callers ship the new field in the same release train.",
      "adr": "docs/adr/0001-directional-compatibility.md"
    }
  ]
}
```

Required waiver fields: `rule`, `owner`, `expires`, `reason`. Optional: `tool`, `path`, `adr`. Wildcard `rule: "*"` is rejected. `expires` is `YYYY-MM-DD` (end of that UTC day) or a full ISO timestamp.

```bash
node dist/cli.js check mcp-tools.json --policy mcp-compat.policy.json --against origin/main:mcp-tools.json -- node server.js
```

An expired waiver becomes `WAIVER_EXPIRED` (`breaking`). CI fails closed until the waiver is renewed or removed. Schema: [../schemas/policy.v1.schema.json](../schemas/policy.v1.schema.json).

`--strict-hash` exits `2` when a lockfile `hash` does not match the catalog. Without that flag, a mismatch is `LOCKFILE_HASH_MISMATCH` (`review`).

## GitHub Action

The Action runs the committed self-contained `dist/cli.js` from the Action checkout. Consuming workflows do not run `npm ci` and do not contact the npm registry when that file is present.

```yaml
on: pull_request

permissions:
  contents: read

jobs:
  mcp-compat:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with:
          fetch-depth: 0
      - uses: MiracAkdag/mcp-compat@0123456789abcdef0123456789abcdef01234567
        with:
          baseline: mcp-tools.json
          command: node server.js
          fail-on: breaking
          base-ref: ${{ github.event.pull_request.base.sha }}
          policy: mcp-compat.policy.json
          sarif-file: mcp-compat.sarif
          strict-hash: "false"
```

Replace the SHA with the commit you intend to run. Pin `actions/checkout` and `actions/setup-node` to SHAs as well. A moving major tag is a weaker pin.

| Input | Role |
| --- | --- |
| `baseline` | Committed catalog path. Default `mcp-tools.json`. |
| `command` / `command-args` | Stdio server. `command-args` is a JSON array when tokens contain spaces. |
| `url` | Streamable HTTP. Mutually exclusive with `command`. |
| `base-ref` | Forwarded as `--against`. Use the pull request base SHA. |
| `policy` | Forwarded as `--policy`. |
| `sarif-file` | Writes SARIF 2.1.0 from the single check JSON report. The server starts once. |
| `result-json` | Writes the JSON report. |
| `env-allow` | Comma-separated environment names forwarded as `--env NAME`. |
| `header-env` | Comma-separated `Header-Name=ENV_VAR` specs. Values are never logged. |
| `strict-hash` | Forwarded as `--strict-hash` when `true`. |
| `comment` | Sticky pull request comment. Default `false`. Requires `github-token`. |
| `fail-on` | `breaking` (default), `review`, or `never`. |

Use `url` instead of `command` when the server is Streamable HTTP.

Keep `permissions.contents: read` unless a same-repository comment needs `pull-requests: write`. Sticky comments stay off unless `comment: true`. Fork PRs never receive a write comment.

Trigger with `pull_request`. Do not use `pull_request_target`.

## Consumer drift

Check a third-party server you consume, not only a server you author. Snapshot the catalog your clients already use, commit it, then re-check on a schedule:

```yaml
on:
  schedule:
    - cron: "0 6 * * *"
  workflow_dispatch:

permissions:
  contents: read

jobs:
  mcp-consumer-drift:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: MiracAkdag/mcp-compat@0123456789abcdef0123456789abcdef01234567
        with:
          baseline: vendor-mcp-tools.json
          command: npx -y some-published-mcp-server
          fail-on: breaking
```

The job fails when yesterday's caller can no longer call today's published catalog. Do not rewrite `vendor-mcp-tools.json` from the workflow.

## Fork pull requests

Fork pull requests do not receive repository secrets. They also should not receive a write token.

- The job still checks out the pull request, starts or points at that revision's server, and runs `check`.
- Findings can go to the job summary and the check run.
- Do not post a pull request comment from a fork.
- Do not pass `Authorization` headers or other secrets into a fork job.

Untrusted tool names and descriptions are data. Reports must not turn that text into workflow commands.

## Default fail level

| Finding | Default CI (`fail-on: breaking`) | `--fail-on review` |
| --- | --- | --- |
| Optional input added | pass | pass |
| Required input added | fail | fail |
| Description rewritten | pass (`review`) | fail |
| Certified witness on a schema break | fail | fail |
| Unproven `$ref` | pass (`review`) | fail |
| Expired waiver | fail | fail |

Exit codes: `0` pass, `1` findings at the fail level, `2` could not run.

## What CI does not do

- It does not rewrite the committed baseline.
- It does not call tools.
- It does not replace MCP Inspector.
- It does not scan descriptions for prompt injection.

Capture and protocol details: [live-capture.md](live-capture.md). Verdicts: [compatibility.md](compatibility.md).
