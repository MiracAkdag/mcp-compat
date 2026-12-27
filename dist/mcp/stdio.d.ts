import { type JsonRpcId, type JsonRpcMessage, type JsonRpcNotification, type JsonRpcRequest } from "./jsonrpc.js";
export interface StdioTarget {
    command: string;
    args: string[];
    env?: Record<string, string>;
    cwd?: string;
}
export declare class StdioTransport {
    private readonly child;
    private readonly pending;
    private buffer;
    private stderr;
    private closed;
    private exitError;
    constructor(target: StdioTarget);
    stderrTail(): string | undefined;
    request(message: JsonRpcRequest, timeoutMs: number): Promise<JsonRpcMessage>;
    notify(message: JsonRpcNotification): void;
    close(): Promise<void>;
    private write;
    private onStdout;
    private onLine;
    private answerServerRequest;
    private onStderr;
    private failAll;
}
export declare function nextId(state: {
    n: number;
}): JsonRpcId;
