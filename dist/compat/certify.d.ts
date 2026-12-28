import type { Schema, SchemaDialect } from "../types.js";
export type CertifyDirection = "input" | "output";
export type OutputCertifyMode = "output-violated" | "output-rejected";
export type ValidatorHandle = {
    ok: true;
    validate: (value: unknown) => boolean;
} | {
    ok: false;
    reason: string;
};
export declare function createValidator(schema: Schema, dialect?: SchemaDialect): ValidatorHandle;
export declare function isValidAgainst(schema: Schema, value: unknown, dialect?: SchemaDialect): boolean | undefined;
/**
 * Independent Ajv oracle.
 * Input: witness is valid yesterday and rejected today.
 * Output default (`output-violated`): witness is valid today and rejected by yesterday's reader schema.
 * Output `output-rejected`: yesterday's guaranteed shape is no longer produced / no longer valid today.
 */
export declare function certifyWitness(baseline: Schema, candidate: Schema, witness: unknown, direction: CertifyDirection, baselineDialect?: SchemaDialect, candidateDialect?: SchemaDialect, mode?: OutputCertifyMode): boolean;
export declare function validatorsAvailable(baseline: Schema, candidate: Schema, dialect?: SchemaDialect, candidateDialect?: SchemaDialect): boolean;
