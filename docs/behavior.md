# Opt-in behavioral checks

`snapshot` and `check` list tools. They never call a tool. Schema compatibility also does not prove that a live handler returns `structuredContent` that matches `outputSchema`, that a successful result includes `content[]`, or that a missing required argument is rejected without killing the process. The `behavior` check is a separate, opt-in step for that gap.

```bash
node dist/cli.js behavior --allow search_notes -- node server.js
node dist/cli.js behavior --allow search_notes --call -- node server.js
```

The first command is a dry run. The second invokes only the allowlisted tool. The same check is available as `runBehaviorCheck`. It is not a YAML runner, and it does not generate argument fuzz.

## Safety defaults

- **Default is dry-run.** `dryRun` is `true` unless the caller passes `--call` (CLI) or `dryRun: false` (library). A dry run captures the catalog, reports each allowlisted tool, and says whether a minimal argument object can be generated. It does not invoke `tools/call`.
- **Explicit allowlist.** Only names on `--allow` are considered. An empty allowlist is a usage error.
- **`readOnlyHint` is ignored as permission.** The allowlist is the only permission to invoke a tool.
- **No write tools by default.** Nothing is inferred from annotations, descriptions, or names.
- **Minimal arguments only when proven.** A minimal argument object is generated only when `inputSchema` is a closed-enough object whose required properties are `string`, `number`, `integer`, `boolean`, `enum`, or `const`. A schema-valued `additionalProperties` (not `true` / `false`) is unproven. `anyOf`, `$ref`, and other unproven shapes produce `BEHAVIOR_ARGS_UNPROVEN`. `const` values must be JSON primitives that match the declared type and constraints. Canonical `const` comparison uses stable JSON, so key order does not create a false mismatch.

## Live checks

When `--call` is set, the checker opens a new dual-era session after catalog capture and, for each allowlisted tool:

1. Calls `tools/call` with the proven minimal arguments, if they could be generated.
2. On a successful result, requires a `content` array. Missing `content` is `BEHAVIOR_CONTENT_MISSING`.
3. If the tool declares `outputSchema`, requires `structuredContent`. Missing `structuredContent` is `BEHAVIOR_STRUCTURED_CONTENT_MISSING`.
4. Validates `structuredContent` against `outputSchema`: `const` (canonical JSON equality), `enum`, JSON types, `minimum` / `exclusiveMinimum` / `maximum` / `exclusiveMaximum`, object required fields, Draft-07 tuple `items` arrays, and Draft 2020-12 `prefixItems`. A mismatch is `BEHAVIOR_OUTPUT_MISMATCH`.
5. If `content` has exactly one JSON text entry, compares that value with `structuredContent`. A disagreement is `BEHAVIOR_CONTENT_MISMATCH` (`review`).
6. Sends one invalid call that omits a required field. The server must return an error, and the process must stay alive. Success on invalid arguments, or a crash, is breaking.

Catalog capture still uses the same dual-era client as `snapshot`. Capture itself continues to list tools only.

## Library

```ts
import { runBehaviorCheck } from "mcp-catalog-compat";

const dry = await runBehaviorCheck({
  target: { transport: "stdio", stdio: { command: "node", args: ["server.js"] } },
  allowlist: ["search"],
});

const live = await runBehaviorCheck({
  target: { transport: "stdio", stdio: { command: "node", args: ["server.js"] } },
  allowlist: ["search"],
  dryRun: false,
});
```
