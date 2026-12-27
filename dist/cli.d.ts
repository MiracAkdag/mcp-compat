#!/usr/bin/env node
export declare function main(argv: string[]): Promise<number>;
/** Resolve cwd files first, then bundled examples/ fixtures from any directory. */
export declare function resolveCatalogPath(path: string): string;
