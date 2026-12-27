# ADR 0002: Dual-era live capture

## Context

A saved `tools/list` file is enough to develop the compatibility engine. It is not enough for CI. The catalog has to come from the server a host would actually start.

The protocol changed in `2026-07-28`: discovery is per request, Streamable HTTP sessions disappeared, and `tools/list` gained cache fields. Handshake-based servers did not vanish on that date. A capture client that only speaks one era will miss half the ecosystem.

## Decision

Live capture is a small MCP client with one job: return the full tool list.

- Probe the server's era with the transport-specific rules in the spec.
- Follow pagination to the end.
- Shut the stdio process down by closing stdin, then kill if it stays up.
- Pass the resulting tools to `compareTools`. Live mode does not invent a second definition of breaking.

The official SDK is not a dependency. Catalog capture needs framing, era detection, and pagination, not a web framework or a schema validator.

## Consequences

- `snapshot` can write the baseline that `check` later defends.
- Auth failures stay failures. They are not treated as a cue to retry the old handshake.
- Tool invocation stays out of this milestone. Calling tools is a later, opt-in behavior check.
