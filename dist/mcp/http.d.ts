import { type JsonRpcMessage, type JsonRpcNotification, type JsonRpcRequest } from "./jsonrpc.js";
export interface HttpTarget {
    url: string;
    headers?: Record<string, string>;
}
export interface HttpExchange {
    status: number;
    message: JsonRpcMessage | undefined;
    sessionId: string | undefined;
    bodyText: string;
}
export declare function postHttp(target: HttpTarget, body: JsonRpcRequest | JsonRpcNotification, headers: Record<string, string>, timeoutMs: number): Promise<HttpExchange>;
export declare function deleteSession(target: HttpTarget, sessionId: string, protocolVersion: string, timeoutMs: number): Promise<void>;
export declare function isModernHttpError(exchange: HttpExchange): boolean;
export declare function shouldFallbackToLegacy(exchange: HttpExchange): boolean;
export declare function assertHttpUrl(raw: string): URL;
export declare function assertResolvedHttpHost(url: URL): Promise<void>;
export declare function redactUrl(url: string): string;
export declare function redactHeaderValue(name: string, value: string): string;
