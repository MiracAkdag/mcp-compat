# Security policy

`mcp-catalog-compat` compares MCP `tools/list` catalogs. Some commands start a local process or open an HTTP URL. That is live capture, not a sandbox. `replay` reads a catalog and a local traces file. It never starts a server and never calls a tool.

## Supported versions

Security fixes land on current `main`. The supported release lines are **0.7.x**, **0.6.x**, **0.5.x**, and current `main`. Report the `package.json` version and the git SHA with the report.

Older tagged lines (v0.4.x and earlier) receive fixes only when a report still applies to current `main`.

## Threat model

### Stdio capture executes local commands

`snapshot`, `check`, `update`, and opt-in `behavior --call` start the command you pass after `--`. The child process runs as the same user as the checker, with that user's files, network, and credentials.

This is local execution under the caller's account:

- A stdio server can read and write the filesystem the user can reach.
- A stdio server can open network connections.
- `behavior --call` invokes `tools/call` for names on the explicit `--allow` list. `readOnlyHint` is not permission to call a tool.

Run capture only against servers you intend to execute. Point CI at a command you intend to run, never at argv taken from an untrusted catalog file. `compare` reads two JSON files and never starts a server. `replay` reads a catalog and a traces file and never starts a server.

The child does not inherit the full parent environment. It receives an allowlist (`PATH`, home, temp, and related process variables) plus names passed with `--env`. Extra variables a server needs must be passed explicitly.

On Windows, `npx` / `npm` / `pnpm` / `yarn` are launched as `node` plus the JS entry, with `shell: false`.

### HTTP capture: metadata, link-local, DNS

HTTP capture allows `http:` and `https:` only. Redirects are not followed.

Before each request the checker:

1. Refuses blocked hostname strings and IP literals: `metadata.google.internal`, `metadata`, `instance-data`, IPv4 `0.0.0.0/8`, `169.254.0.0/16`, `100.100.100.200`, IPv4-mapped (`::ffff:0:0/96`), IPv4-translated (`::ffff:0:0:0/96`), NAT64 (`64:ff9b::/96`), and IPv4-compatible (`::/96`) forms of those addresses, IPv6 link-local `fe80::/10`, and AWS IPv6 IMDS `fd00:ec2::254`.
2. Resolves every other non-literal hostname once with DNS and refuses the URL when **any** returned address is in that blocked set.
3. Pins the TCP connection to the first validated address. Requests use `node:http` and `node:https` with a custom `lookup` that always returns that address, so connecting never performs a second DNS lookup. A resolver that changes its answer after the check cannot redirect the connection.

The request keeps the original hostname in the `Host` header. HTTPS requests also send that hostname as TLS SNI and verify the server certificate. Redirects (any 3xx) fail without following `Location`. Each request opens its own connection and does not use proxy environment variables. Session teardown uses the same pinned path.

IP literals connect directly to that address. `localhost` skips DNS and connects to `127.0.0.1`, so local capture still works. Loopback and private network addresses are otherwise allowed, so pass `--http` URLs you trust on machines that can reach internal services.

HTTP bodies and stdio stdout lines are size-capped. A hung request fails after `--timeout` (default 15000 ms). Trace files are size-capped at 20 MiB. `replay` refuses a traces symlink by default.

### Secrets

Never put tokens, passwords, or API keys in argv. Process lists and CI logs can show command lines. Launch-profile recording redacts common secret flags (`--token`, `--password`, `--api-key`, and similar) and URL userinfo. Redaction is not a reason to put a live secret on the command line.

- Stdio: pass `--env NAME` to copy a value from the parent environment, or `--env NAME=VALUE` only when the value is not a secret you care about in the process list.
- HTTP: pass `--header Name:Value`. Header values, including `Authorization`, are not written to the report. Prefer injecting the value from the environment rather than typing a live token into a shared log.

Lockfiles store `--env` / `--header` **names** only. Values are not stored.

Keep `.env` files, bearer tokens, catalogs that embed credentials, and unredacted traces out of git.

### GitHub Action and untrusted pull-request code

The Action runs `check` against the pull request's server. That starts untrusted PR code (stdio `command` or HTTP `url`).

Use:

```yaml
on: pull_request

permissions:
  contents: read
```

Keep the trigger on `pull_request`. `pull_request_target` can run fork code with a write token and repository secrets.

Fork pull requests must not receive repository secrets. Keep `Authorization` and other secrets out of a fork job. Sticky PR comments stay off unless `comment: true` is set; fork PRs never receive a write comment.

The example workflow in this repository uses `permissions: contents: read` on CI. Consuming server repositories should keep the same least privilege unless a same-repository comment needs `pull-requests: write`.

`check` lists `tools/list`. It does not call tools. It does not rewrite the committed baseline. `snapshot --out` and `update` refuse to write when any of `CI`, `GITHUB_ACTIONS`, `TF_BUILD`, `JENKINS_URL`, `BUILDKITE`, `GITLAB_CI`, or `CIRCLECI` is set to a truthy value. Empty, `false`, and `0` do not count as set. The lookup is case-insensitive.

## Reporting a vulnerability

Report privately. Keep exploit details, tokens, private catalogs, and personal data out of public issues.

1. Use [GitHub Security Advisories](https://github.com/MiracAkdag/mcp-compat/security/advisories/new) for this repository when private reporting is enabled.
2. If that form is unavailable, open a public issue that says only that a security report is waiting, with no secret or payload, and ask the maintainer for a private channel.

Include:

- the version or git SHA
- the command you ran (`compare`, `replay`, `snapshot`, `check`, Action)
- the impact (local command execution, SSRF, secret leak, CI privilege)
- a reproduction that does **not** include live credentials

Redact `Authorization` headers, `--env` values, private `tools/list` contents, and recorded `tools/call` arguments.

Compatibility false negatives (a break the checker missed) are not automatically security issues. Report those with the witness process in [CONTRIBUTING.md](CONTRIBUTING.md). If the miss lets CI pass untrusted code that then runs with extra privilege, treat it as a vulnerability and use the private channel above.
