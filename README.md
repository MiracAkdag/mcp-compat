# mcp-compat

Check whether yesterday's MCP clients can still call today's tools.

MCP servers change a tool list the way APIs change a payload: a rename, a newly required argument, a narrowed enum. Agents do not get a compiler error. They call the old shape and fail in the session. `mcp-compat` compares two `tools/list` catalogs and classifies every change as **breaking**, **review**, or **compatible**.

This is a directional contract check, not a JSON diff. Input schemas are judged from the caller's side: the new server must still accept every argument object the old schema accepted. Output schemas are judged from the reader's side: the new result must still provide every field the old schema guaranteed.

## Try the examples

```bash
npm install
npm run build
node dist/cli.js compare examples/baseline.json examples/breaking.json
node dist/cli.js compare examples/baseline.json examples/compatible.json
```

The breaking fixture removes `list_notebooks`, makes `workspace` required, drops the `markdown` format, and stops guaranteeing `total` in the result.

## Usage

```bash
mcp-compat compare baseline.json candidate.json
mcp-compat compare baseline.json candidate.json --json
mcp-compat compare baseline.json candidate.json --fail-on review
```

Accepted files:

- `{ "tools": [ ... ] }`
- a JSON-RPC `tools/list` response
- a bare array of tools

Exit codes: `0` pass, `1` findings at the fail level, `2` bad input.

## What it catches today

| Change | Verdict |
| --- | --- |
| Tool removed or renamed | breaking |
| Optional input became required | breaking |
| Input type or enum narrowed | breaking |
| Input bounds tightened | breaking |
| `additionalProperties` closed | breaking |
| Required output field no longer guaranteed | breaking |
| Tool or optional input added | compatible |
| Input enum or bounds widened | compatible |
| Description or annotation changed | review |
| `oneOf` / `$ref` / unknown keyword changed | review |

The compatibility subset is documented in [docs/compatibility.md](docs/compatibility.md). Composition is reported for review because proving schema containment for `anyOf` / `$ref` is a later milestone, not a silent pass.

## What this is not

- Not a process doctor. It does not start your server yet.
- Not a security scanner for prompt injection.
- Not a YAML test runner that calls tools.

Those jobs already have tools. This repo owns the compatibility question: **can the old caller still call?**

Live capture, pagination, host-assembled catalogs, and read-only behavioral checks are on the [plan](PLAN.md).

## Library

```ts
import { compareTools, loadToolsFile } from "mcp-compat";

const result = compareTools(
  loadToolsFile("baseline.json"),
  loadToolsFile("candidate.json"),
);
```

## License

MIT
