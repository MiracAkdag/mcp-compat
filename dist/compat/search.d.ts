/**
 * Last-resort witness search: walk small edits of sampled values and keep the first one the caller's predicate
 * accepts. It knows nothing about schema keywords, so it finds breaks the targeted generators have no rule for.
 */
export interface Vocabulary {
    keys: readonly string[];
    atoms: readonly unknown[];
}
export interface SearchOptions {
    /** Upper bound on values tried. */
    budget?: number;
    vocabulary?: Vocabulary;
}
/** Names, literals and bounds the schemas mention, which fixed samples would never guess. */
export declare function searchVocabulary(schemas: readonly unknown[]): Vocabulary;
export declare function searchWitness(seeds: readonly unknown[], isWitness: (value: unknown) => boolean, isPromising: (value: unknown) => boolean, options?: SearchOptions): unknown | undefined;
