# Snapshot format

Baselines are JSON files. `compare` and `check` read a catalog from several shapes. `snapshot` writes a canonical lockfile. Snapshot and lockfile format is public API ([versioning.md](versioning.md)).

## Accepted input shapes

The loader accepts:

1. A lockfile with `"format": "mcp-catalog-compat.lock.v1"` and a `tools` array
2. `{ "tools": [ ... ] }`
3. `{ "result": { "tools": [ ... ] } }` — a JSON-RPC `tools/list` response, with or without the surrounding envelope fields
4. A bare JSON array of tool objects
5. An older snapshot that stored `tools` plus `protocolVersion`, `era`, and optional `serverInfo`

Each tool must be an object with a non-empty string `name`. Duplicate names are a load error. Extra tool fields are kept on the object and ignored by comparison unless a rule reads them (`description`, `title`, `icons`, `inputSchema`, `outputSchema`, `annotations`).

When a file also carries snapshot or lockfile metadata, `compare` and `check` read the `tools` array for the verdict. The loader also reads `format`, `protocolVersion`, `era`, `serverInfo`, `pagination`, `cache`, `launch`, `auth`, and `hash` when those fields are present.

A missing `inputSchema` is treated as `{ "type": "object" }` during comparison.

## Lockfile fields

`snapshot` writes format `mcp-catalog-compat.lock.v1`:

| Field | Required | Meaning |
| --- | --- | --- |
| `format` | yes | `mcp-catalog-compat.lock.v1` |
| `protocolVersion` | yes | Protocol version negotiated for the capture. |
| `era` | yes | `"modern"` for `2026-07-28` discovery, or `"legacy"` for the `initialize` handshake. |
| `serverInfo` | no | `{ "name", "version"? }` when the server provided it. |
| `pagination` | yes | `{ "pages": <count>, "complete": true }` after `tools/list` was drained to the end. An empty-string cursor is a real cursor. A repeated cursor fails the capture. |
| `cache` | no | `{ "ttlMs"?, "cacheScope"? }` from `tools/list` when the server provided them. |
| `launch` | no | How the catalog was captured: stdio `command` / `args` / optional `cwd`, or a redacted HTTP `url`. |
| `auth` | no | Header or environment **names** used for capture. Values are never written. |
| `tools` | yes | Full tool list after pagination drain. Sorted by `name` with `localeCompare`. |
| `hash` | yes | SHA-256 hex digest of the canonical JSON for `protocolVersion`, `era`, optional `serverInfo`, and `tools`. |

Example:

```json
{
  "era": "modern",
  "format": "mcp-catalog-compat.lock.v1",
  "hash": "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
  "pagination": {
    "complete": true,
    "pages": 1
  },
  "protocolVersion": "2026-07-28",
  "serverInfo": {
    "name": "example-server",
    "version": "1.0.0"
  },
  "tools": [
    {
      "name": "search_notes"
    }
  ]
}
```

`tools` in a real file holds the full tool objects from `tools/list`. Live capture is described in [live-capture.md](live-capture.md).

The hash covers the catalog identity fields listed above. It does not include `format`, `pagination`, `cache`, `launch`, or `auth`. `compare` and `check` still run the directional engine on `tools`. Hash equality is a stored fast path; the verdict still comes from that engine.

When a baseline records `launch` or `auth` and the candidate profile differs or is missing, the report adds `LAUNCH_PROFILE_CHANGED` or `AUTH_CONTEXT_CHANGED` as `review`. Older baselines without those fields stay comparable.

## Canonical key sort

Lockfiles and in-memory canonical JSON use sorted object keys at every level, two-space indent, and a trailing newline. Array order is preserved, except that captured `tools` are sorted by name before write. Enum lists, `required` arrays, and other arrays keep the order the server returned.

Sorting keys makes a committed baseline diff cleanly when only key order changed on the wire.

## Capture context

`launch` and `auth` exist so two captures can be shown to be comparable when a listing is scoped. Adding optional fields is allowed under [versioning.md](versioning.md). Removing or renaming a documented field is a format change.
