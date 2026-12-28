/** Default git-blob size cap: 20 MiB. */
export declare const GIT_MAX_BYTES: number;
export declare class GitRefError extends Error {
    constructor(message: string);
}
export interface ReadFileFromGitRefOptions {
    cwd?: string;
    defaultPath?: string;
    maxBytes?: number;
}
export declare function parseAgainstSpec(spec: string, defaultPath?: string): {
    ref: string;
    path: string;
};
export declare function readFileFromGitRef(spec: string, options?: ReadFileFromGitRefOptions): {
    ref: string;
    path: string;
    content: string;
    commitSha: string;
};
