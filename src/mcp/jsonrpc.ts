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

export function jsonRpcIdsEqual(left: unknown, right: unknown): boolean {
  if (left === right) return true;
  if (!isJsonRpcId(left) || !isJsonRpcId(right)) return false;
  return String(left) === String(right);
}

export function parseJsonRpc(value: unknown): JsonRpcMessage {
  if (!isRecord(value) || value.jsonrpc !== "2.0") {
    throw new CaptureError("Server sent a message that is not JSON-RPC 2.0.");
  }

  const hasId = Object.prototype.hasOwnProperty.call(value, "id");
  const hasMethod = typeof value.method === "string" && value.method.length > 0;
  const hasResult = Object.prototype.hasOwnProperty.call(value, "result");
  const hasError = Object.prototype.hasOwnProperty.call(value, "error");

  if (hasResult && hasError) {
    throw new CaptureError("Server sent a JSON-RPC message with both result and error.");
  }
  if (hasId && !isJsonRpcIdOrNull(value.id)) {
    throw new CaptureError("Server sent a JSON-RPC id that is not a string, number, or null.");
  }

  if (hasMethod) {
    if (hasResult || hasError) {
      throw new CaptureError("Server sent a JSON-RPC message that mixes a method with a result or error.");
    }
    if (hasId && (value.id === null || !isJsonRpcId(value.id))) {
      throw new CaptureError("Server sent a JSON-RPC request id that is not a string or number.");
    }
    return value as unknown as JsonRpcMessage;
  }

  if (hasResult) {
    if (!hasId || !isJsonRpcId(value.id)) {
      throw new CaptureError("Server sent a JSON-RPC result without a string or number id.");
    }
    return value as unknown as JsonRpcMessage;
  }

  if (hasError) {
    if (!hasId || !isJsonRpcIdOrNull(value.id)) {
      throw new CaptureError("Server sent a JSON-RPC error without a valid id.");
    }
    if (!isRecord(value.error) || typeof value.error.code !== "number" || typeof value.error.message !== "string") {
      throw new CaptureError("Server returned a malformed JSON-RPC error.");
    }
    return value as unknown as JsonRpcMessage;
  }

  throw new CaptureError("Server sent a JSON-RPC message that is not a request, notification, result, or error.");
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

function isJsonRpcId(value: unknown): value is JsonRpcId {
  return typeof value === "string" || typeof value === "number";
}

function isJsonRpcIdOrNull(value: unknown): value is JsonRpcId | null {
  return value === null || isJsonRpcId(value);
}
