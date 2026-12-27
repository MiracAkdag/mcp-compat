export declare const CLIENT_NAME = "mcp-catalog-compat";
export declare const CLIENT_VERSION = "0.3.4";
export declare const MODERN_PROTOCOL_VERSION = "2026-07-28";
export declare const LEGACY_PROTOCOL_VERSION = "2025-11-25";
export declare const SUPPORTED_PROTOCOL_VERSIONS: readonly ["2026-07-28", "2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
export declare const MODERN_ERROR_CODES: Set<number>;
export declare const UNSUPPORTED_PROTOCOL_VERSION = -32022;
export declare function isModernProtocol(version: string): boolean;
export declare function pickSupportedVersion(versions: string[]): string | undefined;
export declare function clientMeta(protocolVersion: string): Record<string, unknown>;
export declare function readServerInfo(value: unknown): {
    name: string;
    version?: string;
} | undefined;
