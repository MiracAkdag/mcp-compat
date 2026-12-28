export type JsonRpcId = string | number;
export interface JsonRpcRequest {
    jsonrpc: "2.0";
    id: JsonRpcId;
    method: string;
    params?: Record<string, unknown>;
}
export interface JsonRpcNotification {
    jsonrpc: "2.0";
    method: string;
    params?: Record<string, unknown>;
}
export interface JsonRpcSuccess {
    jsonrpc: "2.0";
    id: JsonRpcId;
    result: unknown;
}
export interface JsonRpcFailure {
    jsonrpc: "2.0";
    id: JsonRpcId | null;
    error: {
        code: number;
        message: string;
        data?: unknown;
    };
}
export type JsonRpcMessage = JsonRpcRequest | JsonRpcNotification | JsonRpcSuccess | JsonRpcFailure;
export declare function isRecord(value: unknown): value is Record<string, unknown>;
export declare function jsonRpcIdsEqual(left: unknown, right: unknown): boolean;
export declare function parseJsonRpc(value: unknown): JsonRpcMessage;
export declare function isResponse(message: JsonRpcMessage): message is JsonRpcSuccess | JsonRpcFailure;
export declare function isRequest(message: JsonRpcMessage): message is JsonRpcRequest;
export declare function isFailure(message: JsonRpcMessage): message is JsonRpcFailure;
export declare function isSuccess(message: JsonRpcMessage): message is JsonRpcSuccess;
export declare function supportedVersionsFromError(error: JsonRpcFailure["error"]): string[];
