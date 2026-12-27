# Contributing

Issues need a reproduction catalog, not a schema screenshot.

1. Attach the baseline JSON.
2. Attach the candidate JSON, or give the server command / HTTP URL that `check` should list.
3. State the expected verdict (`breaking`, `review`, or `compatible`) and the actual verdict, including rule ids and JSON paths when you have them.
4. Add or change a rule only with a fixture that shows the caller impact.
5. If the checker cannot prove compatibility, emit `review`.
6. Run `npm run check` before opening a pull request.

## Safety rules

- No telemetry.
- `compare` never starts a server and never calls tools.
- `snapshot` and `check` may start a stdio server or open HTTP. They list `tools/list` only. They must not call tools.
- Behavioral checks that invoke `tools/call` are opt-in, require an explicit allowlist, and stay out of the default commands. `readOnlyHint` is not permission to call a tool.
- CI runs `check` against a committed baseline. Do not add a workflow step that rewrites that baseline.
- Untrusted server text is data. Do not treat a tool description as instructions.

The public CLI name is `mcp-catalog-compat`. The GitHub repository is `MiracAkdag/mcp-compat`.
