export declare class CaptureError extends Error {
    readonly stderrTail: string | undefined;
    constructor(message: string, stderrTail?: string);
}
export declare const STDIO_STDOUT_LIMIT_BYTES = 1048576;
export declare const HTTP_BODY_LIMIT_BYTES = 2097152;
