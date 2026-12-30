# Finding codes

Every finding from `compare`, `check`, host assembly, policy application, lockfile verification, and the opt-in `behavior` check carries a stable rule id. CI, issues, and later reports share that vocabulary.

New codes may appear as schema work lands. Ids that already shipped stay stable: the same id keeps the same meaning. A verdict change for an existing id is a minor bump; see [versioning.md](versioning.md). Look up one id with `mcp-catalog-compat explain <RULE_ID>`.

Directions:

- **catalog** — the tool list itself, lockfile context, or policy
- **input** — `inputSchema`, judged from the caller
- **output** — `outputSchema`, judged from the reader (covariant tightening, contravariant lost guarantees)
- **input / output** — the same schema rule applied in both directions; severity may differ
- **tool** — title, description, icons, annotations, `_meta`, or `execution.taskSupport`
- **host** — the catalog a named client presents after rewrite and name budgets
- **behavior** — a live allowlisted `tools/call`, separate from schema compare

Default CI fails on `breaking`. `review` fails only with `--fail-on review`. See [compatibility.md](compatibility.md).

On output, a tightened constraint is `compatible` (stronger guarantee). A loosened constraint is `review`. Lost required guarantees stay `breaking`.

## Catalog, lockfile, and policy

| Code | Severity | Direction | Meaning |
| --- | --- | --- | --- |
| `TOOL_REMOVED` | breaking | catalog | Baseline tool name is missing from the candidate. A rename is a remove plus an add. |
| `TOOL_ADDED` | compatible | catalog | Candidate lists a tool the baseline did not. |
| `OUTPUT_SCHEMA_REMOVED` | breaking | output | Baseline declared `outputSchema`; the candidate does not. |
| `OUTPUT_SCHEMA_ADDED` | review | output | Candidate now declares `outputSchema`. |
| `DESCRIPTION_CHANGED` | review | tool | Tool description text changed. Omitted with `--ignore-descriptions`. |
| `TITLE_CHANGED` | review | tool | Tool `title` changed. |
| `ICONS_CHANGED` | review | tool | Tool `icons` JSON changed. |
| `ANNOTATIONS_CHANGED` | review | tool | Tool `annotations` JSON changed. |
| `TOOL_META_CHANGED` | review | tool | Tool `_meta` JSON changed after canonical comparison. |
| `TASK_SUPPORT_REQUIRED` | breaking | tool | `execution.taskSupport` moved to `required`. Yesterday's non-task callers cannot invoke the tool. |
| `TASK_SUPPORT_CHANGED` | review | tool | `execution.taskSupport` changed between `forbidden` / absent and `optional`. |
| `SERVER_NOT_LOCKED` | review | catalog | The client config declares a server the lock has no entry for. |
| `SERVER_REMOVED` | review | catalog | The lock has a server the client config no longer declares. |
| `LAUNCH_PROFILE_CHANGED` | review | catalog | The baseline records a launch profile and the candidate profile differs or is missing. |
| `AUTH_CONTEXT_CHANGED` | review | catalog | Auth context names differ or are missing. Values are not stored. |
| `PROTOCOL_ERA_CHANGED` | review | catalog | Protocol era or version changed. |
| `CAPABILITIES_CHANGED` | review | catalog | Both catalogs record `capabilities` and the JSON differs. |
| `INSTRUCTIONS_CHANGED` | review | catalog | Both catalogs record `instructions` and the text differs. |
| `CACHE_CONTRACT_CHANGED` | review | catalog | `ttlMs` or `cacheScope` is not the same as the baseline. |
| `LOCKFILE_HASH_MISMATCH` | review | catalog | Stored lockfile `hash` does not match `verifyLockfileHash`. `--strict-hash` exits 2 instead. |
| `WAIVER_EXPIRED` | breaking | catalog | A policy waiver expired. CI fails closed until it is renewed or removed. |

## Schema shape

| Code | Severity | Direction | Meaning |
| --- | --- | --- | --- |
| `INVALID_SCHEMA` | review | input / output | A schema is not a boolean or object. |
| `SCHEMA_DEPTH_LIMIT` | review | input / output | Schema nesting exceeded the depth limit. |
| `SCHEMA_NOW_REJECTS_ALL` | breaking | input / output | Candidate schema is `false` and the baseline was not. |
| `SCHEMA_NOW_ACCEPTS_VALUES` | input: compatible; output: breaking | input / output | Baseline was `false` and the candidate is not. |
| `SCHEMA_NARROWED_FROM_TRUE` | input: breaking; output: compatible | input / output | Baseline was `true`; candidate adds constraints. |
| `SCHEMA_WIDENED_TO_TRUE` | input: compatible; output: review | input / output | Candidate is `true`. |
| `SCHEMA_CONTRAVENTION` | breaking | input | A certified witness is accepted by the baseline input schema and rejected by the candidate. Also used when a `$defs` change certifies. |
| `OUTPUT_GUARANTEE_WEAKENED` | breaking | output | A certified witness is produced under the candidate output schema and rejected by the baseline reader schema. |

## Type, enum, const, and format

| Code | Severity | Direction | Meaning |
| --- | --- | --- | --- |
| `TYPE_ADDED` | input: breaking; output: compatible | input / output | Candidate now requires a `type`. |
| `TYPE_REMOVED` | input: compatible; output: review | input / output | Candidate no longer declares `type`. |
| `TYPE_NARROWED` | input: breaking; output: compatible if the new type is a subtype, breaking if old readers see a different JSON type | input / output | Input: candidate no longer accepts a type the baseline accepted. Output `number` → `integer` is a stronger guarantee. |
| `TYPE_WIDENED` | input: compatible; output: review | input / output | Candidate also accepts a type the baseline did not. |
| `ENUM_ADDED` | input: breaking; output: compatible | input / output | Candidate now restricts values to an `enum` or `const`. |
| `ENUM_REMOVED` | input: compatible; output: review | input / output | Candidate no longer restricts values to the previous finite set. |
| `ENUM_NARROWED` | input: breaking; output: compatible | input / output | Candidate drops a previously listed value. Output narrowing is a stronger guarantee. |
| `ENUM_WIDENED` | input: compatible; output: review | input / output | Candidate adds values and drops none. |
| `CONST_ADDED` | input: breaking; output: compatible | input / output | Candidate now requires a `const` value. |
| `CONST_REMOVED` | input: compatible; output: review | input / output | Candidate no longer requires the previous `const`. |
| `CONST_CHANGED` | breaking | input / output | Finite value set both dropped and added members, and `const` is involved. |
| `FORMAT_ADDED` | input: breaking for a known format, review for an unknown format; output: review | input / output | Candidate adds `format`. |
| `FORMAT_REMOVED` | input: compatible; output: review | input / output | Candidate removes `format`. |
| `FORMAT_CHANGED` | review | input / output | `format` string changed. |

Known string formats: `date-time`, `date`, `time`, `duration`, `email`, `idn-email`, `hostname`, `idn-hostname`, `ipv4`, `ipv6`, `uri`, `uri-reference`, `iri`, `iri-reference`, `uuid`, `uri-template`, `json-pointer`, `relative-json-pointer`, `regex`.

A singleton `enum` is equivalent to `const`. The compare normalizes that pair before the other rules run.

## Numeric, length, and pattern bounds

`minimum` / `exclusiveMinimum` and `maximum` / `exclusiveMaximum` are compared as one bound. Inclusive → exclusive at the same number is a tighten. `{exclusiveMinimum:0}` → `{exclusiveMinimum:0, minimum:10}` raises the effective lower bound.

| Code | Severity | Direction | Meaning |
| --- | --- | --- | --- |
| `MINIMUM_ADDED` | input: breaking; output: compatible | input / output | Candidate adds a lower bound. |
| `MINIMUM_REMOVED` | input: compatible; output: review | input / output | Candidate removes the previous lower bound. |
| `MINIMUM_RAISED` | input: breaking; output: compatible | input / output | Lower bound moved up, or became exclusive at the same number. |
| `MINIMUM_LOWERED` | input: compatible; output: review | input / output | Lower bound moved down, or became inclusive at the same number. |
| `MAXIMUM_ADDED` | input: breaking; output: compatible | input / output | Candidate adds an upper bound. |
| `MAXIMUM_REMOVED` | input: compatible; output: review | input / output | Candidate removes the previous upper bound. |
| `MAXIMUM_LOWERED` | input: breaking; output: compatible | input / output | Upper bound moved down, or became exclusive at the same number. |
| `MAXIMUM_RAISED` | input: compatible; output: review | input / output | Upper bound moved up, or became inclusive at the same number. |
| `MULTIPLE_OF_ADDED` | input: breaking; output: compatible | input / output | Candidate adds `multipleOf`. |
| `MULTIPLE_OF_REMOVED` | input: compatible; output: review | input / output | Candidate removes `multipleOf`. |
| `MULTIPLE_OF_NARROWED` | input: breaking; output: compatible | input / output | `multipleOf` became stricter. |
| `MULTIPLE_OF_WIDENED` | input: compatible; output: review | input / output | New `multipleOf` divides the old one. |
| `MIN_LENGTH_ADDED` / `MIN_LENGTH_NARROWED` | input: breaking; output: compatible | input / output | `minLength` added or increased. |
| `MIN_LENGTH_REMOVED` / `MIN_LENGTH_WIDENED` | input: compatible; output: review | input / output | `minLength` removed or decreased. |
| `MAX_LENGTH_ADDED` / `MAX_LENGTH_NARROWED` | input: breaking; output: compatible | input / output | `maxLength` added or decreased. |
| `MAX_LENGTH_REMOVED` / `MAX_LENGTH_WIDENED` | input: compatible; output: review | input / output | `maxLength` removed or increased. |
| `MIN_ITEMS_*` / `MAX_ITEMS_*` / `MIN_PROPERTIES_*` / `MAX_PROPERTIES_*` / `MIN_CONTAINS_*` / `MAX_CONTAINS_*` | same directional pattern as length bounds | input / output | Array, object, and `contains` counts. |
| `PATTERN_ADDED` | input: breaking; output: compatible | input / output | Candidate adds a `pattern`. |
| `PATTERN_REMOVED` | input: compatible; output: review | input / output | Candidate removes the previous `pattern`. |
| `PATTERN_CHANGED` | review | input / output | `pattern` string changed and could not be decided by the regular NFA inclusion prover (unsupported syntax or state budget). |
| `PATTERN_NARROWED` | input: breaking; output: compatible | input / output | NFA product-automaton proved the candidate pattern rejects a string accepted by baseline, with an Ajv-certified shortest witness. |
| `PATTERN_WIDENED` | input: compatible; output: breaking | input / output | NFA product-automaton proved the candidate pattern accepts a string rejected by baseline, with an Ajv-certified shortest witness. |
| `UNIQUE_ITEMS_ADDED` | input: breaking; output: compatible | input / output | Candidate now requires `uniqueItems`. |
| `UNIQUE_ITEMS_REMOVED` | input: compatible; output: review | input / output | Candidate no longer requires `uniqueItems`. |
| `CONTAINS_ADDED` | input: breaking; output: compatible | input / output | Candidate adds `contains`. |
| `CONTAINS_REMOVED` | input: compatible; output: review | input / output | Candidate removes `contains`. |
| `UNEVALUATED_ITEMS_CLOSED` | input: breaking; output: compatible | input / output | Candidate sets `unevaluatedItems` to `false`. |

## Objects

| Code | Severity | Direction | Meaning |
| --- | --- | --- | --- |
| `PROPERTY_REMOVED` | breaking if the property was required or the object is closed; otherwise review | input | Input property left the candidate schema. |
| `PROPERTY_NOW_REJECTED` | breaking | input | Optional property is now schema `false` on an open baseline object. |
| `REQUIRED_ADDED` | breaking | input | Property is newly required. |
| `REQUIRED_REMOVED` | compatible | input | Input property changed from required to optional. |
| `OPTIONAL_PROPERTY_ADDED` | compatible | input | Candidate adds an optional input property. |
| `OUTPUT_REQUIRED_REMOVED` | breaking | output | Required output field is gone. |
| `OUTPUT_PROPERTY_REMOVED` | review | output | Optional output field was removed. |
| `OUTPUT_REQUIRED_WEAKENED` | breaking | output | Output field is no longer required. |
| `OUTPUT_REQUIRED_ADDED` | compatible | output | An existing output field changed from optional to required. |
| `OUTPUT_PROPERTY_ADDED` | compatible | output | Candidate adds an output property. |
| `ADDITIONAL_PROPERTIES_CLOSED` | input: breaking; output: review | input / output | Candidate now rejects undeclared properties. |
| `ADDITIONAL_PROPERTIES_OPENED` | compatible | input | Candidate now accepts undeclared properties. |
| `OUTPUT_ADDITIONAL_PROPERTIES_OPENED` | breaking | output | Output `additionalProperties` opened, so the server may emit keys the baseline reader rejected. |
| `ADDITIONAL_PROPERTIES_NARROWED` | input: breaking; output: compatible | input / output | Open extras became a schema. |
| `ADDITIONAL_PROPERTIES_WIDENED` | input: compatible; output: review | input / output | Extra-property schema was removed. |
| `UNEVALUATED_PROPERTIES_CLOSED` | input: breaking; output: review | input / output | Candidate sets `unevaluatedProperties` to `false`. |
| `UNEVALUATED_PROPERTIES_OPENED` | input: compatible; output: breaking | input / output | Candidate no longer closes unevaluated properties. |
| `UNEVALUATED_PROPERTIES_NARROWED` | input: breaking; output: compatible | input / output | Open unevaluated properties became a schema. |
| `DEPENDENT_REQUIRED_ADDED` | breaking | input | A property now requires another property when present. |
| `DEPENDENT_REQUIRED_REMOVED` | compatible | input | A property no longer requires another property when present. |
| `OUTPUT_DEPENDENT_REQUIRED_ADDED` | compatible | output | Output now guarantees a dependent required field. |
| `OUTPUT_DEPENDENT_REQUIRED_REMOVED` | breaking | output | Output no longer guarantees a dependent required field. |
| `DEPENDENT_SCHEMA_ADDED` | input: breaking; output: compatible | input / output | Candidate adds `dependentSchemas`. |
| `DEPENDENT_SCHEMA_REMOVED` | input: compatible; output: review | input / output | Candidate removes `dependentSchemas`. |
| `PATTERN_PROPERTIES_ADDED` | input: breaking; output: compatible | input / output | Candidate adds `patternProperties`. |
| `PATTERN_PROPERTIES_REMOVED` | input: breaking (closed object) / compatible (open object); output: review | input / output | Candidate removes `patternProperties`; breaking with certified key witness when extras are closed. |

On a flat object, `additionalProperties: false` and `unevaluatedProperties: false` are equivalent. The compare does not emit a close finding for that rewrite.

## Composition and unknown keywords

| Code | Severity | Direction | Meaning |
| --- | --- | --- | --- |
| `COMPOSITION_CHANGED` | review | input / output | `anyOf`, `allOf`, `oneOf`, `$ref`, `$dynamicRef`, `if`, `then`, or `else` could not be proven. |
| `ONE_OF_OVERLAP` | breaking | input / output | A value that matched exactly one baseline `oneOf` branch matches zero or several candidate branches. |
| `CONDITIONAL_NARROWED` | breaking | input / output | `if` / `then` / `else` changed and a certified witness distinguishes the schemas. |
| `UNKNOWN_KEYWORD_CHANGED` | review | input / output | A keyword outside the ledger changed. |
| `MCP_HEADER_CHANGED` | review | input | `x-mcp-header` mapping changed. Compared only on input. Tool arguments stay the same; Streamable HTTP header routing may not. |
| `NOT_ADDED` | input: breaking; output: compatible | input / output | Candidate adds a `not` constraint. |
| `NOT_REMOVED` | input: compatible; output: review | input / output | Candidate removes a `not` constraint. |

Annotation keywords that do not affect the verdict when they change inside a schema: `title`, `description`, `examples`, `default`, `$comment`, `$schema`, `$id`, `$anchor`, `$dynamicAnchor`, `deprecated`, `readOnly`, `writeOnly`. A tool-level `description`, `title`, or `icons` still emits the matching tool code. `$defs` and `definitions` are known keywords.

## Host assembly

| Code | Severity | Direction | Meaning |
| --- | --- | --- | --- |
| `HOST_TOOL_DROPPED` | breaking | host | Claude Code assembled name is longer than 128 characters, so the tool is omitted. |
| `HOST_NAME_BUDGET` | review | host | Cursor combined length over 60, or VS Code rewritten name over 64. The assembled catalog keeps the tool. |
| `HOST_NAME_COLLISION` | breaking | host | Two tools rewrite to the same host-visible name. |
| `HOST_SANITIZER_UNPROVEN` | review | host | A named host schema still has `$ref`, `$defs`, or `definitions`. |

## Behavior

| Code | Severity | Direction | Meaning |
| --- | --- | --- | --- |
| `BEHAVIOR_TOOL_MISSING` | breaking | behavior | Allowlisted tool name is not in the captured catalog. |
| `BEHAVIOR_ARGS_UNPROVEN` | review | behavior | A minimal argument object could not be generated from `inputSchema`. |
| `BEHAVIOR_CALL_FAILED` | breaking | behavior | A proven argument object failed `tools/call`, or the result set `isError: true`. |
| `BEHAVIOR_OUTPUT_MISMATCH` | breaking | behavior | `structuredContent` does not satisfy the declared `outputSchema`. |
| `BEHAVIOR_STRUCTURED_CONTENT_MISSING` | breaking | behavior | Tool declares `outputSchema` and a successful call returned no `structuredContent`. |
| `BEHAVIOR_CONTENT_MISSING` | breaking | behavior | Successful call returned no `content` array. |
| `BEHAVIOR_CONTENT_MISMATCH` | review | behavior | A single JSON text `content` entry disagrees with `structuredContent`. |
| `BEHAVIOR_INVALID_ARGS_ACCEPTED` | breaking | behavior | The tool succeeded when a required argument was omitted. |
| `BEHAVIOR_PROCESS_CRASHED` | breaking | behavior | The server process ended during or after `tools/call`. |
