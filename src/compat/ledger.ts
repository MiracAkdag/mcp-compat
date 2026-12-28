import type { LedgerEntry, Schema } from "../types.js";

const SCHEMA_KEYWORDS: LedgerEntry[] = [
  entry("json-schema", "$schema", "annotation", "Dialect declaration. Detection only; changing the URI does not by itself change the accepted language."),
  entry("json-schema", "$id", "annotation", "Identifier annotation. Compatibility does not depend on retrieval URI."),
  entry("json-schema", "$anchor", "proven", "Plain-name anchors (`#Name`) are resolved by walking the same document for `$anchor` / `$dynamicAnchor` and inlining the target."),
  entry("json-schema", "$dynamicAnchor", "review", "Dynamic anchors are resolved as a static fallback when unique; otherwise COMPOSITION_CHANGED review. Never a silent pass."),
  entry("json-schema", "$ref", "proven", "Same-document refs, including nested JSON Pointers with ~0/~1 and plain-name $anchor fragments, are inlined. Remote or unresolvable refs stay review. Recursive refs stay review for static compare, but a distinguishing witness can still certify a break."),
  entry("json-schema", "$dynamicRef", "review", "Dynamic refs are never inlined as static $ref. Certification uses the original schemas in their own dialects; if Ajv cannot confirm a witness, the change stays review."),
  entry("json-schema", "$defs", "proven", "Definition container. Contents are walked through $ref / $dynamicRef inlining; a defs-only edit is not UNKNOWN_KEYWORD_CHANGED."),
  entry("json-schema", "definitions", "proven", "Draft-07 definition container. Same inlining rules as $defs."),
  entry("json-schema", "$comment", "annotation", "Comment annotation. Ignored for compatibility."),
  entry("json-schema", "$vocabulary", "excluded", "Meta-schema vocabulary declaration. Not used by MCP tool argument or result schemas."),
  entry("json-schema", "title", "annotation", "Schema title annotation."),
  entry("json-schema", "description", "annotation", "Schema description annotation. Tool-level description is a separate catalog rule."),
  entry("json-schema", "default", "annotation", "Default annotation. Callers are not required to send it."),
  entry("json-schema", "deprecated", "annotation", "Deprecation annotation."),
  entry("json-schema", "readOnly", "annotation", "Read-only annotation."),
  entry("json-schema", "writeOnly", "annotation", "Write-only annotation."),
  entry("json-schema", "examples", "annotation", "Examples annotation."),
  entry("json-schema", "type", "witnessed", "Type narrowing is breaking on input. Output uses covariance: number → integer is a stronger guarantee, string → integer is breaking."),
  entry("json-schema", "enum", "witnessed", "Dropped enum values are breaking on input and certified with the removed member. Singleton enum is equivalent to const."),
  entry("json-schema", "const", "witnessed", "Const changes are breaking. const ↔ singleton enum is equivalent in both directions."),
  entry("json-schema", "multipleOf", "witnessed", "A new or stricter multipleOf is breaking on input and certified with a non-multiple."),
  entry("json-schema", "maximum", "witnessed", "Compared together with exclusiveMaximum as one effective upper bound."),
  entry("json-schema", "exclusiveMaximum", "witnessed", "Numeric Draft-07/2020 exclusiveMaximum and Draft-04 boolean exclusiveMaximum both tighten the effective upper bound. For integer schemas, exclusiveMaximum: k is equivalent to maximum: ceil(k)-1."),
  entry("json-schema", "minimum", "witnessed", "Compared together with exclusiveMinimum as one effective lower bound. {exclusiveMinimum:0} → {exclusiveMinimum:0, minimum:10} is breaking."),
  entry("json-schema", "exclusiveMinimum", "witnessed", "Numeric exclusiveMinimum and Draft-04 boolean exclusiveMinimum both participate in the effective lower bound. For integer schemas, exclusiveMinimum: k is equivalent to minimum: floor(k)+1."),
  entry("json-schema", "maxLength", "witnessed", "A lowered maxLength is breaking on input and certified with a string of the failing length."),
  entry("json-schema", "minLength", "witnessed", "A raised minLength is breaking on input. Output minLength increases are a stronger guarantee."),
  entry("json-schema", "pattern", "witnessed", "An added pattern is breaking. A changed pattern in the regular ECMA-262 fragment is decided by a minterm product-automaton inclusion prover: containment is proven, equivalent rewrites are silent, and a loss of coverage is breaking with a shortest Ajv-certified witness. Unsupported constructs (lookaround, backreferences, \\p{}), oversized repetitions, and state-budget overflows remain review."),
  entry("json-schema", "format", "witnessed", "A known input format addition is breaking. Unknown or changed formats stay review. Output format changes stay review."),
  entry("json-schema", "maxItems", "witnessed", "A lowered maxItems is breaking on input."),
  entry("json-schema", "minItems", "witnessed", "A raised minItems is breaking on input."),
  entry("json-schema", "uniqueItems", "witnessed", "uniqueItems: true added on input is breaking and certified with a duplicate-bearing array."),
  entry("json-schema", "contains", "witnessed", "contains / minContains / maxContains changes are compared and certified when a distinguishing array exists."),
  entry("json-schema", "minContains", "witnessed", "When contains is present, omitted minContains defaults to 1. Adding minContains: 1 is equivalent; adding 0 is a widening; only raising the effective minimum is breaking."),
  entry("json-schema", "maxContains", "witnessed", "Lowering maxContains is breaking on input."),
  entry("json-schema", "items", "witnessed", "Schema items, Draft-07 tuple arrays, and 2020-12 rest items are compared. items on a non-array type is ignored."),
  entry("json-schema", "prefixItems", "witnessed", "Draft 2020-12 tuple prefix compared slot by slot against the other side's prefix or rest items."),
  entry("json-schema", "additionalItems", "witnessed", "Draft-07 additionalItems is the tuple rest schema and is compared as such."),
  entry("json-schema", "maxProperties", "witnessed", "A lowered maxProperties is breaking on input."),
  entry("json-schema", "minProperties", "witnessed", "A raised minProperties is breaking on input."),
  entry("json-schema", "required", "witnessed", "Newly required input properties are breaking. Output required fields that disappear or become optional stay breaking."),
  entry("json-schema", "dependentRequired", "witnessed", "Added dependent required pairs are breaking on input; dropped output guarantees are breaking."),
  entry("json-schema", "dependentSchemas", "witnessed", "dependentSchemas are walked when the trigger property is present; unpairable changes stay review or breaking with a witness."),
  entry("json-schema", "properties", "proven", "Property schemas are walked directionally. Newly added optional input properties are compatible unless the property schema is false."),
  entry("json-schema", "patternProperties", "witnessed", "Pattern property schemas are compared. Removing a pattern on a closed object (additionalProperties false/schema or unevaluatedProperties false) is breaking and certified with a synthesized matching key."),
  entry("json-schema", "additionalProperties", "witnessed", "Open → false or open → schema is breaking on input with a certified extra-key witness. false → open on output is not compatible."),
  entry("json-schema", "propertyNames", "witnessed", "propertyNames schemas are walked directionally. Pattern narrowing is certified with the shortest key found by the pattern inclusion prover."),
  entry("json-schema", "unevaluatedProperties", "witnessed", "Open → schema / false is breaking. additionalProperties: false ↔ unevaluatedProperties: false is equivalent on a flat object."),
  entry("json-schema", "unevaluatedItems", "witnessed", "unevaluatedItems is compared like a rest-items constraint after prefix evaluation."),
  entry("json-schema", "allOf", "witnessed", "allOf flattening intersects sibling keywords conservatively (properties/patternProperties via allOf, required/dependentRequired unions, tighter numeric and length bounds). Equivalent rewrites stay compatible."),
  entry("json-schema", "anyOf", "witnessed", "anyOf uses pairwise comparison plus containment. Branch redistribution that accepts the same language is not breaking."),
  entry("json-schema", "oneOf", "witnessed", "oneOf uses exact-one semantics. Overlap after a widened branch is breaking and certified, never treated as anyOf."),
  entry("json-schema", "not", "witnessed", "not inverts the inner comparison. Output strengthening of not is not breaking."),
  entry("json-schema", "if", "witnessed", "if / then / else are walked when if is identical and otherwise witnessed when a trigger value changes branch."),
  entry("json-schema", "then", "witnessed", "then is compared when if is stable, and included in conditional witness synthesis."),
  entry("json-schema", "else", "witnessed", "else is compared when if is stable, and included in conditional witness synthesis."),
  entry("json-schema", "contentEncoding", "review", "Content vocabulary. A change stays review because decoded payload compatibility is not proven."),
  entry("json-schema", "contentMediaType", "review", "Content vocabulary. A change stays review."),
  entry("json-schema", "contentSchema", "review", "Content vocabulary. A change stays review."),
  entry("json-schema", "dependencies", "review", "Draft-04 dependencies are treated as dependentRequired / dependentSchemas when shaped that way; otherwise review."),
  entry("json-schema", "x-mcp-header", "review", "MCP Streamable HTTP header mapping. Flagged only on input as MCP_HEADER_CHANGED review."),
  entry(
    "json-schema",
    "x-fastmcp-wrap-result",
    "review",
    "FastMCP outputSchema extension; changes are reported as review via UNKNOWN_KEYWORD_CHANGED.",
  ),
];

const TOOL_FIELDS: LedgerEntry[] = [
  entry("mcp-tool", "name", "proven", "Tool identity. A missing baseline name is TOOL_REMOVED. Duplicate names in one catalog throw."),
  entry("mcp-tool", "description", "review", "Tool description changes are DESCRIPTION_CHANGED review when reportDescriptions is true."),
  entry("mcp-tool", "title", "review", "Tool title changes are TITLE_CHANGED review."),
  entry("mcp-tool", "inputSchema", "proven", "Compared in the caller / input direction by compareSchema."),
  entry("mcp-tool", "outputSchema", "proven", "Compared in the reader / output direction by compareSchema. Removal is OUTPUT_SCHEMA_REMOVED."),
  entry("mcp-tool", "annotations", "review", "Annotation object changes are ANNOTATIONS_CHANGED review."),
  entry("mcp-tool", "icons", "review", "Icon list changes are ICONS_CHANGED review."),
  entry("mcp-tool", "execution", "proven", "execution.taskSupport is compared. A move to required is TASK_SUPPORT_REQUIRED breaking."),
  entry("mcp-tool", "execution.taskSupport", "proven", "absent / forbidden / optional → required is breaking. forbidden ↔ optional is TASK_SUPPORT_CHANGED review."),
  entry("mcp-tool", "_meta", "review", "Tool _meta changes are TOOL_META_CHANGED review after canonical JSON comparison."),
  entry("mcp-tool", "x-mcp-header", "review", "May also appear on the tool object; schema-level x-mcp-header is the compared form."),
];

const CATALOG_FIELDS: LedgerEntry[] = [
  entry("mcp-catalog", "tools", "proven", "Catalog tool list. compareTools indexes by name and rejects duplicates."),
  entry("mcp-catalog", "ttlMs", "excluded", "Cache metadata on tools/list. Not a caller-argument compatibility field; lockfile records it separately."),
  entry("mcp-catalog", "cacheScope", "excluded", "Cache metadata on tools/list. Outside schema / tool compare."),
  entry("mcp-catalog", "resultType", "excluded", "MCP result discriminator. Capture / protocol concern, not catalog schema compare."),
  entry("mcp-catalog", "capabilities", "excluded", "Server capabilities from initialize / discover. Outside tools/list schema compare."),
  entry("mcp-catalog", "instructions", "review", "Server instructions can change model tool choice. Not yet compared by compareTools; ledgered so the field cannot silently vanish."),
  entry("mcp-catalog", "serverInfo", "excluded", "Server identity recorded on the snapshot / lockfile, not compared as a tool schema."),
  entry("mcp-catalog", "protocolVersion", "excluded", "Protocol era is a capture concern. Dual-era live capture already fails a mixed handshake."),
  entry("mcp-catalog", "nextCursor", "excluded", "Pagination cursor. Capture drains pages; compare operates on the assembled tools array."),
  entry("mcp-catalog", "_meta", "review", "Catalog-level _meta is not a tool schema. Tool-level _meta is TOOL_META_CHANGED."),
  entry("mcp-catalog", "format", "excluded", "Lockfile format marker, not an MCP catalog compatibility field."),
  entry("mcp-catalog", "hash", "excluded", "Lockfile content hash used for integrity verification via verifyLockfileHash / --strict-hash. Hash changes are not schema compatibility findings; the verdict still comes from compareTools."),
  entry("mcp-catalog", "launch", "review", "Launch profile is compared by lockfile compareCaptureContext, not by compareTools."),
  entry("mcp-catalog", "auth", "review", "Auth context names are compared by lockfile compareCaptureContext."),
  entry("mcp-catalog", "era", "excluded", "Capture era recorded on the snapshot."),
  entry("mcp-catalog", "pagination", "excluded", "Capture pagination completeness recorded on the snapshot."),
];

export const COMPLETENESS_LEDGER: readonly LedgerEntry[] = [...SCHEMA_KEYWORDS, ...TOOL_FIELDS, ...CATALOG_FIELDS];

const BY_DOMAIN = new Map<string, LedgerEntry>();
for (const item of COMPLETENESS_LEDGER) {
  BY_DOMAIN.set(`${item.domain}\0${item.name}`, item);
  if (!BY_DOMAIN.has(item.name)) BY_DOMAIN.set(item.name, item);
}

export function getLedgerEntry(name: string, domain?: LedgerEntry["domain"]): LedgerEntry | undefined {
  if (domain) return BY_DOMAIN.get(`${domain}\0${name}`);
  return BY_DOMAIN.get(name);
}

export function getLedgerSummary(): Record<LedgerEntry["status"], number> {
  const summary: Record<LedgerEntry["status"], number> = {
    proven: 0,
    witnessed: 0,
    review: 0,
    annotation: 0,
    excluded: 0,
  };
  for (const item of COMPLETENESS_LEDGER) summary[item.status] += 1;
  return summary;
}

export function findUnledgeredKeywords(schema: Schema): string[] {
  const found = new Set<string>();
  collectKeywords(schema, found);
  return [...found].filter((name) => !getLedgerEntry(name, "json-schema") && !getLedgerEntry(name)).sort();
}

export const LEDGERED_SCHEMA_KEYWORDS: ReadonlySet<string> = new Set(SCHEMA_KEYWORDS.map((item) => item.name));

function collectKeywords(schema: Schema, found: Set<string>): void {
  if (schema === true || schema === false || schema === undefined) return;
  if (Array.isArray(schema)) {
    for (const item of schema) collectKeywords(item as Schema, found);
    return;
  }
  if (!schema || typeof schema !== "object") return;
  const record = schema as Record<string, unknown>;
  for (const [key, value] of Object.entries(record)) {
    found.add(key);
    if (key === "properties" || key === "patternProperties" || key === "$defs" || key === "definitions" || key === "dependentSchemas") {
      if (value && typeof value === "object" && !Array.isArray(value)) {
        for (const child of Object.values(value as Record<string, unknown>)) collectKeywords(child as Schema, found);
      }
      continue;
    }
    if (
      key === "items" ||
      key === "additionalItems" ||
      key === "contains" ||
      key === "propertyNames" ||
      key === "additionalProperties" ||
      key === "unevaluatedProperties" ||
      key === "unevaluatedItems" ||
      key === "not" ||
      key === "if" ||
      key === "then" ||
      key === "else" ||
      key === "contentSchema"
    ) {
      collectKeywords(value as Schema, found);
      continue;
    }
    if (key === "prefixItems" || key === "anyOf" || key === "oneOf" || key === "allOf") {
      collectKeywords(value as Schema, found);
    }
  }
}

function entry(
  domain: LedgerEntry["domain"],
  name: string,
  status: LedgerEntry["status"],
  note: string,
): LedgerEntry {
  return { name, domain, status, note };
}
