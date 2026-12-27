# Compatibility matrix

`mcp-catalog-compat` compares the JSON Schema keywords MCP tools actually ship, plus the catalog shape around those schemas. Anything the checker cannot prove is `review`.

Default CI fails on `breaking`. A `review` finding does not fail CI unless `--fail-on review` is set.

## Directions

**Input** (`tools/call` arguments): compatible only when every argument object accepted by the baseline is still accepted by the candidate.

**Output** (`structuredContent`): compatible only when every field the baseline required is still required, with a type the old reader can still consume.

**Descriptions and host-facing labels:** `review`. The language model and the host are part of the caller. A schema-identical tool with a rewritten description can change which tool the model picks.

**Unknown or unproven:** `review`, never a silent `compatible`.

## Catalog

| Baseline → candidate | Verdict |
| --- | --- |
| Tool removed or renamed | breaking |
| Tool added | compatible |
| Tool description changed | review |
| Tool `title` or `icons` changed | review |
| Annotations such as `readOnlyHint` changed | review |

## Input rules

| Baseline → candidate | Verdict |
| --- | --- |
| Optional property added | compatible |
| Required property added | breaking |
| Optional → required | breaking |
| Required → optional | compatible |
| Property removed, `additionalProperties: false` | breaking |
| Property removed, open object | review |
| `integer` → `number` | compatible |
| `number` → `integer` | breaking |
| Input enum value removed | breaking |
| Input enum value added | compatible |
| Input `minimum` raised / `maximum` lowered | breaking |
| Input `minimum` lowered / `maximum` raised | compatible |
| Input `minLength` / `minItems` raised | breaking |
| Input `minLength` / `minItems` lowered | compatible |
| `pattern` added | breaking |
| `pattern` changed | review |
| Known `format` added on input | breaking |
| Unknown or changed `format` | review |
| `additionalProperties` → `false` | breaking |
| `additionalProperties` opened | compatible |

## Output rules

| Baseline → candidate | Verdict |
| --- | --- |
| Required field removed or made optional | breaking |
| Field added | compatible |
| Optional field removed | review |
| Type changed so old readers see a different JSON type | breaking |
| Output type widened (`integer` → `number`, type removed, extra types) | review |
| Output enum narrowed or added | breaking |
| Output enum widened or removed | review |
| Output bounds tightened | breaking |
| Output bounds widened or removed | review |
| Output `pattern` or `format` changed | review |
| `outputSchema` removed | breaking |
| `outputSchema` added | review |
| `additionalProperties` closed on output | review |

Output widening is `review` because an old reader may validate the previous guarantee. The new server can still return values the baseline allowed, and it can also return values the baseline schema did not name.

## `$ref`, `$defs`, and composition

Local same-document inlining is the prover for `$ref`:

- A `$ref` of the form `#/$defs/Name` or `#/definitions/Name` is inlined from the same schema document.
- After a successful inline, the existing directional rules run on the inlined schema. A break that lived only inside `$defs` can then fail default CI.
- Remote `$ref`, `$dynamicRef`, recursive refs, unresolvable pointers, and any other ref the checker cannot inline stay `review`.
- If a ref could not be inlined and `$defs` or `definitions` also changed, that change stays `review`.

Composition the checker does prove, in a limited way:

- `anyOf` / `allOf` / `oneOf` are compared pairwise only when both sides have the same number of branches. Branches are paired after a stable sort. Each pair then uses the existing rules. A required field added inside a `oneOf` branch is `REQUIRED_ADDED` or `OUTPUT_REQUIRED_ADDED`, not a blob-level `review`.
- If branch counts differ, or a branch is not a comparable schema, the finding is `review`.
- `not` inverts the accepted set. The inner schemas are compared in reverse, so a `not` that starts rejecting more values is breaking for callers.
- `if` / `then` / `else` are walked when the `if` schema is identical. A changed condition stays `review`.
- `propertyNames`, `prefixItems`, `dependentRequired`, and `unevaluatedProperties` use the same directional rules as the keywords they resemble.
- `x-mcp-header` is an MCP annotation. An unchanged mapping is silent. A changed mapping is `review` (`MCP_HEADER_CHANGED`).

Unproven composition stays `review`:

- `$ref` changes that were not inlined
- `if` / `then` / `else` when the condition itself changed
- `anyOf` / `allOf` / `oneOf` that cannot be paired
- Unknown keywords

Default CI does not fail on those `review` findings. Use `--fail-on review` when a repository wants to gate them.

## Review, not a guess

These changes need a human, `--fail-on review`, or a later prover:

- Unproven `$ref` / `$defs` after local inlining fails
- `if` / `then` / `else` when the condition changed
- `anyOf` / `allOf` / `oneOf` that cannot be paired
- Unknown keywords
- `x-mcp-header` mapping changes
- Tool or property descriptions
- Output widening
- Annotations, titles, and icons

A review finding is visible in the report. It is not treated as compatible.
