# Cursor MCP tool renamed

A catalog that was callable on the wire can still fail after a host rewrites names. This page separates what this repository can show from what Cursor staff wrote on the public forum. It does not include a Cursor IDE session recording. This repository has no such artifact.

Two different questions show up:

1. Did `tools/list` drop a name yesterday's caller still uses? `compare` and `check` answer that on the wire catalog.
2. After the documented Cursor name rewrite used by this checker, do two tools assemble to the same name, or does the combined length cross the 60-character budget this checker applies?

## Wire rename (verified in this repository)

Playwright MCP renamed `browser_run_code` to `browser_run_code_unsafe`. That is a wire break. The complete compare output is on [mcp-tool-renamed.md](mcp-tool-renamed.md).

```bash
node dist/cli.js compare corpus/pairs/playwright-mcp@0.0.71.json corpus/pairs/playwright-mcp@0.0.72.json
```

The same check applies to any server whose `tools/list` dropped a name a client already used. Snapshot the catalog the client used yesterday, then check today's server.

## What Cursor staff wrote on the forum

These statements are public staff replies. They are not Cursor product-documentation pages, and this checker did not find the 60-character figure on Cursor product docs.

**Dot rewrite (staff-confirmed).** Dean Rie wrote that dots in tool names get replaced with underscores, so `act.click` becomes `act_click`: [Cursor incorrectly filters out MCP tool names containing dots](https://forum.cursor.com/t/cursor-incorrectly-filters-out-mcp-tool-names-containing-dots-and-hyphens-despite-being-valid-per-mcp-spec/157635). A later staff note on a related thread said a settings warning about dotted names can be cosmetic while the tools still run: [MCP tools with dots in names show "will be filtered" warning](https://forum.cursor.com/t/mcp-tools-with-dots-in-names-show-will-be-filtered-warning-but-are-actually-callable-and-work-correctly/162723). The rewrite and the warning are therefore not the same event.

**60-character combined length (staff-described, not a product-doc citation).** Dean Rie wrote that the combined length of the server name plus the tool name cannot be more than 60 characters, and that the server name is the MCP config key: [Google GWS CLI tool names too long?](https://forum.cursor.com/t/google-gws-cli-tool-names-too-long/153918). Colin later wrote that a tool can still work despite a length warning, that the agent layer truncates long names with a hash suffix, that the MCP spec allows 128, and that Cursor uses a more conservative internal limit: [PostHog MCP Tool Names Too Long](https://forum.cursor.com/t/posthog-mcp-tool-names-too-long/155408).

**Not verified here.** This repository did not reproduce those Cursor sessions. It does not emulate hash truncation, a Cursor prefix, or the current Cursor settings UI. A later Cursor version may use different limits.

## How `host --host cursor` compares assembled names

`host --host cursor` is not a Cursor emulator. For each catalog it:

1. Rewrites `.` in the tool name to `_`.
2. Flags `serverKey.length + rewrittenToolName.length > 60` as `HOST_NAME_BUDGET` (`review`). The tool stays in the assembled catalog. This module does not truncate.
3. Flags two tools that rewrite to the same name as `HOST_NAME_COLLISION` (`breaking`) and omits later tools so `compareTools` sees unique names.
4. If a non-raw host schema still contains `$ref` or `$defs`, emits `HOST_SANITIZER_UNPROVEN` (`review`). Schemas are left unchanged.

It then runs the same directional engine on the two assembled catalogs. Host findings from both sides are concatenated with the compare findings. An identical host finding on both assemblies is reported once. `host` does not emit `LAUNCH_PROFILE_CHANGED`; that code comes from lockfile launch metadata on `compare` / `check`.

Playwright 0.0.71 → 0.0.72 tool names contain no dots, and `playwright` plus those names stays under 60, so the host run reports the same tool and schema breaks as wire `compare`, without the launch-profile review row:

```bash
node dist/cli.js host corpus/pairs/playwright-mcp@0.0.71.json corpus/pairs/playwright-mcp@0.0.72.json --host cursor --server-key playwright
```

```text
mcp-catalog-compat  22 baseline tools, 23 candidate tools
3 breaking, 1 review, 2 compatible

BREAKING TOOL_REMOVED browser_run_code /tools/browser_run_code
  Tool "browser_run_code" is missing from the candidate.
  fix: Keep the old name as an alias, or bump a major version and document the removal.
BREAKING PROPERTY_REMOVED browser_network_requests /tools/browser_network_requests/inputSchema/properties/requestBody
  Property "requestBody" was removed and additionalProperties is false, so callers that still send it are rejected.
  witness (certified): {"static":true,"requestBody":true,"requestHeaders":true}
  proof: witness
BREAKING PROPERTY_REMOVED browser_network_requests /tools/browser_network_requests/inputSchema/properties/requestHeaders
  Property "requestHeaders" was removed and additionalProperties is false, so callers that still send it are rejected.
  witness (certified): {"static":true,"requestBody":true,"requestHeaders":true}
  proof: witness
REVIEW DESCRIPTION_CHANGED browser_network_requests /tools/browser_network_requests/description
  Description of "browser_network_requests" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
COMPATIBLE TOOL_ADDED browser_network_request /tools/browser_network_request
  Tool "browser_network_request" was added.
COMPATIBLE TOOL_ADDED browser_run_code_unsafe /tools/browser_run_code_unsafe
  Tool "browser_run_code_unsafe" was added.
```

A collision after the rewrite is a host finding even when the wire names differ. The following catalogs are a constructed pair, not a captured Cursor session and not a corpus snapshot. Each side lists `files.read` and `files_read`. After the Cursor rewrite both assemble to `files_read`. The live `host --host cursor --server-key fs` run is:

```text
mcp-catalog-compat  1 baseline tools, 1 candidate tools
1 breaking, 0 review, 0 compatible

BREAKING HOST_NAME_COLLISION files.read /tools/files.read
  Tools "files.read", "files_read" assemble to the same host name "files_read". Later tools are omitted from the assembled catalog.
  fix: Rename the colliding tools so each host-visible name is unique after the documented rewrite.
```

The collision is reported once because both the baseline assembly and the candidate assembly produce the same host finding, and `diffHostCatalogFindings` treats that shared finding as one row. Each assembled catalog keeps one tool, which is why the header says 1 baseline tool and 1 candidate tool.

Use `check` for the wire catalog. Use `host --host cursor` when the assembled names are what changed. Profile limits and sources are also in [host.md](host.md).
