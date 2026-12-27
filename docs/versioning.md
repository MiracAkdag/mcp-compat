# Versioning

Users pin tools they can trust. Before 1.0, the rules below are the public contract.

## Rule ids

Rule ids are stable. An id that has shipped keeps its name and its meaning. New ids may appear as schema work lands; [rules.md](rules.md) lists every current code.

Renaming a shipped id, reusing an id for a different change, or dropping a shipped id is a breaking change to this tool’s public contract.

## Verdict changes

A verdict change is a minor bump. That includes a finding that used to be `compatible` becoming `review` or `breaking`, `review` becoming `breaking`, and the reverse: a `breaking` finding becoming `review` or `compatible`.

Patch releases may fix a false report so the engine matches the published rule. They may add a new id. They do not silently change what a shipped id means for the same catalog pair.

## Snapshot and lockfile format

Snapshot and lockfile format is public API. Field names, accepted input shapes, and canonical serialization documented in [snapshot-format.md](snapshot-format.md) stay readable across a minor release. Adding optional fields is allowed. Removing or renaming a field that loaders or baselines already use is a format change and takes at least a minor bump before 1.0. After 1.0 it does not break inside a major.

A lockfile is a contract artifact. Hash equality is a fast path. The verdict still comes from the directional engine.

## `--fail-on` defaults

`--fail-on` defaults do not change in a patch. Today the default is `breaking`: exit `1` when any finding is `breaking`, and `review` findings do not fail CI unless `--fail-on review` is set. `--fail-on never` reports findings and still exits `0`.

Changing the default fail level, the meaning of `breaking` / `review` / `never`, or the exit-code mapping (`0` pass, `1` findings at the fail level, `2` could not run) is not a patch.

## CLI flags

Before 1.0, CLI flags may still move. After 1.0 they do not break inside a major.
