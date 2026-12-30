/** Project files read without --config, in order. */
export declare const PROJECT_CONFIG_FILES: readonly [".mcp.json", ".cursor/mcp.json", ".vscode/mcp.json"];
export interface ConfiguredServer {
    name: string;
    command?: string;
    args?: string[];
    env?: Record<string, string>;
    cwd?: string;
    url?: string;
    headers?: Record<string, string>;
    /** Set when the entry uses something that cannot be reproduced; such a server is not captured. */
    unsupported?: string;
}
export interface ClientConfig {
    path: string;
    projectDir: string;
    servers: ConfiguredServer[];
}
export declare class ClientConfigError extends Error {
}
export declare function findClientConfig(dir: string): string | undefined;
export declare function loadClientConfig(path: string): ClientConfig;
/**
 * Expand `${VAR}`, `${VAR:-default}`, `${env:VAR}`, `${workspaceFolder}` and `${userHome}`.
 * `onValue` receives each value taken from the environment so callers can keep it out of output.
 */
export declare function expandVariables(text: string, env: Record<string, string | undefined>, projectDir: string, onValue?: (value: string) => void): string;
