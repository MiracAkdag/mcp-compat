export type Severity = "breaking" | "review" | "compatible";
export type Schema = Record<string, unknown> | boolean;
export interface ToolDef {
    name: string;
    description?: string;
    inputSchema?: Schema;
    outputSchema?: Schema;
    annotations?: Record<string, unknown>;
    [key: string]: unknown;
}
export interface Finding {
    severity: Severity;
    code: string;
    tool?: string;
    path: string;
    message: string;
    fix?: string;
}
export interface CompareResult {
    findings: Finding[];
    baselineTools: number;
    candidateTools: number;
}
export interface CompareOptions {
    /** When true, description-only changes are reported as review. Default true. */
    reportDescriptions?: boolean;
}
