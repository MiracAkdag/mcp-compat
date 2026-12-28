# CI for MCP tools/list compatibility

Pin yesterday's catalog in git. On every pull request, check today's server against that file. Fail the job when a yesterday caller can no longer call today's tools.

The CLI name is `mcp-catalog-compat`. The GitHub repository is `MiracAkdag/mcp-compat`. The npm package is unpublished. Public installs use:

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat check mcp-tools.json -- node server.js
```

From a clone, the binary is `node dist/cli.js`.

## Commit a baseline

Capture the catalog on a developer machine, then commit the file:

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat snapshot --out mcp-tools.json -- node server.js
git add mcp-tools.json
git commit -m "Record MCP tools/list baseline"
```

`snapshot` writes a canonical lockfile. Commit that file. Generate it on a developer machine, then commit the file.

## Run check, never rewrite

CI runs `check` against a baseline and the pull request's server:

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat check mcp-tools.json -- node server.js
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat check mcp-tools.json --http https://example.com/mcp
```

`check` lists `tools/list` and compares. It does not call tools. It does not write `mcp-tools.json`.

A pull request can also edit `mcp-tools.json` and make the working-tree file match today's catalog. That is lockfile gaming. Load the baseline from git instead:

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat check mcp-tools.json --against origin/main:mcp-tools.json -- node server.js
```

`--against origin/main` uses the baseline argument as the repository path. The working tree is not modified. Fetch enough history for that ref (`fetch-depth: 0` on `actions/checkout`).

`snapshot` and `update` rewrite the baseline, so they belong on a developer machine. Both commands refuse to write when any of these environment variables is set to a truthy value: `CI`, `GITHUB_ACTIONS`, `TF_BUILD`, `JENKINS_URL`, `BUILDKITE`, `GITLAB_CI`, `CIRCLECI`. GitHub-hosted runners set `GITHUB_ACTIONS=true` and typically `CI=true`. Empty, `false`, and `0` do not count as set. The lookup is case-insensitive, so `github_actions=true` also refuses the write.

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
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat check mcp-tools.json --policy mcp-compat.policy.json --against origin/main:mcp-tools.json -- node server.js
```

An expired waiver becomes `WAIVER_EXPIRED` (`breaking`). CI fails closed until the waiver is renewed or removed. Schema: [../schemas/policy.v1.schema.json](../schemas/policy.v1.schema.json).

`--strict-hash` exits `2` when a lockfile `hash` does not match the catalog. Without that flag, a mismatch is `LOCKFILE_HASH_MISMATCH` (`review`).

## GitHub Action

The Action runs the committed self-contained `dist/cli.js` from the Action checkout. Consuming workflows skip `npm ci` and skip the npm registry when that file is present.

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
      - uses: MiracAkdag/mcp-compat@v0.7.0
        with:
          baseline: mcp-tools.json
          command: node server.js
          fail-on: breaking
          base-ref: ${{ github.event.pull_request.base.sha }}
          policy: mcp-compat.policy.json
          sarif-file: mcp-compat.sarif
          strict-hash: "false"
```

Pin `uses:` to a full commit SHA for the strongest supply-chain pin. `v0.7.0` is the release tag shown here. Pin `actions/checkout` and `actions/setup-node` to SHAs as well. A moving major tag is a weaker pin.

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

Trigger with `pull_request`. Keep the workflow on `pull_request`.

## Weekly corpus drift observatory

This repository re-checks its pinned public HTTP catalogs on a schedule:

```yaml
# .github/workflows/corpus-drift.yml
on:
  schedule:
    - cron: "0 6 * * 1"
  workflow_dispatch:

permissions:
  contents: read
```

The job runs `node scripts/drift-check.mjs --http`, writes `drift-report.md` and `drift-report.json`, appends the Markdown report to the job summary, and uploads both files as artifacts. `check` lists `tools/list`. The workflow never rewrites `corpus/` and never commits. A breaking upstream drift fails the job (`exit 1`). `workflow_dispatch` runs the same check on demand.

Consumers who copy the workflow should pin `actions/checkout`, `actions/setup-node`, and `actions/upload-artifact` to full commit SHAs.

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
      - uses: MiracAkdag/mcp-compat@v0.7.0
        with:
          baseline: vendor-mcp-tools.json
          command: npx -y some-published-mcp-server
          fail-on: breaking
```

The job fails when yesterday's caller can no longer call today's published catalog. Keep `vendor-mcp-tools.json` committed. Update it on a developer machine after a reviewed catalog change.

To check recorded agent arguments as well as the catalog, run `replay` against a local traces file. Replay is offline and never calls a tool. See [replay.md](replay.md).

## Fork pull requests

Fork pull requests receive a read token. They receive neither repository secrets nor a write token.

- The job still checks out the pull request, starts or points at that revision's server, and runs `check`.
- Findings can go to the job summary and the check run.
- Keep pull request comments off for a fork.
- Keep `Authorization` headers and other secrets out of a fork job.

Untrusted tool names and descriptions are data. Reports must keep that text out of workflow commands.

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

## What CI does

- It checks today's catalog against the committed baseline.
- It lists `tools/list`.
- Capture and protocol details: [live-capture.md](live-capture.md). Verdicts: [compatibility.md](compatibility.md). Replay: [replay.md](replay.md).
