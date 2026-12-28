import { lookup } from "node:dns/promises";
import * as http from "node:http";
import * as https from "node:https";
import { isIP, type LookupFunction } from "node:net";
import { brotliDecompressSync, gunzipSync, inflateSync } from "node:zlib";
import { CaptureError, HTTP_BODY_LIMIT_BYTES } from "./errors.js";
import {
  isFailure,
  isResponse,
  jsonRpcIdsEqual,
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

const DEFAULT_ACCEPT = "application/json, text/event-stream";
const LOCAL_HTTP_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);
const BLOCKED_HTTP_HOSTNAMES = new Set([
  "metadata.google.internal",
  "metadata",
  "instance-data",
]);

export async function postHttp(
  target: HttpTarget,
  body: JsonRpcRequest | JsonRpcNotification,
  headers: Record<string, string>,
  timeoutMs: number,
): Promise<HttpExchange> {
  const url = assertHttpUrl(target.url);
  const pinned = await requirePinnedHost(url);
  return pinnedHttpPost({
    url,
    pinned,
    body,
    headers: mergeRequestHeaders(
      {
        Accept: DEFAULT_ACCEPT,
        "Content-Type": "application/json",
      },
      sanitizeHeaders(target.headers),
      headers,
    ),
    timeoutMs,
    maxBytes: HTTP_BODY_LIMIT_BYTES,
    target,
  });
}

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
export function createPinnedLookup(pinned: PinnedAddress): LookupFunction {
  const { address, family } = pinned;
  return (_hostname, options, callback) => {
    if (options?.all) {
      callback(null, [{ address, family }]);
      return;
    }
    callback(null, address, family);
  };
}

export async function pinnedHttpPost(options: PinnedHttpPostOptions): Promise<HttpExchange> {
  const { url, pinned, body, timeoutMs } = options;
  const target = options.target ?? { url: url.toString() };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await pinnedRequest({
      url,
      pinned,
      method: "POST",
      headers: options.headers ?? {
        Accept: DEFAULT_ACCEPT,
        "Content-Type": "application/json",
      },
      payload: JSON.stringify(body),
      maxBytes: options.maxBytes ?? HTTP_BODY_LIMIT_BYTES,
      signal: controller.signal,
      label: target.url,
    });
    const sessionId = headerValue(response.headers, "mcp-session-id");
    const contentType = headerValue(response.headers, "content-type") ?? "";
    const bodyText = response.bodyText;
    const expectedId = "id" in body ? body.id : undefined;

    if (response.status === 202) {
      return { status: 202, message: undefined, sessionId, bodyText };
    }

    if (contentType.includes("text/event-stream")) {
      const message = readSseResponse(bodyText, expectedId);
      return { status: response.status, message, sessionId, bodyText };
    }

    if (bodyText.trim().length === 0) {
      return { status: response.status, message: undefined, sessionId, bodyText };
    }

    try {
      const parsed = JSON.parse(bodyText) as unknown;
      const message = parseJsonRpc(parsed);
      assertMatchingResponseId(message, expectedId, target.url);
      return { status: response.status, message, sessionId, bodyText };
    } catch (error) {
      if (response.status >= 400) {
        return { status: response.status, message: undefined, sessionId, bodyText };
      }
      if (error instanceof CaptureError) throw error;
      throw new CaptureError(`HTTP ${response.status} from ${redactUrl(target.url)} was not JSON-RPC.`);
    }
  } catch (error) {
    if (error instanceof CaptureError) throw error;
    const message = redactErrorText(error instanceof Error ? error.message : String(error), target);
    if (controller.signal.aborted) {
      throw new CaptureError(`Timed out contacting ${redactUrl(target.url)}.`);
    }
    throw new CaptureError(`Cannot reach ${redactUrl(target.url)}: ${message}`);
  } finally {
    clearTimeout(timer);
  }
}

interface PinnedRequestOptions {
  url: URL;
  pinned: PinnedAddress;
  method: "POST" | "DELETE";
  headers: Record<string, string>;
  payload?: string;
  maxBytes: number;
  signal: AbortSignal;
  label: string;
}

interface PinnedResponse {
  status: number;
  headers: http.IncomingHttpHeaders;
  bodyText: string;
}

async function pinnedRequest(options: PinnedRequestOptions): Promise<PinnedResponse> {
  const { url, pinned, method, maxBytes, signal, label } = options;
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new CaptureError(`MCP HTTP capture only allows http: and https: URLs, not ${url.protocol}`);
  }
  if (isIP(pinned.address) !== pinned.family || isBlockedHttpHost(pinned.address)) {
    throw new CaptureError(
      `Refusing to contact metadata or link-local address ${pinned.address} at ${redactUrl(label)}.`,
    );
  }
  if (url.username || url.password) {
    throw new TypeError("Request cannot be constructed from a URL that includes credentials.");
  }
  if (signal.aborted) throw abortError();

  const hostname = stripHostBrackets(url.hostname);
  const payload = options.payload === undefined ? undefined : Buffer.from(options.payload, "utf8");
  const headers: Record<string, string> = {};
  for (const [name, value] of Object.entries(options.headers)) {
    const lower = name.toLowerCase();
    if (lower === "host" || lower === "content-length" || lower === "transfer-encoding") continue;
    const existing = Object.keys(headers).find((key) => key.toLowerCase() === lower);
    if (existing) delete headers[existing];
    headers[name] = value;
  }
  if (!Object.keys(headers).some((name) => name.toLowerCase() === "accept-encoding")) {
    headers["Accept-Encoding"] = "identity";
  }
  headers.Host = url.host;
  if (payload) headers["Content-Length"] = String(payload.byteLength);
  else if (method === "DELETE") headers["Content-Length"] = "0";

  const requestOptions: https.RequestOptions = {
    protocol: url.protocol,
    hostname,
    port: url.port || (url.protocol === "https:" ? 443 : 80),
    path: `${url.pathname}${url.search}`,
    method,
    headers,
    lookup: createPinnedLookup(pinned),
    agent: false,
    signal,
  };
  if (url.protocol === "https:") {
    requestOptions.rejectUnauthorized = true;
    if (isIP(hostname) === 0) requestOptions.servername = url.hostname;
  }

  const transport = url.protocol === "https:" ? https : http;
  const overflow = () =>
    new CaptureError(`HTTP response from ${redactUrl(label)} exceeded the ${maxBytes}-byte limit.`);

  const raw = await new Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer }>(
    (resolve, reject) => {
      let settled = false;
      const fail = (error: unknown) => {
        if (settled) return;
        settled = true;
        reject(error);
        req.destroy();
      };
      const req = transport.request(requestOptions, (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400) {
          fail(new CaptureError(`HTTP redirect from ${redactUrl(label)} is not followed.`));
          return;
        }
        const declared = headerValue(res.headers, "content-length");
        if (declared) {
          const length = Number(declared);
          if (Number.isFinite(length) && length > maxBytes) {
            fail(overflow());
            return;
          }
        }
        const chunks: Buffer[] = [];
        let total = 0;
        res.on("data", (chunk: Buffer) => {
          if (settled) return;
          total += chunk.byteLength;
          if (total > maxBytes) {
            fail(overflow());
            return;
          }
          chunks.push(chunk);
        });
        res.on("end", () => {
          if (settled) return;
          settled = true;
          resolve({ status, headers: res.headers, body: Buffer.concat(chunks) });
        });
        res.on("error", fail);
        res.on("close", () => {
          if (!settled) fail(new Error("HTTP response closed before it completed."));
        });
      });
      req.on("upgrade", (_res, socket) => {
        socket.destroy();
        fail(new Error("HTTP upgrade is not supported."));
      });
      req.on("error", fail);
      req.end(payload);
    },
  );

  const decoded = decodeBody(raw.body, headerValue(raw.headers, "content-encoding"), maxBytes, overflow);
  return { status: raw.status, headers: raw.headers, bodyText: decoded.toString("utf8") };
}

function decodeBody(
  body: Buffer,
  encoding: string | undefined,
  maxBytes: number,
  overflow: () => Error,
): Buffer {
  const coding = encoding?.trim().toLowerCase();
  if (!coding || coding === "identity" || body.byteLength === 0) return body;
  const limits = { maxOutputLength: Math.max(1, maxBytes) };
  let decoded: Buffer;
  try {
    if (coding === "gzip" || coding === "x-gzip") decoded = gunzipSync(body, limits);
    else if (coding === "deflate") decoded = inflateSync(body, limits);
    else if (coding === "br") decoded = brotliDecompressSync(body, limits);
    else return body;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ERR_BUFFER_TOO_LARGE") throw overflow();
    throw error;
  }
  if (decoded.byteLength > maxBytes) throw overflow();
  return decoded;
}

function abortError(): Error {
  const error = new Error("This operation was aborted");
  error.name = "AbortError";
  return error;
}

function headerValue(headers: http.IncomingHttpHeaders, name: string): string | undefined {
  const value = headers[name];
  if (value === undefined) return undefined;
  return Array.isArray(value) ? value.join(", ") : value;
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
    const pinned = await requirePinnedHost(url);
    await pinnedRequest({
      url,
      pinned,
      method: "DELETE",
      headers: {
        ...sanitizeHeaders(target.headers),
        "MCP-Protocol-Version": protocolVersion,
        "MCP-Session-Id": sessionId,
      },
      maxBytes: HTTP_BODY_LIMIT_BYTES,
      signal: controller.signal,
      label: target.url,
    });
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
  if (exchange.status === 401 || exchange.status === 403) return false;
  if (exchange.message && isFailure(exchange.message) && exchange.message.error.code === -32601) {
    return true;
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
      `Refusing to contact metadata or link-local address ${stripHostBrackets(parsed.hostname)} at ${redactUrl(raw)}.`,
    );
  }
  return parsed;
}

export async function assertResolvedHttpHost(url: URL): Promise<void> {
  await resolveAndValidateHttpHost(url);
}

/**
 * Resolves `url`'s host once and returns the address the connection must be pinned to.
 * Throws when the host or any resolved address is blocked. Returns `undefined` only when
 * the resolver answers with no addresses.
 */
export async function resolveAndValidateHttpHost(
  url: URL,
): Promise<{ address: string; family: 4 | 6 } | undefined> {
  const literal = stripHostBrackets(url.hostname);
  const hostname = literal.replace(/\.$/, "").toLowerCase();
  if (isBlockedHttpHost(hostname) || isBlockedHttpHost(url.hostname)) {
    throw new CaptureError(
      `Refusing to contact metadata or link-local address ${hostname} at ${redactUrl(url.toString())}.`,
    );
  }
  const literalFamily = isIP(literal);
  if (literalFamily === 4 || literalFamily === 6) {
    return { address: literal, family: literalFamily };
  }
  if (LOCAL_HTTP_HOSTS.has(hostname)) {
    return { address: "127.0.0.1", family: 4 };
  }

  let resolved: Array<{ address: string; family: number }>;
  try {
    resolved = await lookup(hostname, { all: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new CaptureError(`Cannot resolve ${hostname} for ${redactUrl(url.toString())}: ${message}`);
  }

  let first: PinnedAddress | undefined;
  for (const entry of resolved) {
    if (isBlockedHttpHost(entry.address)) {
      throw new CaptureError(
        `Refusing to contact metadata or link-local address ${entry.address} resolved from ${hostname} at ${redactUrl(url.toString())}.`,
      );
    }
    const address = stripHostBrackets(entry.address);
    const family = isIP(address);
    if (family !== 4 && family !== 6) {
      throw new CaptureError(
        `Cannot resolve ${hostname} for ${redactUrl(url.toString())}: resolver returned an invalid address.`,
      );
    }
    first ??= { address, family };
  }
  return first;
}

async function requirePinnedHost(url: URL): Promise<PinnedAddress> {
  const pinned = await resolveAndValidateHttpHost(url);
  if (!pinned) {
    throw new CaptureError(
      `Cannot resolve ${stripHostBrackets(url.hostname)} for ${redactUrl(url.toString())}: no addresses returned.`,
    );
  }
  return pinned;
}

function isBlockedHttpHost(hostname: string): boolean {
  const host = stripHostBrackets(hostname).replace(/\.$/, "").toLowerCase();
  if (BLOCKED_HTTP_HOSTNAMES.has(host)) return true;

  const ipv4 = parseIpv4(host);
  if (ipv4 && isBlockedIpv4(ipv4)) return true;

  const hextets = ipv6ToHextets(host);
  if (!hextets) return false;
  if (isIpv6LinkLocal(hextets)) return true;
  if (isAwsIpv6Imds(hextets)) return true;
  const mapped = mappedIpv4(hextets);
  return !!mapped && isBlockedIpv4(mapped);
}

function isBlockedIpv4(octets: [number, number, number, number]): boolean {
  if (octets[0] === 0) return true;
  if (octets[0] === 169 && octets[1] === 254) return true;
  if (octets[0] === 100 && octets[1] === 100 && octets[2] === 100 && octets[3] === 200) return true;
  return false;
}

function isIpv6LinkLocal(hextets: number[]): boolean {
  const first = hextets[0] ?? 0;
  return (first & 0xffc0) === 0xfe80;
}

function isAwsIpv6Imds(hextets: number[]): boolean {
  return (
    hextets[0] === 0xfd00 &&
    hextets[1] === 0x0ec2 &&
    hextets[2] === 0 &&
    hextets[3] === 0 &&
    hextets[4] === 0 &&
    hextets[5] === 0 &&
    hextets[6] === 0 &&
    hextets[7] === 0x0254
  );
}

function mappedIpv4(hextets: number[]): [number, number, number, number] | undefined {
  const hi = hextets[6] ?? 0;
  const lo = hextets[7] ?? 0;
  const embedded: [number, number, number, number] = [hi >> 8, hi & 0xff, lo >> 8, lo & 0xff];

  // ::ffff:0:0/96 IPv4-mapped
  if (hextets.slice(0, 5).every((part) => part === 0) && hextets[5] === 0xffff) {
    return embedded;
  }
  // ::ffff:0:0:0/96 RFC 2765 IPv4-translated
  if (
    hextets[0] === 0 &&
    hextets[1] === 0 &&
    hextets[2] === 0 &&
    hextets[3] === 0 &&
    hextets[4] === 0xffff &&
    hextets[5] === 0
  ) {
    return embedded;
  }
  // 64:ff9b::/96 RFC 6052 NAT64 well-known prefix
  if (
    hextets[0] === 0x0064 &&
    hextets[1] === 0xff9b &&
    hextets[2] === 0 &&
    hextets[3] === 0 &&
    hextets[4] === 0 &&
    hextets[5] === 0
  ) {
    return embedded;
  }
  // ::/96 deprecated IPv4-compatible. :: and ::1 are IPv6 unspecified/loopback, not embeddings.
  if (hextets.slice(0, 6).every((part) => part === 0)) {
    if (hi === 0 && (lo === 0 || lo === 1)) return undefined;
    return embedded;
  }
  return undefined;
}

function parseIpv4(host: string): [number, number, number, number] | undefined {
  const parts = host.split(".");
  if (parts.length !== 4) return undefined;
  const octets = parts.map((part) => Number(part));
  if (octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)) return undefined;
  return octets as [number, number, number, number];
}

function ipv6ToHextets(address: string): number[] | undefined {
  let addr = stripHostBrackets(address).toLowerCase();
  const zone = addr.indexOf("%");
  if (zone !== -1) addr = addr.slice(0, zone);
  if (!addr.includes(":")) return undefined;

  const lastColon = addr.lastIndexOf(":");
  if (lastColon !== -1 && addr.slice(lastColon + 1).includes(".")) {
    const v4 = parseIpv4(addr.slice(lastColon + 1));
    if (!v4) return undefined;
    const hi = ((v4[0] << 8) | v4[1]).toString(16);
    const lo = ((v4[2] << 8) | v4[3]).toString(16);
    addr = `${addr.slice(0, lastColon)}:${hi}:${lo}`;
  }

  if ((addr.match(/::/g) ?? []).length > 1) return undefined;
  const compressed = addr.includes("::");
  const [leftRaw, rightRaw] = addr.split("::");
  const left = splitHextets(leftRaw ?? "");
  const right = compressed ? splitHextets(rightRaw ?? "") : [];
  if (!left || !right) return undefined;
  if (!compressed) {
    if (left.length !== 8) return undefined;
    return left;
  }
  const missing = 8 - left.length - right.length;
  if (missing < 0) return undefined;
  return [...left, ...Array<number>(missing).fill(0), ...right];
}

function splitHextets(side: string): number[] | undefined {
  if (side.length === 0) return [];
  const parts = side.split(":");
  const out: number[] = [];
  for (const part of parts) {
    if (!/^[0-9a-f]{1,4}$/.test(part)) return undefined;
    out.push(Number.parseInt(part, 16));
  }
  return out;
}

function stripHostBrackets(hostname: string): string {
  if (hostname.startsWith("[") && hostname.endsWith("]") && hostname.length >= 2) {
    return hostname.slice(1, -1);
  }
  return hostname;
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
    if (isResponse(message) && (id === undefined || jsonRpcIdsEqual(message.id, id))) {
      matched = message;
    }
  }
  return matched;
}

function assertMatchingResponseId(
  message: JsonRpcMessage,
  expectedId: string | number | undefined,
  url: string,
): void {
  if (expectedId === undefined || !isResponse(message)) return;
  if (!jsonRpcIdsEqual(message.id, expectedId)) {
    throw new CaptureError(`JSON-RPC response id from ${redactUrl(url)} did not match the request.`);
  }
}

function sanitizeHeaders(headers: Record<string, string> | undefined): Record<string, string> {
  return headers ?? {};
}

function mergeRequestHeaders(...groups: Array<Record<string, string>>): Record<string, string> {
  const merged: Record<string, string> = {};
  for (const group of groups) {
    for (const [name, value] of Object.entries(group)) {
      const existing = Object.keys(merged).find((key) => key.toLowerCase() === name.toLowerCase());
      if (existing) delete merged[existing];
      merged[name] = value;
    }
  }
  const acceptKey = Object.keys(merged).find((key) => key.toLowerCase() === "accept");
  const acceptValue = acceptKey ? merged[acceptKey] : DEFAULT_ACCEPT;
  if (acceptKey && acceptKey !== "Accept") delete merged[acceptKey];
  merged.Accept = ensureStreamableAccept(acceptValue ?? DEFAULT_ACCEPT);
  return merged;
}

function ensureStreamableAccept(value: string): string {
  const parts = value
    .split(",")
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  const lowered = parts.map((part) => part.toLowerCase());
  if (!lowered.some((part) => part === "application/json" || part.startsWith("application/json;"))) {
    parts.push("application/json");
  }
  if (!lowered.some((part) => part === "text/event-stream" || part.startsWith("text/event-stream;"))) {
    parts.push("text/event-stream");
  }
  return parts.join(", ");
}

function redactErrorText(message: string, target: HttpTarget): string {
  let out = message.split(target.url).join(redactUrl(target.url));
  for (const [name, value] of Object.entries(target.headers ?? {})) {
    if (!value) continue;
    const redacted = redactHeaderValue(name, value);
    if (redacted !== value) out = out.split(value).join(redacted);
  }
  return out;
}

export function redactUrl(url: string): string {
  try {
    const parsed = new URL(url);
    if (parsed.username) parsed.username = "***";
    if (parsed.password) parsed.password = "***";
    if (parsed.search) {
      const params = parsed.searchParams;
      for (const key of [...params.keys()]) {
        if (/^(token|access_token|api_key|api-key|apikey|key|password|secret|auth|bearer)$/i.test(key)) {
          params.set(key, "***");
        }
      }
      parsed.search = params.toString() ? `?${params.toString()}` : "";
    }
    const parts = parsed.pathname.split("/");
    parsed.pathname = parts
      .map((segment, index) => {
        const prev = (parts[index - 1] ?? "").toLowerCase();
        if (
          segment &&
          (prev === "token" ||
            prev === "tokens" ||
            prev === "bearer" ||
            prev === "access_token" ||
            prev === "api_key" ||
            prev === "api-key" ||
            prev === "apikey" ||
            prev === "key")
        ) {
          return "***";
        }
        return segment;
      })
      .join("/");
    return parsed.toString();
  } catch {
    return "the MCP endpoint";
  }
}

export function redactHeaderValue(name: string, value: string): string {
  if (/authorization|cookie|token|secret|key|password/i.test(name)) return "[redacted]";
  return value.length > 0 ? "[set]" : value;
}
