# Compatibility matrix

`mcp-catalog-compat` compares the JSON Schema keywords MCP tools actually ship, plus the catalog shape around those schemas. Anything the checker cannot prove is `review`.

Default CI fails on `breaking`. A `review` finding does not fail CI unless `--fail-on review` is set.

The closed inventory of keywords and catalog fields is `COMPLETENESS_LEDGER` in `src/compat/ledger.ts`. Print it with `mcp-catalog-compat ledger`. Look up one rule or ledger name with `mcp-catalog-compat explain <RULE_ID>`. Finding ids: [rules.md](rules.md).

## Directions

**Input** (`tools/call` arguments): compatible only when every argument object accepted by the baseline is still accepted by the candidate. This is contravariance: the new server must be at least as accepting as the old one.

**Output** (`structuredContent`): covariant. A tighter candidate result is a stronger guarantee the old reader can still consume (`number` → `integer`, a raised `minLength`, a narrowed enum). A lost required field, a type the old reader cannot consume, or an opened closed object is breaking. When candidate outputs break the baseline contract — a widened type, enum, or bound that produces a value yesterday's reader schema rejects — the engine emits `OUTPUT_GUARANTEE_WEAKENED` (**breaking**, exit `1`) with a certified `output-violated` witness (since v0.5.0). Keyword-level codes such as `ENUM_WIDENED` may still appear as `review`; the certified break is what fails default CI.

**Descriptions and host-facing labels:** `review`. The language model and the host are part of the caller.

**Unknown or unproven:** `review`, never a silent `compatible`.

**A breaking schema verdict needs proof.** It is reported as `breaking` only when Ajv confirms a payload against both original schemas. When a keyword changed and no such payload is found (an implied constraint such as `minimum: 5` next to `multipleOf: 5`, or a break the search cannot construct), the finding is `review` and says so. `MCP_HEADER_CHANGED` and catalog-level findings are not payload claims and are unaffected.

## Witness certification

When a schema compare emits a breaking finding, the engine tries to attach a JSON witness.

1. A sampler builds candidate payloads from the schemas (`src/compat/witness.ts`).
2. `certifyWitness` in `src/compat/certify.ts` compiles each schema with Ajv in that schema's own dialect (Draft 2020-12, Draft-07, or Draft-04). Mixed-dialect pairs keep per-schema compilation.
3. Input: the witness is valid yesterday and rejected today (`input-rejected`).
4. Output, default: the witness is valid today and rejected by yesterday's reader schema (`output-violated`).
5. Output, lost guarantee: yesterday's guaranteed shape is no longer valid today (`output-rejected`).

If Ajv confirms the payload, the text report prints `witness (certified)` and `proof: witness`. If a payload is attached but Ajv does not confirm it, the report prints `witness:` and `proof: heuristic`. Review findings are `proof: unproven`. Compatible findings are `proof: proven`.

Ajv is the oracle. The checker does not grade its own homework.

## Catalog and tool fields

| Baseline → candidate | Verdict |
| --- | --- |
| Tool removed or renamed | breaking |
| Tool added | compatible |
| Tool description changed | review |
| Tool `title` or `icons` changed | review |
| Annotations such as `readOnlyHint` changed | review |
| Tool `_meta` changed | review (`TOOL_META_CHANGED`) |
| `execution.taskSupport` absent / `forbidden` / `optional` → `required` | breaking (`TASK_SUPPORT_REQUIRED`) |
| `execution.taskSupport` otherwise changed (`forbidden` ↔ `optional`) | review (`TASK_SUPPORT_CHANGED`) |

Absent `taskSupport` is treated as `forbidden`.

## Input rules

| Baseline → candidate | Verdict |
| --- | --- |
| Optional property added | compatible |
| Required property added | breaking |
| Optional → required | breaking |
| Required → optional | compatible |
| Property removed, object closed | breaking |
| Required property removed, open object | breaking |
| Optional property removed, open object | review |
| Optional property added as schema `false` on an open object | breaking (`PROPERTY_NOW_REJECTED`) |
| `integer` → `number` | compatible |
| `number` → `integer` | breaking |
| Input enum value removed | breaking |
| Input enum value added | compatible |
| `const` ↔ singleton `enum` | compatible (equivalent) |
| Input `minimum` raised / `maximum` lowered | breaking |
| Input `exclusiveMinimum` plus a stricter `minimum` | breaking |
| Input `minLength` / `minItems` raised | breaking |
| `pattern` added | breaking |
| `pattern` narrowed | breaking (`PATTERN_NARROWED`) |
| `pattern` widened, or an equivalent rewrite | compatible (`PATTERN_WIDENED`, or no finding) |
| `pattern` changed outside the supported regex fragment | review (`PATTERN_CHANGED`) |
| `minContains` omitted while `contains` is present | treated as `1` |
| `patternProperties` key removed on a closed object | breaking |
| Known `format` added on input | breaking |
| Unknown or changed `format` | review |
| `additionalProperties` → `false` | breaking |
| `additionalProperties` open → schema | breaking (`ADDITIONAL_PROPERTIES_NARROWED`) |
| `additionalProperties` opened | compatible |
| `unevaluatedProperties` open → schema | breaking (`UNEVALUATED_PROPERTIES_NARROWED`) |
| `oneOf` overlap after a widened branch | breaking (`ONE_OF_OVERLAP`) |

`minimum` and `exclusiveMinimum` are compared as one effective lower bound. The same pairing applies to `maximum` / `exclusiveMaximum`. Draft-04 boolean exclusive flags participate in that bound.

## Output rules

| Baseline → candidate | Verdict |
| --- | --- |
| Required field removed or made optional | breaking |
| Field added | compatible |
| Optional field removed | review |
| Output type narrowed to a subtype (`number` → `integer`) | compatible (stronger guarantee) |
| Output type changed so old readers see a different JSON type | breaking |
| Output type widened (`integer` → `number`, type removed, extra types) | breaking (`OUTPUT_GUARANTEE_WEAKENED`) with certified `output-violated` witness |
| Output enum narrowed or `enum` / `const` added | compatible (stronger guarantee) |
| Output enum widened or removed | breaking (`OUTPUT_GUARANTEE_WEAKENED`) with certified `output-violated` witness |
| Output bounds tightened | compatible (stronger guarantee) |
| Output bounds widened or removed | breaking (`OUTPUT_GUARANTEE_WEAKENED`) with certified `output-violated` witness |
| Output `minLength` raised | compatible (stronger guarantee) |
| Output `pattern` widened | breaking (`PATTERN_WIDENED`) with certified `output-violated` witness |
| Output `pattern` changed outside the supported regex fragment | review (`PATTERN_CHANGED`) |
| Output `format` changed | review, or breaking (`OUTPUT_GUARANTEE_WEAKENED`) when Ajv certifies an `output-violated` witness |
| `outputSchema` removed | breaking |
| `outputSchema` added | review |
| `additionalProperties` closed on output | review |
| `additionalProperties` opened on output (`false` → open) | breaking (`OUTPUT_ADDITIONAL_PROPERTIES_OPENED`) |

## `$ref`, `$defs`, `$dynamicRef`, and composition

Local same-document inlining is the prover for `$ref`:

- Same-document refs, including nested JSON Pointers with `~0` / `~1`, are inlined from the same schema document. `#/$defs/Name` and `#/definitions/Name` are the common forms. A plain-name fragment such as `#Name` is resolved by walking the same document for `$anchor` / `$dynamicAnchor`.
- Keywords that sit beside `$ref` are merged with the inlined target. A sibling assertion is not dropped.
- After a successful inline, the directional rules run on the inlined schema.
- `$dynamicRef` is never inlined as a static `$ref`. Compatibility is certified only when the original schemas distinguish a witness. If Ajv cannot confirm a witness, the change stays `review` (`COMPOSITION_CHANGED`).
- Remote `$ref`, recursive refs, and unresolvable pointers stay `review`.
- If a ref could not be inlined and `$defs` or `definitions` also changed, that change stays `review` unless a certified witness proves a break (`SCHEMA_CONTRAVENTION`).

Composition the checker does prove:

- `anyOf` / `allOf` are compared pairwise when both sides have the same number of branches, after a stable sort. Equivalent rewrites that accept the same sampled language stay compatible. A certified input counterexample is `SCHEMA_CONTRAVENTION`.
- `oneOf` uses exact-one semantics. A baseline value that matched exactly one branch and now matches zero or several branches is `ONE_OF_OVERLAP`. Pairwise branch comparison still runs when the branch counts match.
- `not` inverts the inner comparison.
- `if` / `then` / `else` are walked when `if` is identical. When the condition changes, a certified witness is `CONDITIONAL_NARROWED`; otherwise `COMPOSITION_CHANGED`.
- `propertyNames`, `prefixItems`, `dependentRequired`, `dependentSchemas`, `patternProperties`, `contains`, and `unevaluatedProperties` use the directional rules. When `contains` is present, omitted `minContains` defaults to `1`. Adding `minContains: 1` is equivalent. Removing a `patternProperties` key on a closed object (`additionalProperties` false or schema, or `unevaluatedProperties: false`) is breaking.
- `x-mcp-header` is an MCP annotation. It is compared only on **input**. An unchanged mapping is silent. A changed mapping is `review` (`MCP_HEADER_CHANGED`). Output schemas do not emit this code.

Unproven composition stays `review`. Default CI does not fail on those findings. Use `--fail-on review` to gate them.

## Review, not a guess

These changes need a human, `--fail-on review`, or a later prover:

- Unproven `$ref` after inlining fails, and `$dynamicRef` when no witness certified
- `if` / `then` / `else` when the condition changed and no witness certified
- `anyOf` / `allOf` / `oneOf` that cannot be paired and produced no certified overlap witness
- Unknown keywords
- `x-mcp-header` mapping changes
- Tool or property descriptions
- Output widening that Ajv cannot certify with an `output-violated` witness
- Annotations, titles, icons, and tool `_meta`

A review finding is visible in the report. It is not treated as compatible.
