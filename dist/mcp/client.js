import { stableStringify } from "../canonical.js";
import { LoadError, loadToolsFromUnknown } from "../load.js";
import { CaptureError } from "./errors.js";
import { assertHttpUrl, deleteSession, isModernHttpError, postHttp, redactUrl, shouldFallbackToLegacy, } from "./http.js";
import { isFailure, isRecord, isSuccess, supportedVersionsFromError, } from "./jsonrpc.js";
import { CLIENT_NAME, CLIENT_VERSION, LEGACY_PROTOCOL_VERSION, MODERN_ERROR_CODES, MODERN_PROTOCOL_VERSION, UNSUPPORTED_PROTOCOL_VERSION, clientMeta, isModernProtocol, pickSupportedVersion, readServerInfo, } from "./protocol.js";
import { StdioTransport } from "./stdio.js";
const MAX_PAGES = 256;
export async function captureStdio(target, options = {}) {
    const timeoutMs = options.timeoutMs ?? 15_000;
    const transport = new StdioTransport(target);
    const ids = { n: 0 };
    try {
        const session = await openStdioSession(transport, ids, timeoutMs);
        const listed = await listStableTools((request) => stdioCall(transport, request, timeoutMs), session, ids);
        return attachCaptureContext(toCapturedCatalog(session, listed), {
            transport: "stdio",
            stdio: target,
        });
    }
    catch (error) {
        throw withStderr(error, transport.stderrTail());
    }
    finally {
        await transport.close();
    }
}
export async function captureHttp(target, options = {}) {
    const timeoutMs = options.timeoutMs ?? 15_000;
    const ids = { n: 0 };
    assertHttpUrl(target.url);
    const http = await openHttpSession(target, ids, timeoutMs);
    try {
        const listed = await listStableTools((request) => httpCall(target, request, http, timeoutMs), http.session, ids);
        return attachCaptureContext(toCapturedCatalog(http.session, listed), {
            transport: "http",
            http: target,
        });
    }
    finally {
        if (http.sessionId) {
            await deleteSession(target, http.sessionId, http.session.protocolVersion, timeoutMs);
        }
    }
}
async function openStdioSession(transport, ids, timeoutMs) {
    const discover = await transport.request(modernRequest(ids, "server/discover", {}, MODERN_PROTOCOL_VERSION), timeoutMs);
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
            if (isFailure(retry)) {
                throw rpcError("server/discover", retry);
            }
            return modernSessionFromDiscover(retry, version);
        }
        return initializeStdio(transport, ids, timeoutMs, version);
    }
    return initializeStdio(transport, ids, timeoutMs, LEGACY_PROTOCOL_VERSION);
}
async function initializeStdio(transport, ids, timeoutMs, requested) {
    const response = await transport.request(legacyInitialize(ids, requested), timeoutMs);
    if (isFailure(response))
        throw rpcError("initialize", response);
    const session = legacySessionFromInitialize(response, requested);
    transport.notify({ jsonrpc: "2.0", method: "notifications/initialized" });
    return session;
}
async function openHttpSession(target, ids, timeoutMs) {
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
async function initializeHttp(target, ids, timeoutMs, requested) {
    const request = legacyInitialize(ids, requested);
    const exchange = await postHttp(target, request, {}, timeoutMs);
    if (!exchange.message || isFailure(exchange.message)) {
        throw new CaptureError(`Legacy initialize failed at ${redactUrl(target.url)} (HTTP ${exchange.status}).`);
    }
    const session = legacySessionFromInitialize(exchange.message, requested);
    const headers = {
        "MCP-Protocol-Version": session.protocolVersion,
    };
    if (exchange.sessionId)
        headers["MCP-Session-Id"] = exchange.sessionId;
    await postHttp(target, { jsonrpc: "2.0", method: "notifications/initialized" }, headers, timeoutMs);
    const opened = { session };
    if (exchange.sessionId)
        opened.sessionId = exchange.sessionId;
    return opened;
}
async function listStableTools(call, session, ids) {
    const first = await listAllTools(call, session, ids);
    const second = await listAllTools(call, session, ids);
    if (stableStringify(first.tools) !== stableStringify(second.tools)) {
        throw new CaptureError("tools/list is not stable: two listings of the same server disagreed on names, schemas, descriptions, or _meta.");
    }
    return first;
}
async function listAllTools(call, session, ids) {
    const tools = [];
    const seenCursors = new Set();
    let cursor;
    let pages = 0;
    let cache;
    while (true) {
        pages += 1;
        if (pages > MAX_PAGES) {
            throw new CaptureError(`tools/list exceeded ${MAX_PAGES} pages.`);
        }
        const params = {};
        if (cursor !== undefined)
            params.cursor = cursor;
        const request = session.era === "modern"
            ? modernRequest(ids, "tools/list", params, session.protocolVersion)
            : legacyRequest(ids, "tools/list", params);
        const response = await call(request);
        if (isFailure(response))
            throw rpcError("tools/list", response);
        if (!isSuccess(response) || !isRecord(response.result) || !Array.isArray(response.result.tools)) {
            throw new CaptureError("tools/list did not return a tools array.");
        }
        try {
            tools.push(...loadToolsFromUnknown({ tools: response.result.tools }, "tools/list"));
        }
        catch (error) {
            const message = error instanceof LoadError || error instanceof Error ? error.message : String(error);
            throw new CaptureError(message);
        }
        const pageCache = readCache(response.result);
        if (pageCache)
            cache = pageCache;
        const next = response.result.nextCursor;
        if (next === undefined || next === null)
            break;
        if (typeof next !== "string") {
            throw new CaptureError("tools/list nextCursor must be a string.");
        }
        if (seenCursors.has(next)) {
            throw new CaptureError("tools/list repeated a pagination cursor.");
        }
        seenCursors.add(next);
        cursor = next;
    }
    const names = new Set();
    for (const tool of tools) {
        if (names.has(tool.name)) {
            throw new CaptureError(`Server listed duplicate tool name "${tool.name}".`);
        }
        names.add(tool.name);
    }
    const listed = {
        tools: tools.sort((a, b) => a.name.localeCompare(b.name)),
        pagination: { pages, complete: true },
    };
    if (cache)
        listed.cache = cache;
    return listed;
}
function toCapturedCatalog(session, listed) {
    const catalog = {
        protocolVersion: session.protocolVersion,
        era: session.era,
        pagination: listed.pagination,
        tools: listed.tools,
    };
    if (session.serverInfo)
        catalog.serverInfo = session.serverInfo;
    if (listed.cache)
        catalog.cache = listed.cache;
    return catalog;
}
function attachCaptureContext(catalog, target) {
    if (target.transport === "stdio") {
        const launch = {
            transport: "stdio",
            command: target.stdio.command,
            args: [...target.stdio.args],
        };
        if (target.stdio.cwd)
            launch.cwd = target.stdio.cwd;
        catalog.launch = launch;
        const envNames = Object.keys(target.stdio.env ?? {}).sort();
        if (envNames.length > 0)
            catalog.auth = { envNames };
        return catalog;
    }
    catalog.launch = {
        transport: "http",
        url: redactUrl(target.http.url),
    };
    const headerNames = Object.keys(target.http.headers ?? {})
        .map((name) => name.toLowerCase())
        .sort();
    if (headerNames.length > 0)
        catalog.auth = { headerNames };
    return catalog;
}
function readCache(result) {
    const cache = {};
    if (typeof result.ttlMs === "number" && Number.isFinite(result.ttlMs))
        cache.ttlMs = result.ttlMs;
    if (typeof result.cacheScope === "string")
        cache.cacheScope = result.cacheScope;
    if (cache.ttlMs === undefined && cache.cacheScope === undefined)
        return undefined;
    return cache;
}
async function stdioCall(transport, request, timeoutMs) {
    return transport.request(request, timeoutMs);
}
async function httpCall(target, request, http, timeoutMs) {
    const headers = http.session.era === "modern"
        ? modernHeaders(http.session.protocolVersion, request.method)
        : legacyHeaders(http.session.protocolVersion, http.sessionId);
    const exchange = await postHttp(target, request, headers, timeoutMs);
    if (!exchange.message) {
        throw new CaptureError(`HTTP ${exchange.status} from ${redactUrl(target.url)} had no JSON-RPC response.`);
    }
    return exchange.message;
}
function modernSessionFromDiscover(message, requested = MODERN_PROTOCOL_VERSION) {
    if (!isSuccess(message) || !isRecord(message.result)) {
        throw new CaptureError("server/discover did not return a result.");
    }
    const versions = Array.isArray(message.result.supportedVersions)
        ? message.result.supportedVersions.filter((item) => typeof item === "string")
        : [requested];
    const protocolVersion = pickSupportedVersion(versions) ?? requested;
    if (!isModernProtocol(protocolVersion) && versions.length > 0 && !versions.includes(protocolVersion)) {
        throw new CaptureError("Server does not share a protocol version with mcp-compat.");
    }
    const session = {
        protocolVersion: isModernProtocol(protocolVersion) ? protocolVersion : requested,
        era: "modern",
    };
    const serverInfo = readServerInfo(message.result._meta) ?? readServerInfo(message.result.serverInfo);
    if (serverInfo)
        session.serverInfo = serverInfo;
    return session;
}
function legacySessionFromInitialize(message, requested) {
    if (!isSuccess(message) || !isRecord(message.result)) {
        throw new CaptureError("initialize did not return a result.");
    }
    const protocolVersion = typeof message.result.protocolVersion === "string" ? message.result.protocolVersion : requested;
    if (isModernProtocol(protocolVersion)) {
        throw new CaptureError("Server negotiated a modern protocol version through the legacy handshake.");
    }
    const session = { protocolVersion, era: "legacy" };
    const serverInfo = readServerInfo(message.result.serverInfo);
    if (serverInfo)
        session.serverInfo = serverInfo;
    return session;
}
function modernRequest(ids, method, params, protocolVersion) {
    ids.n += 1;
    return {
        jsonrpc: "2.0",
        id: ids.n,
        method,
        params: { ...params, _meta: clientMeta(protocolVersion) },
    };
}
function legacyRequest(ids, method, params) {
    ids.n += 1;
    const request = { jsonrpc: "2.0", id: ids.n, method };
    if (Object.keys(params).length > 0)
        request.params = params;
    return request;
}
function legacyInitialize(ids, protocolVersion) {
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
function modernHeaders(protocolVersion, method) {
    return {
        "MCP-Protocol-Version": protocolVersion,
        "Mcp-Method": method,
    };
}
function legacyHeaders(protocolVersion, sessionId) {
    const headers = { "MCP-Protocol-Version": protocolVersion };
    if (sessionId)
        headers["MCP-Session-Id"] = sessionId;
    return headers;
}
function retryVersion(message) {
    if (!isFailure(message))
        return LEGACY_PROTOCOL_VERSION;
    if (message.error.code !== UNSUPPORTED_PROTOCOL_VERSION) {
        throw rpcError("protocol", message);
    }
    const picked = pickSupportedVersion(supportedVersionsFromError(message.error));
    if (!picked) {
        throw new CaptureError("Server does not share a protocol version with mcp-compat.");
    }
    return picked;
}
function rpcError(method, message) {
    if (!isFailure(message))
        return new CaptureError(`${method} failed.`);
    return new CaptureError(`${method} failed: ${message.error.message}`);
}
function withStderr(error, stderrTail) {
    if (error instanceof CaptureError) {
        if (!error.stderrTail && stderrTail)
            return new CaptureError(error.message, stderrTail);
        return error;
    }
    const message = error instanceof Error ? error.message : String(error);
    return new CaptureError(message, stderrTail);
}
