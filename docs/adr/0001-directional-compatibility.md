# ADR 0001: Directional compatibility

## Context

A raw diff of two `tools/list` payloads treats every edit as equal. MCP callers experience the opposite: adding an optional argument is safe, requiring a new argument is not. Output is asymmetric again: adding a result field is usually safe, dropping a guaranteed field is not.

JSON Schema compatibility tools already model serializer and deserializer roles. MCP needs the same idea, named for tools rather than event streams.

## Decision

`mcp-compat` classifies each change in one direction:

1. **Input / caller.** The candidate server is compatible when it still accepts every argument object the baseline accepted.
2. **Output / reader.** The candidate result is compatible when it still provides every field the baseline schema required.
3. **Unproven.** If the checker cannot prove containment, the finding is `review`, not `compatible`.

Descriptions are `review` because the language model is part of the caller. A schema-identical tool with a rewritten description can change which tool the model picks.

## Consequences

- Key order and insignificant annotation edits do not fail CI.
- The v0.1 prover covers a documented subset. Composition stays visible as review until a later milestone.
- Live checks, when added, feed this same function. They do not invent a second definition of breaking.
