# Opt-in behavioral checks

`snapshot` and `check` list tools. They never call a tool. Schema compatibility also does not prove that a live handler returns `structuredContent` that matches `outputSchema`, or that a missing required argument is rejected without killing the process. The `behavior` check is a separate, opt-in step for that gap.

The CLI command is:

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.3.5 mcp-catalog-compat behavior --allow search_notes -- node server.js
npx --yes --package=github:MiracAkdag/mcp-compat#v0.3.5 mcp-catalog-compat behavior --allow search_notes --call -- node server.js
```

The first command is a dry run. The second invokes only the allowlisted tool. The same check is available as the library API `runBehaviorCheck`. It is not a YAML runner, and it does not generate argument fuzz.

## Safety defaults

- **Default is dry-run.** `dryRun` is `true` unless the caller sets it to `false`. A dry run captures the catalog, reports each allowlisted tool, and says whether a minimal argument object can be generated. It does not invoke `tools/call`.
- **Explicit allowlist.** Only names on the allowlist are considered. Tools that are missing from the allowlist are never called. An empty allowlist is a usage error.
- **`readOnlyHint` is ignored as permission.** A tool annotated `readOnlyHint: true` is not authorized by that hint. A tool annotated `readOnlyHint: false` is not blocked by that hint. The allowlist is the only permission to invoke a tool.
- **No write tools by default.** Nothing is inferred from annotations, descriptions, or names.
- **Minimal arguments only when proven.** A minimal argument object is generated only when `inputSchema` is a closed object whose required properties are `string`, `number`, `integer`, `boolean`, `enum`, or `const`. `anyOf`, `$ref`, and other unproven shapes produce review finding `BEHAVIOR_ARGS_UNPROVEN`. Values are not invented for those schemas.

## Live checks

When `dryRun` is `false`, the checker opens a new dual-era session after catalog capture and, for each allowlisted tool:

1. Calls `tools/call` with the proven minimal arguments, if they could be generated.
2. If the tool declares `outputSchema` and the result includes `structuredContent`, validates required fields and JSON types. A mismatch is breaking `BEHAVIOR_OUTPUT_MISMATCH`.
3. Sends one invalid call that omits a required field. The server must return an error, and the process must stay alive. Success on invalid arguments, or a crash, is breaking.

Catalog capture still uses the same dual-era client as `snapshot`. Capture itself continues to list tools only.

## Library

```ts
import { runBehaviorCheck } from "./behavior.js";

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
