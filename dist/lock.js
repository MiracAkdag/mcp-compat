import { writeFileSync } from "node:fs";
import { sha256Hex, stableStringify } from "./canonical.js";
export const LOCKFILE_FORMAT = "mcp-catalog-compat.lock.v1";
export function hashCatalogFields(catalog) {
    const payload = {
        protocolVersion: catalog.protocolVersion,
        era: catalog.era,
        tools: catalog.tools,
    };
    if (catalog.serverInfo)
        payload.serverInfo = catalog.serverInfo;
    return sha256Hex(stableStringify(payload));
}
export function toLockfile(catalog) {
    const tools = [...catalog.tools].sort((a, b) => a.name.localeCompare(b.name));
    const lock = {
        format: LOCKFILE_FORMAT,
        protocolVersion: catalog.protocolVersion,
        era: catalog.era,
        pagination: catalog.pagination,
        tools,
        hash: hashCatalogFields({
            protocolVersion: catalog.protocolVersion,
            era: catalog.era,
            tools,
            ...(catalog.serverInfo ? { serverInfo: catalog.serverInfo } : {}),
        }),
    };
    if (catalog.serverInfo)
        lock.serverInfo = catalog.serverInfo;
    if (catalog.cache)
        lock.cache = catalog.cache;
    if (catalog.launch)
        lock.launch = catalog.launch;
    if (catalog.auth)
        lock.auth = catalog.auth;
    return lock;
}
export function compareCaptureContext(baseline, candidate) {
    const findings = [];
    if (baseline.launch && stableStringify(baseline.launch) !== stableStringify(candidate.launch ?? {})) {
        findings.push({
            severity: "review",
            code: "LAUNCH_PROFILE_CHANGED",
            path: "/launch",
            message: "Launch profile changed. The two catalogs may not have been listed the same way.",
            fix: "Recapture the baseline with the same command, arguments, working directory, or URL.",
        });
    }
    if (baseline.auth && stableStringify(baseline.auth) !== stableStringify(candidate.auth ?? {})) {
        findings.push({
            severity: "review",
            code: "AUTH_CONTEXT_CHANGED",
            path: "/auth",
            message: "Auth context changed. A scoped tools/list can differ when header or environment names change.",
            fix: "Check with the same --header or --env names used to capture the baseline. Values are not stored.",
        });
    }
    return findings;
}
export function serializeLockfile(catalog) {
    return stableStringify(toLockfile(catalog));
}
export function writeLockfile(path, catalog) {
    writeFileSync(path, serializeLockfile(catalog), "utf8");
}
