# AWS Marketplace regex break caught live

On 2026-12-28, the first live run of the [corpus drift observatory](../.github/workflows/corpus-drift.yml) caught a breaking `pattern` change on AWS Marketplace's official public HTTP MCP server. Three tools narrowed the strings they accept in `solution_ids`. `mcp-catalog-compat` proved the narrowing, reported `PATTERN_NARROWED`, and exited `1`.

| | |
| --- | --- |
| Server | `https://marketplace-mcp.us-east-1.api.aws/mcp` |
| Baseline | [`corpus/http-aws-marketplace.json`](../corpus/http-aws-marketplace.json), captured `2026-12-28T00:17Z` |
| Drift detected | `2026-12-28T11:54Z` |
| Drift run | [GitHub Actions run 52289468353](https://github.com/MiracAkdag/mcp-compat/actions/runs/52289468353) |
| Drift run result | 7 servers unchanged, AWS Marketplace `BREAKING`, job exit `1` |

## What changed

The same input constraint changed on three tools:

- `get_aws_marketplace_related_solutions`
- `get_aws_marketplace_solution`
- `research_aws_marketplace_solution`

Path on each tool: `/tools/<tool>/inputSchema/properties/solution_ids/items`

| | `pattern` | Length bounds |
| --- | --- | --- |
| `2026-12-28T00:17Z` baseline | `^[a-zA-Z0-9_-]+$` | `minLength: 1`, `maxLength: 256` |
| `2026-12-28T11:54Z` live server | `^prodview-[a-z0-9]{13,14}$` | removed |

The new pattern requires the literal prefix `prodview-` followed by 13 or 14 lowercase letters or digits. Values the old schema accepted, such as uppercase IDs or shorter suffixes, are now rejected. The baseline tool descriptions themselves used `prodview-abc123` as an example ID, which the new pattern rejects.

The shortest Ajv-certified witness is `{"solution_ids":["a"]}`. The baseline schema accepts that call and the live schema rejects it.

The report also contains 3 `DESCRIPTION_CHANGED` findings (`review`) on the same tools and 6 `MIN_LENGTH_REMOVED` / `MAX_LENGTH_REMOVED` findings (`compatible`).

## Why this matters

A heuristic `tools/list` differ sees two different regex strings and cannot tell whether the new one is stricter. `mcp-catalog-compat` `v0.6.0` behaved that way: it reported every changed pattern as `PATTERN_CHANGED` (`review`), so this change would have exited `0` under default CI. The regex inclusion prover added in `v0.7.0` decides containment and fails the check.

## Recorded output

The drift run's `corpus-drift` artifact recorded the three `PATTERN_NARROWED` findings, the same witness, and 3 review findings at `2026-12-28T11:54Z`. The full CLI output below is a reproduction of that check against the live server at `2026-12-28T12:01Z`. Exit code: `1`.

```bash
node dist/cli.js check corpus/http-aws-marketplace.json --http https://marketplace-mcp.us-east-1.api.aws/mcp --timeout 20000
```

```text
mcp-catalog-compat  6 baseline tools, 6 candidate tools
3 breaking, 3 review, 6 compatible

BREAKING PATTERN_NARROWED get_aws_marketplace_related_solutions /tools/get_aws_marketplace_related_solutions/inputSchema/properties/solution_ids/items
  Pattern ^prodview-[a-z0-9]{13,14}$ rejects "a", which ^[a-zA-Z0-9_-]+$ accepted.
  witness (certified): {"solution_ids":["a"]}
  proof: witness
BREAKING PATTERN_NARROWED get_aws_marketplace_solution /tools/get_aws_marketplace_solution/inputSchema/properties/solution_ids/items
  Pattern ^prodview-[a-z0-9]{13,14}$ rejects "a", which ^[a-zA-Z0-9_-]+$ accepted.
  witness (certified): {"solution_ids":["a"]}
  proof: witness
BREAKING PATTERN_NARROWED research_aws_marketplace_solution /tools/research_aws_marketplace_solution/inputSchema/properties/solution_ids/items
  Pattern ^prodview-[a-z0-9]{13,14}$ rejects "a", which ^[a-zA-Z0-9_-]+$ accepted.
  witness (certified): {"solution_ids":["a"]}
  proof: witness
REVIEW DESCRIPTION_CHANGED get_aws_marketplace_related_solutions /tools/get_aws_marketplace_related_solutions/description
  Description of "get_aws_marketplace_related_solutions" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW DESCRIPTION_CHANGED get_aws_marketplace_solution /tools/get_aws_marketplace_solution/description
  Description of "get_aws_marketplace_solution" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
REVIEW DESCRIPTION_CHANGED research_aws_marketplace_solution /tools/research_aws_marketplace_solution/description
  Description of "research_aws_marketplace_solution" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.
COMPATIBLE MIN_LENGTH_REMOVED get_aws_marketplace_related_solutions /tools/get_aws_marketplace_related_solutions/inputSchema/properties/solution_ids/items
  Candidate removes minLength.
  proof: proven
COMPATIBLE MAX_LENGTH_REMOVED get_aws_marketplace_related_solutions /tools/get_aws_marketplace_related_solutions/inputSchema/properties/solution_ids/items
  Candidate removes maxLength.
  proof: proven
COMPATIBLE MIN_LENGTH_REMOVED get_aws_marketplace_solution /tools/get_aws_marketplace_solution/inputSchema/properties/solution_ids/items
  Candidate removes minLength.
  proof: proven
COMPATIBLE MAX_LENGTH_REMOVED get_aws_marketplace_solution /tools/get_aws_marketplace_solution/inputSchema/properties/solution_ids/items
  Candidate removes maxLength.
  proof: proven
COMPATIBLE MIN_LENGTH_REMOVED research_aws_marketplace_solution /tools/research_aws_marketplace_solution/inputSchema/properties/solution_ids/items
  Candidate removes minLength.
  proof: proven
COMPATIBLE MAX_LENGTH_REMOVED research_aws_marketplace_solution /tools/research_aws_marketplace_solution/inputSchema/properties/solution_ids/items
  Candidate removes maxLength.
  proof: proven
```

## How the regex prover caught it

[`src/compat/regex.ts`](../src/compat/regex.ts) asks whether every string matched by the old pattern is also matched by the new one.

1. **Parse.** Both patterns are parsed as regular ECMA-262 expressions: literals, character classes, `.`, anchors, groups, alternation, and quantifiers.
2. **Compile to NFAs.** Each pattern becomes a Thompson NFA. The automaton follows JSON Schema semantics, where a pattern may match anywhere in the string unless `^` and `$` anchor it.
3. **Split the alphabet into minterms.** The character sets of both patterns are intersected into disjoint groups. Every character in a group behaves identically in both automata, so the search tries one representative per group. Lowercase letters are preferred, which is why the witness uses `a`.
4. **Search the product automaton.** A breadth-first search advances both automata one minterm at a time and stops at the first state where the old pattern accepts and the new pattern rejects. Because the search is breadth-first, the first result is a shortest counterexample. Here that is `"a"`: the old pattern accepts one letter, and the new pattern cannot match anything that does not begin with `prodview-`.
5. **Confirm and certify.** The JavaScript `RegExp` engine confirms the counterexample. The checker then places it inside a full argument object, `{"solution_ids":["a"]}`, and an independent Ajv oracle confirms that the baseline schema accepts it and the candidate schema rejects it. The finding is printed with `witness (certified)` and `proof: witness`.

If the search exhausts the product automaton without a counterexample, containment is proven. The checker then runs the reverse direction. Mutual containment is an equivalent rewrite and produces no finding. A wider input pattern is `PATTERN_WIDENED` (`compatible`). Output schemas use the reverse direction: a tighter output pattern is `compatible`, and a wider one is `breaking` with a certified witness.

Unsupported constructs such as lookaround, backreferences, and `\p{}`, oversized repetitions, and searches that exceed the state budget stay `PATTERN_CHANGED` (`review`).

## Reproduce it

`corpus/http-aws-marketplace.json` is kept as the frozen morning baseline. The drift job never rewrites it. From any directory:

```bash
npx --yes --package=github:MiracAkdag/mcp-compat#v0.7.0 mcp-catalog-compat check corpus/http-aws-marketplace.json --http https://marketplace-mcp.us-east-1.api.aws/mcp --timeout 20000
```

The live server can change again, so a later run may report different findings.

See [ci.md](ci.md) for running the same check against a third-party server you consume.
