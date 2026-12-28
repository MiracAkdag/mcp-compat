import type { Schema, SchemaDialect } from "../types.js";
export interface WitnessOptions {
    direction?: "input" | "output";
    dialect?: SchemaDialect;
    maxSamples?: number;
    rootSchema?: Schema;
    findingCode?: string;
    path?: string;
}
export interface SamplerOptions {
    maxSamples?: number;
    rootSchema?: Schema;
    dialect?: SchemaDialect;
}
export declare function generateCounterexample(baseline: Schema, candidate: Schema, options?: WitnessOptions): unknown | undefined;
export declare function generateCandidatesFromSchema(schema: Schema, options?: SamplerOptions): unknown[];
export declare function generateMinimalValid(schema: Schema, options?: SamplerOptions): unknown | undefined;
export declare function liftWitness(baseline: Schema, candidate: Schema, path: string, localWitness: unknown, dialect?: SchemaDialect, findingCode?: string, direction?: "input" | "output"): unknown;
export declare function extraPropertyWitness(baseline: Schema, candidate: Schema, dialect?: SchemaDialect): Record<string, unknown>;
export declare function findOutputViolatedWitness(baseline: Schema, candidate: Schema, dialect?: SchemaDialect, maxSamples?: number): unknown | undefined;
export declare function synthesizePatternKey(pattern: string, forbiddenPatterns?: string[], forbiddenNames?: string[]): string | undefined;
