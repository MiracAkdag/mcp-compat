# Snapshot format

Baselines are JSON files. `compare` and `check` read a catalog from several shapes. `snapshot` writes a canonical lockfile. Snapshot and lockfile format is public API ([versioning.md](versioning.md)). The lockfile schema is [../schemas/lockfile.v1.schema.json](../schemas/lockfile.v1.schema.json).

## Accepted input shapes

The loader accepts:

1. A lockfile with `"format": "mcp-catalog-compat.lock.v1"` and a `tools` array
2. `{ "tools": [ ... ] }`
3. `{ "result": { "tools": [ ... ] } }` — a JSON-RPC `tools/list` response
4. A bare JSON array of tool objects
5. An older snapshot that stored `tools` plus `protocolVersion`, `era`, and optional `serverInfo`

Each tool must be an object with a non-empty string `name`. Duplicate names are a load error. Extra tool fields are kept. Comparison reads `description`, `title`, `icons`, `inputSchema`, `outputSchema`, `annotations`, `execution`, and `_meta`.

When a file also carries snapshot or lockfile metadata, the loader reads `format`, `protocolVersion`, `era`, `serverInfo`, `capabilities`, `instructions`, `pagination`, `cache`, `launch`, `auth`, and `hash` when those fields are present.

A missing `inputSchema` is treated as `{ "type": "object" }` during comparison.

## Lockfile fields

`snapshot` writes format `mcp-catalog-compat.lock.v1`:

| Field | Required | Meaning |
| --- | --- | --- |
| `format` | yes | `mcp-catalog-compat.lock.v1` |
| `protocolVersion` | yes | Protocol version negotiated for the capture. |
| `era` | yes | `"modern"` for `2026-07-28` discovery, or `"legacy"` for the `initialize` handshake. |
| `serverInfo` | no | `{ "name", "version"? }` when the server provided it. |
| `capabilities` | no | Server capabilities from discover / initialize, when present. |
| `instructions` | no | Server instructions string, when present. |
| `pagination` | yes | `{ "pages": <count>, "complete": true }` after `tools/list` was drained. |
| `cache` | no | `{ "ttlMs"?, "cacheScope"? }` from `tools/list`. |
| `launch` | no | Stdio `command` / redacted `args` / optional `cwd`, or a redacted HTTP `url`. Args pass through `redactArgv`. |
| `auth` | no | Header or environment **names** used for capture. Values are never written. |
| `tools` | yes | Full tool list after pagination drain. Sorted by `name` with `compareCodeUnits` (UTF-16 code units, locale-independent). |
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

The hash covers the catalog identity fields listed above. It does not include `format`, `pagination`, `cache`, `launch`, `auth`, `capabilities`, or `instructions`.

`verifyLockfileHash` recomputes that digest. `compare` and `check` still run the directional engine on `tools`. A mismatch is `LOCKFILE_HASH_MISMATCH` (`review`). `--strict-hash` exits `2` on mismatch. Hash verification is an integrity check. It does not skip comparison.

When both catalogs record `launch`, `auth`, era / protocol version, `capabilities`, `instructions`, or `cache`, a difference emits the matching review finding. Older baselines without those fields stay comparable for the fields they omit.

## Canonical key sort

Lockfiles and in-memory canonical JSON use sorted object keys at every level (`compareCodeUnits`), two-space indent, and a trailing newline. Array order is preserved, except that captured `tools` are sorted by name before write. Enum lists, `required` arrays, and other arrays keep the order the server returned.

## Capture context

`launch` and `auth` exist so two captures can be shown to be comparable when a listing is scoped. Adding optional fields is allowed under [versioning.md](versioning.md). Removing or renaming a documented field is a format change.

Live capture is described in [live-capture.md](live-capture.md).
