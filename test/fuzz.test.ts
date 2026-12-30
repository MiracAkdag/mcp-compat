import { describe, expect, it } from "vitest";
import { certifyWitness, createValidator } from "../src/compat/certify.js";
import { detectDialect } from "../src/compat/dialect.js";
import { compareSchema } from "../src/compat/schema.js";
import {
  ADVERSARIAL_CATALOG,
  FAST_REGULAR_PATTERNS,
  FUZZ_SEED,
  INPUT_PAIR_COUNT,
  MIXED_INPUT_PAIRS,
  MIXED_OUTPUT_PAIRS,
  MIXED_PAIR_COUNT,
  OUTPUT_PAIR_COUNT,
  PAIR_COUNT,
  PATTERN_MUTATIONS,
  SAMPLE_ORACLE_NOTE,
  SAMPLES_PER_PAIR,
  adversarialEdgeSamples,
  compileAjv,
  dialectFromSchema,
  formatSummary,
  generateFuzzCampaign,
  generateFuzzPairs,
  grammarSampleInstances,
  mulberry32,
  sampleInstances,
  worstSeverity,
} from "../scripts/fuzz-oracle.mjs";
import type { Finding, Schema } from "../src/types.js";

const YIELD_EVERY_PAIRS = 15;

type AjvHandle = ReturnType<typeof compileAjv>;
type FuzzPair = ReturnType<typeof generateFuzzCampaign>["input"][number];
type DirectionSummary = ReturnType<typeof emptyDirectionStats>;
type CompareSchemaFn = (
  baseline: Schema,
  candidate: Schema,
  direction: "input" | "output",
  tool: string,
  path: string,
  findings: Finding[],
) => void;

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

function emptyDirectionStats() {
  return {
    pairs: 0,
    mixed: 0,
    draft07: 0,
    draft2020: 0,
    compiled: 0,
    skippedCompile: 0,
    ajvConfirmedBreaks: 0,
    falseNegatives: 0,
    decidableMisses: 0,
    reviewFallbacks: 0,
    breakingFindings: 0,
    certifiedFindings: 0,
    uncertifiedFindings: 0,
    falseWitnesses: 0,
    counterexamples: [] as unknown[],
  };
}

function witnessHolds(
  finding: Finding,
  direction: "input" | "output",
  oldAjv: AjvHandle,
  newAjv: AjvHandle,
): boolean {
  const witness = finding.witness;
  if (witness === undefined) return false;
  const oldValid = oldAjv.validate(witness) === true;
  const newValid = newAjv.validate(witness) === true;
  const mode =
    finding.witnessDirection ??
    (direction === "input" ? "input-rejected" : "output-violated");
  if (mode === "output-violated") return newValid === true && oldValid === false;
  return oldValid === true && newValid === false;
}

async function runDirectionOracle(
  pairs: FuzzPair[],
  direction: "input" | "output",
  compareSchemaFn: CompareSchemaFn,
  rng: () => number,
  samplesPerPair: number,
  progress: { processed: number },
) {
  const summary = emptyDirectionStats();
  summary.pairs = pairs.length;

  for (const [index, pair] of pairs.entries()) {
    if (pair.mixed) summary.mixed += 1;
    if (pair.dialect === "draft-07" || pair.candidateDialect === "draft-07") summary.draft07 += 1;
    if (pair.dialect === "draft-2020-12" || pair.candidateDialect === "draft-2020-12") summary.draft2020 += 1;

    const baseline = clone(pair.baseline);
    const candidate = clone(pair.candidate);
    const oldDialect = dialectFromSchema(baseline);
    const newDialect = dialectFromSchema(candidate);
    const oldAjv = compileAjv(baseline, oldDialect);
    const newAjv = compileAjv(candidate, newDialect);
    if (!oldAjv.ok || !newAjv.ok) {
      summary.skippedCompile += 1;
    } else {
      summary.compiled += 1;
      const samples = sampleInstances(rng, samplesPerPair, baseline, candidate);
      let distinguishing: unknown;
      for (const sample of samples) {
        const oldValid = oldAjv.validate(sample) === true;
        const newValid = newAjv.validate(sample) === true;
        const broken =
          direction === "input" ? oldValid && !newValid : newValid && !oldValid;
        if (broken) {
          distinguishing = sample;
          break;
        }
      }

      const findings: Finding[] = [];
      compareSchemaFn(clone(baseline), clone(candidate), direction, "fuzz", "/schema", findings);
      const worst = worstSeverity(findings);
      if (distinguishing !== undefined) {
        summary.ajvConfirmedBreaks += 1;
        if (worst === "compatible") {
          summary.falseNegatives += 1;
          if (summary.counterexamples.length < 8) {
            summary.counterexamples.push({
              index,
              direction,
              mutation: pair.mutation,
              dialect: pair.dialect,
              candidateDialect: pair.candidateDialect,
              mixed: pair.mixed,
              baseline,
              candidate,
              witness: distinguishing,
              findings,
            });
          }
        } else if (pair.decidable && worst !== "breaking") {
          summary.decidableMisses += 1;
          if (summary.counterexamples.length < 8) {
            summary.counterexamples.push({
              index,
              direction,
              mutation: pair.mutation,
              dialect: pair.dialect,
              candidateDialect: pair.candidateDialect,
              mixed: pair.mixed,
              baseline,
              candidate,
              witness: distinguishing,
              worst,
              findings,
            });
          }
        } else if (worst === "review") {
          summary.reviewFallbacks += 1;
        }
      }

      for (const finding of findings) {
        if (finding.severity !== "breaking") continue;
        summary.breakingFindings += 1;
        if (finding.witnessCertified !== true) {
          summary.uncertifiedFindings += 1;
          if (summary.counterexamples.length < 8) {
            summary.counterexamples.push({
              index,
              kind: "uncertified",
              direction,
              mutation: pair.mutation,
              dialect: pair.dialect,
              candidateDialect: pair.candidateDialect,
              mixed: pair.mixed,
              baseline,
              candidate,
              finding,
              oldValid: finding.witness === undefined ? undefined : oldAjv.validate(finding.witness),
              newValid: finding.witness === undefined ? undefined : newAjv.validate(finding.witness),
            });
          }
          continue;
        }
        summary.certifiedFindings += 1;
        if (!witnessHolds(finding, direction, oldAjv, newAjv)) {
          summary.falseWitnesses += 1;
          if (summary.counterexamples.length < 8) {
            summary.counterexamples.push({
              index,
              kind: "witness",
              direction,
              finding,
              oldDialect,
              newDialect,
              oldValid: oldAjv.validate(finding.witness),
              newValid: newAjv.validate(finding.witness),
            });
          }
        }
      }
    }

    progress.processed += 1;
    if (progress.processed % YIELD_EVERY_PAIRS === 0) {
      await yieldToEventLoop();
    }
  }

  return summary;
}

function combineSummaries(input: DirectionSummary, output: DirectionSummary) {
  return {
    input,
    output,
    pairs: input.pairs + output.pairs,
    compiled: input.compiled + output.compiled,
    skippedCompile: input.skippedCompile + output.skippedCompile,
    ajvConfirmedBreaks: input.ajvConfirmedBreaks + output.ajvConfirmedBreaks,
    falseNegatives: input.falseNegatives + output.falseNegatives,
    decidableMisses: input.decidableMisses + output.decidableMisses,
    reviewFallbacks: input.reviewFallbacks + output.reviewFallbacks,
    breakingFindings: input.breakingFindings + output.breakingFindings,
    certifiedFindings: input.certifiedFindings + output.certifiedFindings,
    uncertifiedFindings: input.uncertifiedFindings + output.uncertifiedFindings,
    falseWitnesses: input.falseWitnesses + output.falseWitnesses,
    certifyFailures: input.falseWitnesses + output.falseWitnesses,
    counterexamples: [...input.counterexamples, ...output.counterexamples].slice(0, 12),
  };
}

async function runCampaignDirection(direction: "input" | "output") {
  const campaign = generateFuzzCampaign(FUZZ_SEED, INPUT_PAIR_COUNT, OUTPUT_PAIR_COUNT);
  const rng = mulberry32(FUZZ_SEED ^ 0x9e3779b9);
  const progress = { processed: 0 };
  if (direction === "output") {
    // Consume the same grammar RNG stream the input campaign would have used,
    // so split it-blocks stay equivalent to one joint run.
    for (const pair of campaign.input) {
      sampleInstances(rng, SAMPLES_PER_PAIR, pair.baseline, pair.candidate);
    }
    return runDirectionOracle(campaign.output, "output", compareSchema as CompareSchemaFn, rng, SAMPLES_PER_PAIR, progress);
  }
  return runDirectionOracle(campaign.input, "input", compareSchema as CompareSchemaFn, rng, SAMPLES_PER_PAIR, progress);
}

function assertDirectionClean(summary: DirectionSummary, label: "input" | "output") {
  const minPairs = label === "input" ? INPUT_PAIR_COUNT : OUTPUT_PAIR_COUNT;
  expect(summary.pairs).toBe(minPairs);
  expect(summary.compiled).toBe(minPairs);
  expect(summary.mixed).toBeGreaterThan(0);
  expect(summary.falseNegatives, formatSummary({ [label]: summary, pairs: summary.pairs })).toBe(0);
  expect(summary.falseWitnesses, JSON.stringify(summary.counterexamples, null, 2)).toBe(0);
  expect(summary.decidableMisses, JSON.stringify(summary.counterexamples, null, 2)).toBe(0);
  expect(summary.uncertifiedFindings, JSON.stringify(summary.counterexamples, null, 2)).toBe(0);
}

const campaignState: {
  input?: DirectionSummary;
  output?: DirectionSummary;
} = {};

describe("seeded Ajv differential fuzzer", () => {
  it("is deterministic for seed 0x5eed2026 across input and output campaigns", () => {
    const left = generateFuzzCampaign(FUZZ_SEED);
    const right = generateFuzzCampaign(FUZZ_SEED);
    expect(left).toEqual(right);
    expect(generateFuzzPairs(FUZZ_SEED, 12)).toEqual(generateFuzzPairs(FUZZ_SEED, 12));
    expect(FUZZ_SEED).toBe(0x5eed2026);
    expect(INPUT_PAIR_COUNT).toBe(600);
    expect(OUTPUT_PAIR_COUNT).toBe(400);
    expect(PAIR_COUNT).toBe(1000);
    expect(MIXED_INPUT_PAIRS).toBeGreaterThanOrEqual(12);
    expect(MIXED_OUTPUT_PAIRS).toBeGreaterThanOrEqual(12);
    expect(MIXED_PAIR_COUNT).toBeGreaterThanOrEqual(30);
    expect(SAMPLES_PER_PAIR).toBeGreaterThanOrEqual(50);
    expect(left.input.length).toBe(INPUT_PAIR_COUNT);
    expect(left.output.length).toBe(OUTPUT_PAIR_COUNT);
    expect(left.input.filter((pair) => pair.mixed).length).toBeGreaterThanOrEqual(MIXED_INPUT_PAIRS);
    expect(left.output.filter((pair) => pair.mixed).length).toBeGreaterThanOrEqual(MIXED_OUTPUT_PAIRS);
    expect(left.input.filter((pair) => pair.mixed).length + left.output.filter((pair) => pair.mixed).length).toBeGreaterThanOrEqual(30);
    expect(left.input.some((pair) => pair.dialect === "draft-07")).toBe(true);
    expect(left.input.some((pair) => pair.dialect === "draft-2020-12")).toBe(true);
    expect(left.output.some((pair) => pair.dialect === "draft-07")).toBe(true);
    expect(left.output.some((pair) => pair.dialect === "draft-2020-12")).toBe(true);
    expect(
      left.input.some((pair) => pair.mixed && pair.dialect !== pair.candidateDialect) ||
        left.output.some((pair) => pair.mixed && pair.dialect !== pair.candidateDialect),
    ).toBe(true);
    const mutations = new Set([...left.input, ...left.output].map((pair) => pair.mutation));
    expect(PATTERN_MUTATIONS).toEqual(["narrow-pattern", "widen-pattern", "equiv-pattern", "propertyNames-pattern"]);
    expect(FAST_REGULAR_PATTERNS).toEqual([
      "^[a-z]+$",
      "^[a-z]{3,}$",
      "^[a-z0-9_-]+$",
      "^prodview-[a-z0-9]{13,14}$",
      "^\\d{4}$",
      "^a+$",
      "^aa*$",
    ]);
    for (const mutation of PATTERN_MUTATIONS) {
      expect(mutations.has(mutation), `campaign emits ${mutation}`).toBe(true);
      expect(left.input.some((pair) => pair.mutation === mutation), `input emits ${mutation}`).toBe(true);
      expect(left.output.some((pair) => pair.mutation === mutation), `output emits ${mutation}`).toBe(true);
    }
    const patterned = [...left.input, ...left.output].filter((pair) =>
      (PATTERN_MUTATIONS as readonly string[]).includes(pair.mutation),
    );
    expect(patterned.length).toBeGreaterThanOrEqual(PATTERN_MUTATIONS.length);
    for (const pair of patterned) {
      expect(JSON.stringify([pair.baseline, pair.candidate])).toContain("pattern");
      expect(pair.decidable).toBe(true);
    }
  });

  it("uses independent grammar and adversarial boundary instance generators", () => {
    const rngGrammar = mulberry32(FUZZ_SEED ^ 0x9e3779b9);
    const rngCombined = mulberry32(FUZZ_SEED ^ 0x9e3779b9);
    const schema = {
      $schema: "https://json-schema.org/draft/2020-12/schema",
      type: "object",
      properties: {
        id: { type: "string", minLength: 2, maxLength: 4 },
        name: { type: "string" },
        count: { type: "integer", minimum: 1, maximum: 5 },
      },
      required: ["id"],
      additionalProperties: false,
    };
    const grammar = grammarSampleInstances(rngGrammar, SAMPLES_PER_PAIR, schema);
    const adversarial = adversarialEdgeSamples(schema);
    const combined = sampleInstances(rngCombined, SAMPLES_PER_PAIR, schema);
    const grammarKeys = new Set(grammar.map((value) => JSON.stringify(value)));
    const adversarialKeys = new Set(adversarial.map((value) => JSON.stringify(value)));
    expect(grammar.length).toBeGreaterThan(0);
    expect(adversarial.length).toBeGreaterThan(ADVERSARIAL_CATALOG.length);
    for (const value of ADVERSARIAL_CATALOG) {
      expect(adversarialKeys.has(JSON.stringify(value))).toBe(true);
      expect(combined.some((sample) => JSON.stringify(sample) === JSON.stringify(value))).toBe(true);
    }
    expect(adversarial).toEqual(expect.arrayContaining([0, 1, 2, 4, 5, 6]));
    expect(adversarial.some((value) => value !== null && typeof value === "object" && !Array.isArray(value) && "name" in (value as object) && "id" in (value as object))).toBe(true);
    expect(combined.some((value) => grammarKeys.has(JSON.stringify(value)))).toBe(true);
    expect(combined.some((value) => adversarialKeys.has(JSON.stringify(value)))).toBe(true);
    expect(SAMPLE_ORACLE_NOTE).toBe(
      "Sample-oracle check; does not prove universal JSON Schema containment.",
    );
  });

  it(
    "finds no silent input false negatives against the dual-strategy Ajv oracle",
    async () => {
      void certifyWitness;
      void createValidator;
      void detectDialect;
      const summary = await runCampaignDirection("input");
      campaignState.input = summary;
      console.log(formatSummary({ input: summary, ...summary, pairs: summary.pairs }));
      if (summary.counterexamples.length > 0) {
        console.log(JSON.stringify(summary.counterexamples, null, 2));
      }
      assertDirectionClean(summary, "input");
    },
    180_000,
  );

  it(
    "finds no silent output false negatives against the dual-strategy Ajv oracle",
    async () => {
      const summary = await runCampaignDirection("output");
      campaignState.output = summary;
      console.log(formatSummary({ output: summary, ...summary, pairs: summary.pairs }));
      if (summary.counterexamples.length > 0) {
        console.log(JSON.stringify(summary.counterexamples, null, 2));
      }
      assertDirectionClean(summary, "output");

      const input = campaignState.input ?? (await runCampaignDirection("input"));
      campaignState.input = input;
      const combined = combineSummaries(input, summary);
      const printed = formatSummary(combined);
      console.log(printed);
      if (combined.counterexamples.length > 0) {
        console.log(JSON.stringify(combined.counterexamples, null, 2));
      }

      expect(combined.pairs).toBe(1000);
      expect(combined.input.pairs).toBe(600);
      expect(combined.output.pairs).toBe(400);
      expect(combined.input.mixed + combined.output.mixed).toBeGreaterThanOrEqual(30);
      expect(combined.falseNegatives, printed).toBe(0);
      expect(combined.falseWitnesses, JSON.stringify(combined.counterexamples, null, 2)).toBe(0);
      expect(combined.decidableMisses, JSON.stringify(combined.counterexamples, null, 2)).toBe(0);
      expect(combined.uncertifiedFindings, JSON.stringify(combined.counterexamples, null, 2)).toBe(0);
      expect(printed).toContain("oracle coverage:");
      expect(printed).toContain("observed silent false negatives under sample oracle:");
      expect(printed).toContain("false witnesses:");
      expect(printed).toContain("decidable misses:");
      expect(printed).toContain("witness certification rate: input ");
      expect(printed).toContain(SAMPLE_ORACLE_NOTE);
    },
    180_000,
  );
});
