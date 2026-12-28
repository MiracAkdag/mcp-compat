import type { LedgerEntry, Schema } from "../types.js";
export declare const COMPLETENESS_LEDGER: readonly LedgerEntry[];
export declare function getLedgerEntry(name: string, domain?: LedgerEntry["domain"]): LedgerEntry | undefined;
export declare function getLedgerSummary(): Record<LedgerEntry["status"], number>;
export declare function findUnledgeredKeywords(schema: Schema): string[];
export declare const LEDGERED_SCHEMA_KEYWORDS: ReadonlySet<string>;
