import { CaptureError, HTTP_BODY_LIMIT_BYTES } from "./errors.js";
import {
  isFailure,
  isResponse,
  parseJsonRpc,
  type JsonRpcMessage,
  type JsonRpcNotification,
  type JsonRpcRequest,
} from "./jsonrpc.js";
import { MODERN_ERROR_CODES } from "./protocol.js";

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

export async function postHttp(
  target: HttpTarget,
  body: JsonRpcRequest | JsonRpcNotification,
  headers: Record<string, string>,
  timeoutMs: number,
): Promise<HttpExchange> {
  const url = assertHttpUrl(target.url);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        Accept: "application/json, text/event-stream",
        "Content-Type": "application/json",
        ...sanitizeHeaders(target.headers),
        ...headers,
      },
      body: JSON.stringify(body),
      redirect: "manual",
      signal: controller.signal,
    });
    rejectRedirect(response, target.url);
    const sessionId = response.headers.get("mcp-session-id") ?? undefined;
    const contentType = response.headers.get("content-type") ?? "";
    const bodyText = await readLimitedBody(response, HTTP_BODY_LIMIT_BYTES, target.url);

    if (response.status === 202) {
      return { status: 202, message: undefined, sessionId, bodyText };
    }

    if (contentType.includes("text/event-stream")) {
      const message = readSseResponse(bodyText, "id" in body ? body.id : undefined);
      return { status: response.status, message, sessionId, bodyText };
    }

    if (bodyText.trim().length === 0) {
      return { status: response.status, message: undefined, sessionId, bodyText };
    }

    try {
      const parsed = JSON.parse(bodyText) as unknown;
      return { status: response.status, message: parseJsonRpc(parsed), sessionId, bodyText };
    } catch (error) {
      if (response.status >= 400) {
        return { status: response.status, message: undefined, sessionId, bodyText };
      }
      if (error instanceof CaptureError) throw error;
      throw new CaptureError(`HTTP ${response.status} from ${redactUrl(target.url)} was not JSON-RPC.`);
    }
  } catch (error) {
    if (error instanceof CaptureError) throw error;
    const message = error instanceof Error ? error.message : String(error);
    if (controller.signal.aborted) {
      throw new CaptureError(`Timed out contacting ${redactUrl(target.url)}.`);
    }
    throw new CaptureError(`Cannot reach ${redactUrl(target.url)}: ${message}`);
  } finally {
    clearTimeout(timer);
  }
}

export async function deleteSession(
  target: HttpTarget,
  sessionId: string,
  protocolVersion: string,
  timeoutMs: number,
): Promise<void> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const url = assertHttpUrl(target.url);
    const response = await fetch(url, {
      method: "DELETE",
      headers: {
        ...sanitizeHeaders(target.headers),
        "MCP-Protocol-Version": protocolVersion,
        "MCP-Session-Id": sessionId,
      },
      redirect: "manual",
      signal: controller.signal,
    });
    rejectRedirect(response, target.url);
    await readLimitedBody(response, HTTP_BODY_LIMIT_BYTES, target.url);
  } catch {
    // Session teardown is best-effort.
  } finally {
    clearTimeout(timer);
  }
}

export function isModernHttpError(exchange: HttpExchange): boolean {
  return !!exchange.message && isFailure(exchange.message) && MODERN_ERROR_CODES.has(exchange.message.error.code);
}

export function shouldFallbackToLegacy(exchange: HttpExchange): boolean {
  if (isModernHttpError(exchange)) return false;
  if (exchange.message && isFailure(exchange.message) && exchange.message.error.code === -32601) {
    return exchange.status === 404 ? false : true;
  }
  if (exchange.status === 400 || exchange.status === 404 || exchange.status === 405) return true;
  if (exchange.status === 200 && exchange.message && isFailure(exchange.message)) return true;
  return false;
}

export function assertHttpUrl(raw: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new CaptureError("MCP HTTP capture needs a valid http: or https: URL.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new CaptureError(`MCP HTTP capture only allows http: and https: URLs, not ${parsed.protocol}`);
  }
  if (isBlockedHttpHost(parsed.hostname)) {
    throw new CaptureError(
      `Refusing to contact metadata or link-local address ${parsed.hostname} at ${redactUrl(raw)}.`,
    );
  }
  return parsed;
}

function isBlockedHttpHost(hostname: string): boolean {
  const host = hostname.replace(/\.$/, "").toLowerCase();
  if (host === "metadata.google.internal" || host === "metadata.google.internal.") return true;
  if (host === "169.254.169.254") return true;

  const ipv4 = parseIpv4(host);
  if (ipv4 && ipv4[0] === 169 && ipv4[1] === 254) return true;

  const mapped = host.startsWith("::ffff:") ? parseIpv4(host.slice("::ffff:".length)) : undefined;
  if (mapped && mapped[0] === 169 && mapped[1] === 254) return true;

  return false;
}

function parseIpv4(host: string): [number, number, number, number] | undefined {
  const parts = host.split(".");
  if (parts.length !== 4) return undefined;
  const octets = parts.map((part) => Number(part));
  if (octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)) return undefined;
  return octets as [number, number, number, number];
}

function rejectRedirect(response: Response, url: string): void {
  if (response.status >= 300 && response.status < 400) {
    throw new CaptureError(`HTTP redirect from ${redactUrl(url)} is not followed.`);
  }
  if (response.type === "opaqueredirect") {
    throw new CaptureError(`HTTP redirect from ${redactUrl(url)} is not followed.`);
  }
}

async function readLimitedBody(response: Response, limit: number, url: string): Promise<string> {
  const declared = response.headers.get("content-length");
  if (declared) {
    const length = Number(declared);
    if (Number.isFinite(length) && length > limit) {
      throw new CaptureError(`HTTP response from ${redactUrl(url)} exceeded the ${limit}-byte limit.`);
    }
  }

  if (!response.body) {
    const fallback = await response.arrayBuffer();
    if (fallback.byteLength > limit) {
      throw new CaptureError(`HTTP response from ${redactUrl(url)} exceeded the ${limit}-byte limit.`);
    }
    return Buffer.from(fallback).toString("utf8");
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel();
      throw new CaptureError(`HTTP response from ${redactUrl(url)} exceeded the ${limit}-byte limit.`);
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function readSseResponse(body: string, id: string | number | undefined): JsonRpcMessage | undefined {
  const events = body.split(/\r?\n\r?\n/);
  let matched: JsonRpcMessage | undefined;
  for (const event of events) {
    const data = event
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trimStart())
      .join("\n");
    if (data.trim().length === 0) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(data) as unknown;
    } catch {
      throw new CaptureError("SSE stream contained a non-JSON data field.");
    }
    const message = parseJsonRpc(parsed);
    if (isResponse(message) && (id === undefined || message.id === id)) {
      matched = message;
    }
  }
  return matched;
}

function sanitizeHeaders(headers: Record<string, string> | undefined): Record<string, string> {
  return headers ?? {};
}

export function redactUrl(url: string): string {
  try {
    const parsed = new URL(url);
    parsed.username = "";
    parsed.password = "";
    parsed.search = "";
    return parsed.toString();
  } catch {
    return "the MCP endpoint";
  }
}

export function redactHeaderValue(name: string, value: string): string {
  if (/authorization|cookie|token|secret|key|password/i.test(name)) return "[redacted]";
  return value.length > 0 ? "[set]" : value;
}
