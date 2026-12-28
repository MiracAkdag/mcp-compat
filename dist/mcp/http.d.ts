import { type LookupFunction } from "node:net";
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
export interface PinnedAddress {
    address: string;
    family: 4 | 6;
}
export interface PinnedHttpPostOptions {
    url: URL;
    pinned: PinnedAddress;
    body: JsonRpcRequest | JsonRpcNotification;
    headers?: Record<string, string>;
    timeoutMs: number;
    maxBytes?: number;
    /** Original target, used only to redact error text. */
    target?: HttpTarget;
}
/** A `lookup` that always answers with the already-validated address and never queries DNS. */
export declare function createPinnedLookup(pinned: PinnedAddress): LookupFunction;
export declare function pinnedHttpPost(options: PinnedHttpPostOptions): Promise<HttpExchange>;
export declare function deleteSession(target: HttpTarget, sessionId: string, protocolVersion: string, timeoutMs: number): Promise<void>;
export declare function isModernHttpError(exchange: HttpExchange): boolean;
export declare function shouldFallbackToLegacy(exchange: HttpExchange): boolean;
export declare function assertHttpUrl(raw: string): URL;
export declare function assertResolvedHttpHost(url: URL): Promise<void>;
/**
 * Resolves `url`'s host once and returns the address the connection must be pinned to.
 * Throws when the host or any resolved address is blocked. Returns `undefined` only when
 * the resolver answers with no addresses.
 */
export declare function resolveAndValidateHttpHost(url: URL): Promise<{
    address: string;
    family: 4 | 6;
} | undefined>;
export declare function redactUrl(url: string): string;
export declare function redactHeaderValue(name: string, value: string): string;
