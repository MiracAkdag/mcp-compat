export interface SpawnTarget {
    command: string;
    args: string[];
}
export declare function resolveExecutable(command: string, platform?: NodeJS.Platform): string;
export declare function resolveSpawn(command: string, args: string[], platform?: NodeJS.Platform): SpawnTarget;
export declare function buildChildEnv(extra: Record<string, string>, source?: NodeJS.ProcessEnv): NodeJS.ProcessEnv;
export declare function redactArgv(args: string[]): string[];
