import type { CompareResult, PolicyConfig } from "./types.js";
/** Default policy filename convention used by the CLI. */
export declare const DEFAULT_POLICY_FILENAME = "mcp-compat.policy.json";
/** Maximum policy file size: 1 MiB. */
export declare const POLICY_MAX_BYTES: number;
export declare class PolicyError extends Error {
    constructor(message: string);
}
export interface LoadPolicyFileOptions {
    /** When true (the default), refuse policy files that are symbolic links. */
    rejectSymlinks?: boolean;
}
export declare function loadPolicyFile(path: string, options?: LoadPolicyFileOptions): PolicyConfig;
export declare function applyPolicy(result: CompareResult, policy: PolicyConfig, now?: Date): CompareResult;
