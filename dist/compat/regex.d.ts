export type RegexContainment = {
    status: "subset";
} | {
    status: "not-subset";
    witness: string;
} | {
    status: "unknown";
    reason: string;
};
/**
 * Returns a shortest string matched by both patterns, null when the patterns are
 * provably disjoint, or undefined when the intersection cannot be decided.
 */
export declare function findCommonPatternMatch(left: string, right: string): string | null | undefined;
/**
 * Decides whether every string matched by `oldPattern` is also matched by `newPattern`.
 * Both patterns use JSON Schema semantics, where a match may occur anywhere in the string.
 */
export declare function checkPatternContainment(oldPattern: string, newPattern: string, options?: {
    maxStates?: number;
}): RegexContainment;
/** Containment restricted to strings whose length lies within the given bounds. */
export declare function checkBoundedPatternContainment(oldPattern: string, newPattern: string, minLength: number, maxLength: number): RegexContainment;
