import { type SnapshotTarget } from "./snapshot.js";
import type { Finding } from "./types.js";
export interface BehaviorOptions {
    target: SnapshotTarget;
    allowlist: string[];
    /** When omitted, the check is a dry run and no tool is invoked. */
    dryRun?: boolean;
    timeoutMs?: number;
}
export interface BehaviorToolReport {
    name: string;
    argsGenerated: boolean;
    arguments?: Record<string, unknown>;
    called: boolean;
    skipped?: string;
}
export interface BehaviorResult {
    dryRun: boolean;
    protocolVersion: string;
    era: "modern" | "legacy";
    findings: Finding[];
    tools: BehaviorToolReport[];
}
export declare class BehaviorError extends Error {
    constructor(message: string);
}
export declare function runBehaviorCheck(options: BehaviorOptions): Promise<BehaviorResult>;
