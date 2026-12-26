# Compatibility subset

`mcp-compat` v0.1 compares the JSON Schema keywords MCP tools actually ship. Anything outside this subset is `review`.

## Directions

**Input** (`tools/call` arguments): compatible only when every argument object accepted by the baseline is still accepted by the candidate.

**Output** (`structuredContent`): compatible only when every field the baseline required is still required, with a type the old reader can still consume.

## Input rules

| Baseline → candidate | Verdict |
| --- | --- |
| Property added, optional | compatible |
| Property added, required | breaking |
| Optional → required | breaking |
| Required → optional | compatible |
| Property removed, `additionalProperties: false` | breaking |
| Property removed, open object | review |
| `integer` → `number` | compatible |
| `number` → `integer` | breaking |
| Enum value removed | breaking |
| Enum value added | compatible |
| `minimum` raised / `maximum` lowered | breaking |
| `minLength` / `minItems` raised | breaking |
| `pattern` added or changed | breaking / review |
| `additionalProperties` → `false` | breaking |

## Output rules

| Baseline → candidate | Verdict |
| --- | --- |
| Required field removed or made optional | breaking |
| Field added | compatible |
| Type changed so old readers see a different JSON type | breaking |
| `outputSchema` removed | breaking |
| `outputSchema` added | review |

## Review, not a guess

These changes need a human or a later prover:

- `anyOf`, `oneOf`, `allOf`, `not`, `$ref`, `if` / `then` / `else`
- Unknown keywords
- Tool or property descriptions
- Annotations such as `readOnlyHint`

A review finding does not fail CI unless `--fail-on review` is set.
