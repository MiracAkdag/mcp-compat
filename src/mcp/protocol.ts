export const CLIENT_NAME = "mcp-catalog-compat";
export const CLIENT_VERSION = "0.4.0";


export const MODERN_PROTOCOL_VERSION = "2026-07-28";
export const LEGACY_PROTOCOL_VERSION = "2025-11-25";

export const SUPPORTED_PROTOCOL_VERSIONS = [
  "2026-07-28",
  "2025-11-25",
  "2025-06-18",
  "2025-03-26",
  "2024-11-05",
] as const;

export const MODERN_ERROR_CODES = new Set([-32020, -32021, -32022]);

export const UNSUPPORTED_PROTOCOL_VERSION = -32022;

export function isModernProtocol(version: string): boolean {
  return version >= MODERN_PROTOCOL_VERSION;
}

export function pickSupportedVersion(versions: string[]): string | undefined {
  for (const version of SUPPORTED_PROTOCOL_VERSIONS) {
    if (versions.includes(version)) return version;
  }
  return undefined;
}

export function clientMeta(protocolVersion: string): Record<string, unknown> {
  return {
    "io.modelcontextprotocol/protocolVersion": protocolVersion,
    "io.modelcontextprotocol/clientInfo": {
      name: CLIENT_NAME,
      version: CLIENT_VERSION,
    },
    "io.modelcontextprotocol/clientCapabilities": {},
  };
}

export function readServerInfo(value: unknown): { name: string; version?: string } | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const record = value as Record<string, unknown>;
  const nested = record["io.modelcontextprotocol/serverInfo"];
  const source =
    nested && typeof nested === "object" && !Array.isArray(nested)
      ? (nested as Record<string, unknown>)
      : record;
  if (typeof source.name !== "string" || source.name.length === 0) return undefined;
  const info: { name: string; version?: string } = { name: source.name };
  if (typeof source.version === "string") info.version = source.version;
  return info;
}
