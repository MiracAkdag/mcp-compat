# Finding codes

Every finding from `compare`, `check`, host assembly, and the opt-in `behavior` check carries a stable rule id. CI, issues, and later reports share that vocabulary.

New codes may appear as schema work lands. Ids that already shipped stay stable: the same id keeps the same meaning. A verdict change for an existing id is a minor bump; see [versioning.md](versioning.md).

Directions:

- **catalog** — the tool list itself
- **input** — `inputSchema`, judged from the caller
- **output** — `outputSchema`, judged from the reader
- **input / output** — the same schema rule applied in both directions; severity may differ
- **tool** — title, description, icons, or annotations on a named tool
- **host** — the catalog a named client presents after rewrite and name budgets
- **behavior** — a live allowlisted `tools/call`, separate from schema compare

Default CI fails on `breaking`. `review` fails only with `--fail-on review`. See [compatibility.md](compatibility.md) for the directional model.

## Catalog and tool metadata

| Code | Severity | Direction | Meaning |
| --- | --- | --- | --- |
| `TOOL_REMOVED` | breaking | catalog | Baseline tool name is missing from the candidate. A rename is a remove plus an add. |
| `TOOL_ADDED` | compatible | catalog | Candidate lists a tool the baseline did not. |
| `OUTPUT_SCHEMA_REMOVED` | breaking | output | Baseline declared `outputSchema`; the candidate does not. |
| `OUTPUT_SCHEMA_ADDED` | review | output | Candidate now declares `outputSchema`. Clients that validate `structuredContent` may reject older result shapes. |
| `DESCRIPTION_CHANGED` | review | tool | Tool description text changed. Models choose tools from this text. Omitted with `--ignore-descriptions`. |
| `TITLE_CHANGED` | review | tool | Tool `title` changed. Hosts and models may present this label to the caller. |
| `ICONS_CHANGED` | review | tool | Tool `icons` JSON changed. Hosts may present different artwork. |
| `ANNOTATIONS_CHANGED` | review | tool | Tool `annotations` JSON changed, including `readOnlyHint` and similar host hints. |
| `LAUNCH_PROFILE_CHANGED` | review | catalog | The baseline records a launch profile and the candidate profile differs or is missing. |
| `AUTH_CONTEXT_CHANGED` | review | catalog | The baseline records auth context names and the candidate names differ or are missing. Values are not stored. |

## Schema shape

| Code | Severity | Direction | Meaning |
| --- | --- | --- | --- |
| `SCHEMA_NOW_REJECTS_ALL` | breaking | input / output | Candidate schema is `false` and the baseline was not. Every value is now rejected. |
| `SCHEMA_NOW_ACCEPTS_VALUES` | input: compatible; output: breaking | input / output | Baseline was `false` and the candidate is not. Callers gain accepted values; readers lose the old reject-all guarantee. |
| `SCHEMA_NARROWED_FROM_TRUE` | breaking | input / output | Baseline was `true` (accept everything). Candidate adds constraints. |
| `SCHEMA_WIDENED_TO_TRUE` | input: compatible; output: review | input / output | Candidate is `true`. Callers can still send old values. Readers may see a type the baseline schema did not allow. |

## Type, enum, const, and format

| Code | Severity | Direction | Meaning |
| --- | --- | --- | --- |
| `TYPE_ADDED` | breaking | input / output | Baseline had no `type`; candidate now requires one. |
| `TYPE_REMOVED` | input: compatible; output: review | input / output | Candidate no longer declares `type`. |
| `TYPE_NARROWED` | breaking | input / output | Candidate no longer accepts a type the baseline accepted. `number` → `integer` is narrowing. `integer` is covered by `number`. |
| `TYPE_WIDENED` | input: compatible; output: review | input / output | Candidate also accepts a type the baseline did not. `integer` → `number` is widening. |
| `ENUM_ADDED` | breaking | input / output | Candidate now restricts values to an `enum`. |
| `ENUM_REMOVED` | input: compatible; output: review | input / output | Candidate no longer restricts values to the previous `enum`. |
| `ENUM_NARROWED` | breaking | input / output | Candidate `enum` drops a previously listed value. |
| `ENUM_WIDENED` | input: compatible; output: review | input / output | Candidate `enum` adds values and drops none. |
| `CONST_ADDED` | breaking | input / output | Candidate now requires a `const` value. |
| `CONST_REMOVED` | input: compatible; output: review | input / output | Candidate no longer requires the previous `const`. |
| `CONST_CHANGED` | breaking | input / output | `const` value changed. |
| `FORMAT_ADDED` | input: breaking for a known format, review for an unknown format; output: review | input / output | Candidate adds `format`. Known input formats are treated as stricter than an unconstrained value. |
| `FORMAT_REMOVED` | input: compatible; output: review | input / output | Candidate removes `format`. |
| `FORMAT_CHANGED` | review | input / output | `format` string changed. Containment between formats is not proven. |

Known string formats: `date-time`, `date`, `time`, `duration`, `email`, `idn-email`, `hostname`, `idn-hostname`, `ipv4`, `ipv6`, `uri`, `uri-reference`, `iri`, `iri-reference`, `uuid`, `uri-template`, `json-pointer`, `relative-json-pointer`, `regex`.

## Numeric, length, and pattern bounds

`minimum` / `exclusiveMinimum` and `maximum` / `exclusiveMaximum` are compared as one bound. Inclusive → exclusive at the same number is a tighten.

| Code | Severity | Direction | Meaning |
| --- | --- | --- | --- |
| `MINIMUM_ADDED` | breaking | input / output | Candidate adds a lower bound. |
| `MINIMUM_REMOVED` | input: compatible; output: review | input / output | Candidate removes the previous lower bound. |
| `MINIMUM_RAISED` | breaking | input / output | Lower bound moved up, or became exclusive at the same number. |
| `MINIMUM_LOWERED` | input: compatible; output: review | input / output | Lower bound moved down, or became inclusive at the same number. |
| `MAXIMUM_ADDED` | breaking | input / output | Candidate adds an upper bound. |
| `MAXIMUM_REMOVED` | input: compatible; output: review | input / output | Candidate removes the previous upper bound. |
| `MAXIMUM_LOWERED` | breaking | input / output | Upper bound moved down, or became exclusive at the same number. |
| `MAXIMUM_RAISED` | input: compatible; output: review | input / output | Upper bound moved up, or became inclusive at the same number. |
| `MIN_LENGTH_ADDED` | breaking | input / output | Candidate adds `minLength`. |
| `MIN_LENGTH_REMOVED` | input: compatible; output: review | input / output | Candidate removes `minLength`. |
| `MIN_LENGTH_NARROWED` | breaking | input / output | `minLength` increased. |
| `MIN_LENGTH_WIDENED` | input: compatible; output: review | input / output | `minLength` decreased. |
| `MAX_LENGTH_ADDED` | breaking | input / output | Candidate adds `maxLength`. |
| `MAX_LENGTH_REMOVED` | input: compatible; output: review | input / output | Candidate removes `maxLength`. |
| `MAX_LENGTH_NARROWED` | breaking | input / output | `maxLength` decreased. |
| `MAX_LENGTH_WIDENED` | input: compatible; output: review | input / output | `maxLength` increased. |
| `MIN_ITEMS_ADDED` | breaking | input / output | Candidate adds `minItems`. |
| `MIN_ITEMS_REMOVED` | input: compatible; output: review | input / output | Candidate removes `minItems`. |
| `MIN_ITEMS_NARROWED` | breaking | input / output | `minItems` increased. |
| `MIN_ITEMS_WIDENED` | input: compatible; output: review | input / output | `minItems` decreased. |
| `MAX_ITEMS_ADDED` | breaking | input / output | Candidate adds `maxItems`. |
| `MAX_ITEMS_REMOVED` | input: compatible; output: review | input / output | Candidate removes `maxItems`. |
| `MAX_ITEMS_NARROWED` | breaking | input / output | `maxItems` decreased. |
| `MAX_ITEMS_WIDENED` | input: compatible; output: review | input / output | `maxItems` increased. |
| `PATTERN_ADDED` | breaking | input / output | Candidate adds a `pattern`. |
| `PATTERN_REMOVED` | input: compatible; output: review | input / output | Candidate removes the previous `pattern`. |
| `PATTERN_CHANGED` | review | input / output | `pattern` string changed. Regex-language containment is out of scope. |

## Objects

| Code | Severity | Direction | Meaning |
| --- | --- | --- | --- |
| `PROPERTY_REMOVED` | breaking if the property was required or `additionalProperties` is `false`; otherwise review | input | Input property left the candidate schema. Callers may still send it. |
| `REQUIRED_ADDED` | breaking | input | Property is newly required, either added as required or changed from optional to required. |
| `REQUIRED_REMOVED` | compatible | input | Input property changed from required to optional. |
| `OPTIONAL_PROPERTY_ADDED` | compatible | input | Candidate adds an optional input property. |
| `OUTPUT_REQUIRED_REMOVED` | breaking | output | Required output field is gone. |
| `OUTPUT_PROPERTY_REMOVED` | review | output | Optional output field was removed. |
| `OUTPUT_REQUIRED_WEAKENED` | breaking | output | Output field is no longer required. |
| `OUTPUT_REQUIRED_ADDED` | compatible | output | An existing output field changed from optional to required. |
| `OUTPUT_PROPERTY_ADDED` | compatible | output | Candidate adds an output property. A newly added required output field uses this code. |
| `ADDITIONAL_PROPERTIES_CLOSED` | input: breaking; output: review | input / output | Candidate sets `additionalProperties` to `false`. Callers that send undeclared keys are rejected. |
| `ADDITIONAL_PROPERTIES_OPENED` | compatible | input / output | Candidate no longer sets `additionalProperties` to `false`. |

A newly added property’s own schema is not walked; the add is reported once. Array `items` are compared, treating a missing `items` as `true`.

## Composition and unknown keywords

Same-document `$ref` values that point at `#/$defs/Name` or `#/definitions/Name` are inlined before the other schema rules run. Recursive, remote, or otherwise unresolvable refs stay `COMPOSITION_CHANGED`.

`anyOf`, `allOf`, and `oneOf` are compared pairwise when both sides have the same number of branches. Branches are sorted by canonical JSON first. A missing list, a different branch count, or a non-schema branch is `COMPOSITION_CHANGED`. `not` compares the inner schemas in reverse. `propertyNames`, `prefixItems`, `dependentRequired`, and `unevaluatedProperties` use the directional schema rules.

| Code | Severity | Direction | Meaning |
| --- | --- | --- | --- |
| `COMPOSITION_CHANGED` | review | input / output | `anyOf`, `allOf`, `oneOf`, `$ref`, `if`, `then`, or `else` could not be proven. Includes uninlinable refs and unpaired composition. |
| `UNKNOWN_KEYWORD_CHANGED` | review | input / output | A keyword outside the compatibility subset changed. |
| `MCP_HEADER_CHANGED` | review | input | `x-mcp-header` mapping changed. Tool arguments stay the same; Streamable HTTP header routing may not. |
| `NOT_ADDED` | breaking | input / output | Candidate adds a `not` constraint. |
| `NOT_REMOVED` | input: compatible; output: review | input / output | Candidate removes a `not` constraint. |
| `DEPENDENT_REQUIRED_ADDED` | breaking | input | A property now requires another property when present. |
| `DEPENDENT_REQUIRED_REMOVED` | compatible | input | A property no longer requires another property when present. |
| `OUTPUT_DEPENDENT_REQUIRED_ADDED` | compatible | output | Output now guarantees a dependent required field. |
| `OUTPUT_DEPENDENT_REQUIRED_REMOVED` | breaking | output | Output no longer guarantees a dependent required field. |
| `UNEVALUATED_PROPERTIES_CLOSED` | input: breaking; output: review | input / output | Candidate sets `unevaluatedProperties` to `false`. |
| `UNEVALUATED_PROPERTIES_OPENED` | input: compatible; output: review | input / output | Candidate no longer sets `unevaluatedProperties` to `false`. |

Annotation keywords that do not affect the verdict when they change: `title`, `description`, `examples`, `default`, `$comment`, `$schema`, `$id`, `deprecated`, `readOnly`, `writeOnly`. These apply inside a JSON Schema. A tool-level `description`, `title`, or `icons` still emits the matching tool code. `$defs` and `definitions` are known keywords; a `$defs`-only edit is not `UNKNOWN_KEYWORD_CHANGED`.

## Host assembly

These codes come from assembling a catalog for a named host. They are not schema-compare findings.

| Code | Severity | Direction | Meaning |
| --- | --- | --- | --- |
| `HOST_TOOL_DROPPED` | breaking | host | Claude Code assembled name is longer than 128 characters, so the tool is omitted. |
| `HOST_NAME_BUDGET` | review | host | Cursor combined server key plus tool name is over 60 characters, or a VS Code rewritten name is over 64 characters. The assembled catalog keeps the tool. |
| `HOST_NAME_COLLISION` | breaking | host | Two tools rewrite to the same host-visible name. Later tools are omitted. |
| `HOST_SANITIZER_UNPROVEN` | review | host | A named host schema still has `$ref` or `$defs`. This checker does not rewrite schemas and cannot prove whether the host strips those keywords. |

## Behavior

These codes come from the opt-in `behavior` check. Dry-run does not call tools. Live checks run only for an explicit allowlist. See [behavior.md](behavior.md).

| Code | Severity | Direction | Meaning |
| --- | --- | --- | --- |
| `BEHAVIOR_TOOL_MISSING` | breaking | behavior | Allowlisted tool name is not in the captured catalog. |
| `BEHAVIOR_ARGS_UNPROVEN` | review | behavior | A minimal argument object could not be generated from `inputSchema`. |
| `BEHAVIOR_CALL_FAILED` | breaking | behavior | A proven argument object failed `tools/call`, or the result set `isError: true`. |
| `BEHAVIOR_OUTPUT_MISMATCH` | breaking | behavior | `structuredContent` does not satisfy the declared `outputSchema`. |
| `BEHAVIOR_INVALID_ARGS_ACCEPTED` | breaking | behavior | The tool succeeded when a required argument was omitted. |
| `BEHAVIOR_PROCESS_CRASHED` | breaking | behavior | The server process ended during or after `tools/call`. |
