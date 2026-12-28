import { describe, expect, it } from "vitest";
import { certifyWitness, createValidator } from "../src/compat/certify.js";
import { detectDialect } from "../src/compat/dialect.js";
import { compareSchema } from "../src/compat/schema.js";
import {
  FUZZ_SEED,
  INPUT_PAIR_COUNT,
  MIXED_INPUT_PAIRS,
  MIXED_OUTPUT_PAIRS,
  OUTPUT_PAIR_COUNT,
  PAIR_COUNT,
  SAMPLES_PER_PAIR,
  compileAjv,
  dialectFromSchema,
  formatSummary,
  generateFuzzCampaign,
  generateFuzzPairs,
  mulberry32,
  sampleInstances,
  worstSeverity,
} from "../scripts/fuzz-oracle.mjs";
import type { Finding, Schema } from "../src/types.js";

const YIELD_EVERY_PAIRS = 20;

type AjvHandle = ReturnType<typeof compileAjv>;
type FuzzPair = ReturnType<typeof generateFuzzCampaign>["input"][number];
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
        if (finding.witnessCertified !== true) continue;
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

async function runDifferentialOracleAsync(options: {
  compareSchema: CompareSchemaFn;
  certifyWitness?: typeof certifyWitness;
  createValidator?: typeof createValidator;
  detectDialect?: typeof detectDialect;
  seed?: number;
  inputPairCount?: number;
  outputPairCount?: number;
  pairCount?: number;
  samplesPerPair?: number;
}) {
  const {
    compareSchema: compareSchemaFn,
    seed = FUZZ_SEED,
    inputPairCount = INPUT_PAIR_COUNT,
    outputPairCount = OUTPUT_PAIR_COUNT,
    pairCount,
    samplesPerPair = SAMPLES_PER_PAIR,
  } = options;
  void options.certifyWitness;
  void options.createValidator;
  void options.detectDialect;
  const campaign = generateFuzzCampaign(
    seed,
    pairCount !== undefined && options.inputPairCount === undefined ? Math.max(pairCount, INPUT_PAIR_COUNT) : inputPairCount,
    outputPairCount,
  );
  const rng = mulberry32(seed ^ 0x9e3779b9);
  const progress = { processed: 0 };
  const input = await runDirectionOracle(campaign.input, "input", compareSchemaFn, rng, samplesPerPair, progress);
  const output = await runDirectionOracle(campaign.output, "output", compareSchemaFn, rng, samplesPerPair, progress);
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
    falseWitnesses: input.falseWitnesses + output.falseWitnesses,
    certifyFailures: input.falseWitnesses + output.falseWitnesses,
    counterexamples: [...input.counterexamples, ...output.counterexamples].slice(0, 12),
  };
}

describe("seeded Ajv differential fuzzer", () => {
  it("is deterministic for seed 0x5eed2026 across input and output campaigns", () => {
    const left = generateFuzzCampaign(FUZZ_SEED);
    const right = generateFuzzCampaign(FUZZ_SEED);
    expect(left).toEqual(right);
    expect(generateFuzzPairs(FUZZ_SEED, 12)).toEqual(generateFuzzPairs(FUZZ_SEED, 12));
    expect(FUZZ_SEED).toBe(0x5eed2026);
    expect(INPUT_PAIR_COUNT).toBeGreaterThanOrEqual(300);
    expect(OUTPUT_PAIR_COUNT).toBeGreaterThanOrEqual(200);
    expect(PAIR_COUNT).toBeGreaterThanOrEqual(500);
    expect(MIXED_INPUT_PAIRS).toBeGreaterThan(0);
    expect(MIXED_OUTPUT_PAIRS).toBeGreaterThan(0);
    expect(SAMPLES_PER_PAIR).toBeGreaterThanOrEqual(50);
    expect(SAMPLES_PER_PAIR).toBeLessThanOrEqual(100);
    expect(left.input.length).toBe(INPUT_PAIR_COUNT);
    expect(left.output.length).toBe(OUTPUT_PAIR_COUNT);
    expect(left.input.filter((pair) => pair.mixed).length).toBeGreaterThanOrEqual(MIXED_INPUT_PAIRS);
    expect(left.output.filter((pair) => pair.mixed).length).toBeGreaterThanOrEqual(MIXED_OUTPUT_PAIRS);
    expect(left.input.some((pair) => pair.dialect === "draft-07")).toBe(true);
    expect(left.input.some((pair) => pair.dialect === "draft-2020-12")).toBe(true);
    expect(left.output.some((pair) => pair.dialect === "draft-07")).toBe(true);
    expect(left.output.some((pair) => pair.dialect === "draft-2020-12")).toBe(true);
  });

  it(
    "finds no silent input or output false negatives against an independent Ajv oracle",
    async () => {
      const summary = await runDifferentialOracleAsync({
        compareSchema: (
          baseline: Schema,
          candidate: Schema,
          direction: "input" | "output",
          tool: string,
          path: string,
          findings: Finding[],
        ) => compareSchema(baseline, candidate, direction, tool, path, findings),
        certifyWitness,
        createValidator,
        detectDialect,
        seed: FUZZ_SEED,
        inputPairCount: INPUT_PAIR_COUNT,
        outputPairCount: OUTPUT_PAIR_COUNT,
        samplesPerPair: SAMPLES_PER_PAIR,
      });

      console.log(formatSummary(summary));
      if (summary.counterexamples.length > 0) {
        console.log(JSON.stringify(summary.counterexamples, null, 2));
      }

      expect(summary.input.pairs).toBeGreaterThanOrEqual(300);
      expect(summary.output.pairs).toBeGreaterThanOrEqual(200);
      expect(summary.input.compiled).toBeGreaterThanOrEqual(300);
      expect(summary.output.compiled).toBeGreaterThanOrEqual(200);
      expect(summary.input.pairs).toBe(INPUT_PAIR_COUNT);
      expect(summary.output.pairs).toBe(OUTPUT_PAIR_COUNT);
      expect(summary.input.mixed).toBeGreaterThan(0);
      expect(summary.output.mixed).toBeGreaterThan(0);
      expect(summary.falseNegatives, formatSummary(summary)).toBe(0);
      expect(summary.falseWitnesses, JSON.stringify(summary.counterexamples, null, 2)).toBe(0);
      expect(summary.input.falseNegatives, formatSummary(summary)).toBe(0);
      expect(summary.output.falseNegatives, formatSummary(summary)).toBe(0);
      expect(summary.input.falseWitnesses, JSON.stringify(summary.input.counterexamples, null, 2)).toBe(0);
      expect(summary.output.falseWitnesses, JSON.stringify(summary.output.counterexamples, null, 2)).toBe(0);
    },
    180_000,
  );
});
