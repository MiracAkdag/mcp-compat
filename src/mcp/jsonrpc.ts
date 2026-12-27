import { CaptureError } from "./errors.js";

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

export function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function parseJsonRpc(value: unknown): JsonRpcMessage {
  if (!isRecord(value) || value.jsonrpc !== "2.0") {
    throw new CaptureError("Server sent a message that is not JSON-RPC 2.0.");
  }
  return value as unknown as JsonRpcMessage;
}

export function isResponse(message: JsonRpcMessage): message is JsonRpcSuccess | JsonRpcFailure {
  return "id" in message && ("result" in message || "error" in message) && !("method" in message);
}

export function isRequest(message: JsonRpcMessage): message is JsonRpcRequest {
  return "method" in message && "id" in message && !("result" in message) && !("error" in message);
}

export function isFailure(message: JsonRpcMessage): message is JsonRpcFailure {
  return isResponse(message) && "error" in message;
}

export function isSuccess(message: JsonRpcMessage): message is JsonRpcSuccess {
  return isResponse(message) && "result" in message;
}

export function supportedVersionsFromError(error: JsonRpcFailure["error"]): string[] {
  if (!isRecord(error.data) || !Array.isArray(error.data.supported)) return [];
  return error.data.supported.filter((item): item is string => typeof item === "string");
}
