#!/usr/bin/env node
export declare function main(argv: string[]): Promise<number>;
/** Resolve cwd files first, then bundled examples/ and corpus/ fixtures from any directory. */
export declare function resolveCatalogPath(path: string): string;
/** Resolve a cwd traces file first, then a bundled examples/<name>.jsonl fixture from any directory. */
export declare function resolveBundledPath(path: string): string;
export declare function isCliEntry(entry?: string | undefined, self?: string): boolean;
