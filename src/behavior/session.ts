import { CaptureError } from "../mcp/errors.js";
import {
  deleteSession,
  isModernHttpError,
  postHttp,
  redactUrl,
  shouldFallbackToLegacy,
  type HttpTarget,
} from "../mcp/http.js";
import {
  isFailure,
  isRecord,
  isSuccess,
  supportedVersionsFromError,
  type JsonRpcMessage,
  type JsonRpcRequest,
} from "../mcp/jsonrpc.js";
import {
  CLIENT_NAME,
  CLIENT_VERSION,
  LEGACY_PROTOCOL_VERSION,
  MODERN_ERROR_CODES,
  MODERN_PROTOCOL_VERSION,
  UNSUPPORTED_PROTOCOL_VERSION,
  clientMeta,
  isModernProtocol,
  pickSupportedVersion,
} from "../mcp/protocol.js";
import { StdioTransport, type StdioTarget } from "../mcp/stdio.js";
import type { SnapshotTarget } from "../snapshot.js";

export interface CallSession {
  era: "modern" | "legacy";
  protocolVersion: string;
  callTool(name: string, args: Record<string, unknown>, timeoutMs: number): Promise<JsonRpcMessage>;
  ping(timeoutMs: number): Promise<void>;
  close(): Promise<void>;
}

interface SessionInfo {
  protocolVersion: string;
  era: "modern" | "legacy";
}

export async function openCallSession(target: SnapshotTarget, timeoutMs: number): Promise<CallSession> {
  if (target.transport === "stdio") return openStdioCallSession(target.stdio, timeoutMs);
  return openHttpCallSession(target.http, timeoutMs);
}

async function openStdioCallSession(target: StdioTarget, timeoutMs: number): Promise<CallSession> {
  const transport = new StdioTransport(target);
  const ids = { n: 0 };
  try {
    const session = await openStdioSession(transport, ids, timeoutMs);
    return {
      era: session.era,
      protocolVersion: session.protocolVersion,
      async callTool(name, args, callTimeoutMs) {
        return transport.request(toolCallRequest(ids, session, name, args), callTimeoutMs);
      },
      async ping(pingTimeoutMs) {
        const request = listRequest(ids, session);
        const response = await transport.request(request, pingTimeoutMs);
        if (isFailure(response)) {
          throw new CaptureError(`tools/list failed after a tool call: ${response.error.message}`);
        }
      },
      async close() {
        await transport.close();
      },
    };
  } catch (error) {
    await transport.close();
    throw withStderr(error, transport.stderrTail());
  }
}

async function openHttpCallSession(target: HttpTarget, timeoutMs: number): Promise<CallSession> {
  const ids = { n: 0 };
  const http = await openHttpSession(target, ids, timeoutMs);
  return {
    era: http.session.era,
    protocolVersion: http.session.protocolVersion,
    async callTool(name, args, callTimeoutMs) {
      return httpCall(target, toolCallRequest(ids, http.session, name, args), http, callTimeoutMs);
    },
    async ping(pingTimeoutMs) {
      const response = await httpCall(target, listRequest(ids, http.session), http, pingTimeoutMs);
      if (isFailure(response)) {
        throw new CaptureError(`tools/list failed after a tool call: ${response.error.message}`);
      }
    },
    async close() {
      if (http.sessionId) {
        await deleteSession(target, http.sessionId, http.session.protocolVersion, timeoutMs);
      }
    },
  };
}

async function openStdioSession(
  transport: StdioTransport,
  ids: { n: number },
  timeoutMs: number,
): Promise<SessionInfo> {
  const discover = await transport.request(
    modernRequest(ids, "server/discover", {}, MODERN_PROTOCOL_VERSION),
    timeoutMs,
  );

  if (!isFailure(discover)) {
    return modernSessionFromDiscover(discover);
  }
  if (MODERN_ERROR_CODES.has(discover.error.code)) {
    const version = retryVersion(discover);
    if (version === MODERN_PROTOCOL_VERSION) {
      throw new CaptureError(`Server rejected protocol ${MODERN_PROTOCOL_VERSION}.`);
    }
    if (isModernProtocol(version)) {
      const retry = await transport.request(modernRequest(ids, "server/discover", {}, version), timeoutMs);
      if (isFailure(retry)) throw rpcError("server/discover", retry);
      return modernSessionFromDiscover(retry, version);
    }
    return initializeStdio(transport, ids, timeoutMs, version);
  }

  return initializeStdio(transport, ids, timeoutMs, LEGACY_PROTOCOL_VERSION);
}

async function initializeStdio(
  transport: StdioTransport,
  ids: { n: number },
  timeoutMs: number,
  requested: string,
): Promise<SessionInfo> {
  const response = await transport.request(legacyInitialize(ids, requested), timeoutMs);
  if (isFailure(response)) throw rpcError("initialize", response);
  const session = legacySessionFromInitialize(response, requested);
  transport.notify({ jsonrpc: "2.0", method: "notifications/initialized" });
  return session;
}

async function openHttpSession(
  target: HttpTarget,
  ids: { n: number },
  timeoutMs: number,
): Promise<{ session: SessionInfo; sessionId?: string }> {
  const probe = modernRequest(ids, "server/discover", {}, MODERN_PROTOCOL_VERSION);
  const exchange = await postHttp(target, probe, modernHeaders(MODERN_PROTOCOL_VERSION, probe.method), timeoutMs);

  if (exchange.message && !isFailure(exchange.message) && exchange.status >= 200 && exchange.status < 300) {
    return { session: modernSessionFromDiscover(exchange.message) };
  }

  if (exchange.message && isFailure(exchange.message) && isModernHttpError(exchange)) {
    const version = retryVersion(exchange.message);
    if (isModernProtocol(version)) {
      const retry = modernRequest(ids, "server/discover", {}, version);
      const retried = await postHttp(target, retry, modernHeaders(version, retry.method), timeoutMs);
      if (!retried.message || isFailure(retried.message)) {
        throw new CaptureError(`Modern MCP server at ${redactUrl(target.url)} rejected discovery.`);
      }
      return { session: modernSessionFromDiscover(retried.message, version) };
    }
    return initializeHttp(target, ids, timeoutMs, version);
  }

  if (shouldFallbackToLegacy(exchange)) {
    return initializeHttp(target, ids, timeoutMs, LEGACY_PROTOCOL_VERSION);
  }

  throw new CaptureError(`HTTP ${exchange.status} from ${redactUrl(target.url)}.`);
}

async function initializeHttp(
  target: HttpTarget,
  ids: { n: number },
  timeoutMs: number,
  requested: string,
): Promise<{ session: SessionInfo; sessionId?: string }> {
  const request = legacyInitialize(ids, requested);
  const exchange = await postHttp(target, request, {}, timeoutMs);
  if (!exchange.message || isFailure(exchange.message)) {
    throw new CaptureError(`Legacy initialize failed at ${redactUrl(target.url)} (HTTP ${exchange.status}).`);
  }
  const session = legacySessionFromInitialize(exchange.message, requested);
  const headers: Record<string, string> = {
    "MCP-Protocol-Version": session.protocolVersion,
  };
  if (exchange.sessionId) headers["MCP-Session-Id"] = exchange.sessionId;
  await postHttp(target, { jsonrpc: "2.0", method: "notifications/initialized" }, headers, timeoutMs);
  const opened: { session: SessionInfo; sessionId?: string } = { session };
  if (exchange.sessionId) opened.sessionId = exchange.sessionId;
  return opened;
}

async function httpCall(
  target: HttpTarget,
  request: JsonRpcRequest,
  http: { session: SessionInfo; sessionId?: string },
  timeoutMs: number,
): Promise<JsonRpcMessage> {
  const headers =
    http.session.era === "modern"
      ? modernHeaders(http.session.protocolVersion, request.method)
      : legacyHeaders(http.session.protocolVersion, http.sessionId);
  const exchange = await postHttp(target, request, headers, timeoutMs);
  if (!exchange.message) {
    throw new CaptureError(`HTTP ${exchange.status} from ${redactUrl(target.url)} had no JSON-RPC response.`);
  }
  return exchange.message;
}

function toolCallRequest(
  ids: { n: number },
  session: SessionInfo,
  name: string,
  args: Record<string, unknown>,
): JsonRpcRequest {
  const params = { name, arguments: args };
  return session.era === "modern"
    ? modernRequest(ids, "tools/call", params, session.protocolVersion)
    : legacyRequest(ids, "tools/call", params);
}

function listRequest(ids: { n: number }, session: SessionInfo): JsonRpcRequest {
  return session.era === "modern"
    ? modernRequest(ids, "tools/list", {}, session.protocolVersion)
    : legacyRequest(ids, "tools/list", {});
}

function modernSessionFromDiscover(message: JsonRpcMessage, requested = MODERN_PROTOCOL_VERSION): SessionInfo {
  if (!isSuccess(message) || !isRecord(message.result)) {
    throw new CaptureError("server/discover did not return a result.");
  }
  const versions = Array.isArray(message.result.supportedVersions)
    ? message.result.supportedVersions.filter((item): item is string => typeof item === "string")
    : [requested];
  const protocolVersion = pickSupportedVersion(versions) ?? requested;
  if (!isModernProtocol(protocolVersion) && versions.length > 0 && !versions.includes(protocolVersion)) {
    throw new CaptureError("Server does not share a protocol version with mcp-compat.");
  }
  return {
    protocolVersion: isModernProtocol(protocolVersion) ? protocolVersion : requested,
    era: "modern",
  };
}

function legacySessionFromInitialize(message: JsonRpcMessage, requested: string): SessionInfo {
  if (!isSuccess(message) || !isRecord(message.result)) {
    throw new CaptureError("initialize did not return a result.");
  }
  const protocolVersion =
    typeof message.result.protocolVersion === "string" ? message.result.protocolVersion : requested;
  if (isModernProtocol(protocolVersion)) {
    throw new CaptureError("Server negotiated a modern protocol version through the legacy handshake.");
  }
  return { protocolVersion, era: "legacy" };
}

function modernRequest(
  ids: { n: number },
  method: string,
  params: Record<string, unknown>,
  protocolVersion: string,
): JsonRpcRequest {
  ids.n += 1;
  return {
    jsonrpc: "2.0",
    id: ids.n,
    method,
    params: { ...params, _meta: clientMeta(protocolVersion) },
  };
}

function legacyRequest(ids: { n: number }, method: string, params: Record<string, unknown>): JsonRpcRequest {
  ids.n += 1;
  const request: JsonRpcRequest = { jsonrpc: "2.0", id: ids.n, method };
  if (Object.keys(params).length > 0) request.params = params;
  return request;
}

function legacyInitialize(ids: { n: number }, protocolVersion: string): JsonRpcRequest {
  ids.n += 1;
  return {
    jsonrpc: "2.0",
    id: ids.n,
    method: "initialize",
    params: {
      protocolVersion,
      capabilities: {},
      clientInfo: { name: CLIENT_NAME, version: CLIENT_VERSION },
    },
  };
}

function modernHeaders(protocolVersion: string, method: string): Record<string, string> {
  return {
    "MCP-Protocol-Version": protocolVersion,
    "Mcp-Method": method,
  };
}

function legacyHeaders(protocolVersion: string, sessionId: string | undefined): Record<string, string> {
  const headers: Record<string, string> = { "MCP-Protocol-Version": protocolVersion };
  if (sessionId) headers["MCP-Session-Id"] = sessionId;
  return headers;
}

function retryVersion(message: JsonRpcMessage): string {
  if (!isFailure(message)) return LEGACY_PROTOCOL_VERSION;
  if (message.error.code !== UNSUPPORTED_PROTOCOL_VERSION) {
    throw rpcError("protocol", message);
  }
  const picked = pickSupportedVersion(supportedVersionsFromError(message.error));
  if (!picked) {
    throw new CaptureError("Server does not share a protocol version with mcp-compat.");
  }
  return picked;
}

function rpcError(method: string, message: JsonRpcMessage): CaptureError {
  if (!isFailure(message)) return new CaptureError(`${method} failed.`);
  return new CaptureError(`${method} failed: ${message.error.message}`);
}

function withStderr(error: unknown, stderrTail: string | undefined): CaptureError {
  if (error instanceof CaptureError) {
    if (!error.stderrTail && stderrTail) return new CaptureError(error.message, stderrTail);
    return error;
  }
  const message = error instanceof Error ? error.message : String(error);
  return new CaptureError(message, stderrTail);
}
