export type Severity = "breaking" | "review" | "compatible";
export type Schema = Record<string, unknown> | boolean;
export type SchemaDialect = "draft-2020-12" | "draft-07" | "draft-04" | "unknown";
export type ProofKind = "witness" | "proven" | "heuristic" | "unproven";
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
    /** Concrete JSON payload certified to distinguish baseline vs candidate. */
    witness?: unknown;
    /** True iff an independent Ajv oracle confirmed the witness. */
    witnessCertified?: boolean;
    witnessDirection?: "input-rejected" | "output-violated" | "output-rejected";
    dialect?: SchemaDialect;
    proof?: ProofKind;
    waivedBy?: string;
}
export interface WaiverEntry {
    rule: string;
    tool?: string;
    path?: string;
    owner: string;
    expires: string;
    reason: string;
    adr?: string;
}
export interface WaivedFinding {
    finding: Finding;
    waiver: WaiverEntry;
}
export interface PolicyConfig {
    version: 1;
    failOn?: Severity | "never";
    reportDescriptions?: boolean;
    waivers?: WaiverEntry[];
}
export interface CompareResult {
    findings: Finding[];
    baselineTools: number;
    candidateTools: number;
    waived?: WaivedFinding[];
    expiredWaivers?: WaiverEntry[];
}
export interface CompareOptions {
    /** When true, description-only changes are reported as review. Default true. */
    reportDescriptions?: boolean;
}
export type LedgerStatus = "proven" | "witnessed" | "review" | "annotation" | "excluded";
export type LedgerEntry = {
    name: string;
    domain: "json-schema" | "mcp-tool" | "mcp-catalog";
    dialect?: string;
    status: LedgerStatus;
    note: string;
};
