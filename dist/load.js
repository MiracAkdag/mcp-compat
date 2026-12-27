import { readFileSync } from "node:fs";
export class LoadError extends Error {
    constructor(message) {
        super(message);
        this.name = "LoadError";
    }
}
export function loadToolsFromUnknown(value, source) {
    const tools = extractTools(value);
    if (!tools) {
        throw new LoadError(`${source}: expected a lockfile, a tools/list result, { "tools": [...] }, or a bare tool array.`);
    }
    const seen = new Set();
    for (const [index, tool] of tools.entries()) {
        if (!tool || typeof tool !== "object" || Array.isArray(tool)) {
            throw new LoadError(`${source}: tools[${index}] is not an object.`);
        }
        const name = tool.name;
        if (typeof name !== "string" || name.length === 0) {
            throw new LoadError(`${source}: tools[${index}] is missing a name.`);
        }
        if (seen.has(name)) {
            throw new LoadError(`${source}: duplicate tool name "${name}".`);
        }
        seen.add(name);
    }
    return tools;
}
export function loadToolsFile(path) {
    return loadCatalogFile(path).tools;
}
export function loadCatalogFile(path) {
    let raw;
    try {
        raw = readFileSync(path, "utf8");
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new LoadError(`Cannot read ${path}: ${message}`);
    }
    let parsed;
    try {
        parsed = JSON.parse(raw);
    }
    catch {
        throw new LoadError(`${path}: file is not valid JSON.`);
    }
    const tools = loadToolsFromUnknown(parsed, path);
    return catalogFromUnknown(parsed, tools);
}
function catalogFromUnknown(value, tools) {
    const loaded = { tools };
    if (!value || typeof value !== "object" || Array.isArray(value))
        return loaded;
    const record = value;
    if (typeof record.format === "string")
        loaded.format = record.format;
    if (typeof record.protocolVersion === "string")
        loaded.protocolVersion = record.protocolVersion;
    if (record.era === "modern" || record.era === "legacy")
        loaded.era = record.era;
    if (typeof record.hash === "string")
        loaded.hash = record.hash;
    const serverInfo = readServerInfo(record.serverInfo);
    if (serverInfo)
        loaded.serverInfo = serverInfo;
    const pagination = readPagination(record.pagination);
    if (pagination)
        loaded.pagination = pagination;
    const cache = readCache(record.cache);
    if (cache)
        loaded.cache = cache;
    const launch = readLaunch(record.launch);
    if (launch)
        loaded.launch = launch;
    const auth = readAuth(record.auth);
    if (auth)
        loaded.auth = auth;
    return loaded;
}
function readServerInfo(value) {
    if (!value || typeof value !== "object" || Array.isArray(value))
        return undefined;
    const record = value;
    if (typeof record.name !== "string" || record.name.length === 0)
        return undefined;
    const info = { name: record.name };
    if (typeof record.version === "string")
        info.version = record.version;
    return info;
}
function readPagination(value) {
    if (!value || typeof value !== "object" || Array.isArray(value))
        return undefined;
    const record = value;
    if (typeof record.pages !== "number" || !Number.isFinite(record.pages))
        return undefined;
    if (typeof record.complete !== "boolean")
        return undefined;
    return { pages: record.pages, complete: record.complete };
}
function readLaunch(value) {
    if (!value || typeof value !== "object" || Array.isArray(value))
        return undefined;
    const record = value;
    if (record.transport !== "stdio" && record.transport !== "http")
        return undefined;
    const launch = { transport: record.transport };
    if (typeof record.command === "string")
        launch.command = record.command;
    if (Array.isArray(record.args) && record.args.every((item) => typeof item === "string")) {
        launch.args = record.args;
    }
    if (typeof record.cwd === "string")
        launch.cwd = record.cwd;
    if (typeof record.url === "string")
        launch.url = record.url;
    return launch;
}
function readAuth(value) {
    if (!value || typeof value !== "object" || Array.isArray(value))
        return undefined;
    const record = value;
    const auth = {};
    if (Array.isArray(record.envNames) && record.envNames.every((item) => typeof item === "string")) {
        auth.envNames = record.envNames;
    }
    if (Array.isArray(record.headerNames) && record.headerNames.every((item) => typeof item === "string")) {
        auth.headerNames = record.headerNames;
    }
    if (auth.envNames === undefined && auth.headerNames === undefined)
        return undefined;
    return auth;
}
function readCache(value) {
    if (!value || typeof value !== "object" || Array.isArray(value))
        return undefined;
    const record = value;
    const cache = {};
    if (typeof record.ttlMs === "number" && Number.isFinite(record.ttlMs))
        cache.ttlMs = record.ttlMs;
    if (typeof record.cacheScope === "string")
        cache.cacheScope = record.cacheScope;
    if (cache.ttlMs === undefined && cache.cacheScope === undefined)
        return undefined;
    return cache;
}
function extractTools(value) {
    if (Array.isArray(value))
        return value;
    if (!value || typeof value !== "object")
        return null;
    const record = value;
    if (Array.isArray(record.tools))
        return record.tools;
    const result = record.result;
    if (result && typeof result === "object" && !Array.isArray(result)) {
        const nested = result.tools;
        if (Array.isArray(nested))
            return nested;
    }
    return null;
}
