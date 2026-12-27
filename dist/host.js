import { readFileSync } from "node:fs";
export const HOST_IDS = ["claude-code", "cursor", "vscode", "raw"];
/** Claude Code assembled `mcp__<server>__<tool>` hard drop. Over this length the tool is omitted. */
export const CLAUDE_CODE_NAME_LIMIT = 128;
/**
 * Cursor combined server-key + tool-name warning budget.
 * Exceeding it is `review` here: later staff notes said the tool can still work
 * after a warning, and this module does not emulate hash truncation.
 */
export const CURSOR_NAME_WARNING_BUDGET = 60;
/**
 * VS Code MCP tool-id budget (`McpToolName.MaxLength`).
 * This module flags rewritten tool names over 64 as `review`. It does not
 * emulate prefix generation or the 64-character slice.
 */
export const VSCODE_NAME_BUDGET = 64;
export class HostCatalogError extends Error {
    constructor(message) {
        super(message);
        this.name = "HostCatalogError";
    }
}
/**
 * Apply documented name rewrite and budget rules for a named host.
 * Schemas are copied unchanged. This is not a full host emulator.
 */
export function assembleHostCatalog(input) {
    if (!isHostId(input.host)) {
        throw new HostCatalogError(`Unknown host "${String(input.host)}".`);
    }
    if (typeof input.serverKey !== "string") {
        throw new HostCatalogError("serverKey must be a string.");
    }
    if (!Array.isArray(input.tools)) {
        throw new HostCatalogError("tools must be an array.");
    }
    const findings = [];
    const survivors = [];
    for (const tool of input.tools) {
        assertTool(tool);
        const assembledName = rewriteName(input.host, input.serverKey, tool.name);
        const assembled = copyTool(tool, assembledName);
        if (input.host !== "raw") {
            const sanitizerPath = sanitizerSchemaPath(tool);
            if (sanitizerPath) {
                findings.push(sanitizerFinding(input.host, tool.name, assembledName, sanitizerPath));
            }
        }
        if (input.host === "claude-code" && assembledName.length > CLAUDE_CODE_NAME_LIMIT) {
            findings.push({
                severity: "breaking",
                code: "HOST_TOOL_DROPPED",
                tool: tool.name,
                path: `/tools/${tool.name}`,
                message: `Claude Code omits "${assembledName}" because the assembled name is ${assembledName.length} characters and the documented limit is ${CLAUDE_CODE_NAME_LIMIT}.`,
                fix: "Shorten the tool name or the MCP server key so mcp__<server>__<tool> stays within 128 characters.",
            });
            continue;
        }
        if (input.host === "cursor") {
            const combined = input.serverKey.length + assembledName.length;
            if (combined > CURSOR_NAME_WARNING_BUDGET) {
                findings.push({
                    severity: "review",
                    code: "HOST_NAME_BUDGET",
                    tool: tool.name,
                    path: `/tools/${tool.name}`,
                    message: `Cursor combined server key plus tool name is ${combined} characters, over the ${CURSOR_NAME_WARNING_BUDGET}-character warning budget used by this checker. The assembled catalog keeps "${assembledName}"; this module does not emulate Cursor truncation.`,
                    fix: "Shorten the tool name or the MCP server key so server key length plus tool name length stays within 60 characters.",
                });
            }
        }
        if (input.host === "vscode" && assembledName.length > VSCODE_NAME_BUDGET) {
            findings.push({
                severity: "review",
                code: "HOST_NAME_BUDGET",
                tool: tool.name,
                path: `/tools/${tool.name}`,
                message: `VS Code rewritten tool name "${assembledName}" is ${assembledName.length} characters, over the ${VSCODE_NAME_BUDGET}-character budget. This checker does not slice the name or build the mcp_ prefix.`,
                fix: "Shorten the tool name so the rewritten name stays within 64 characters.",
            });
        }
        survivors.push({ original: tool, assembled });
    }
    return {
        tools: resolveCollisions(survivors, findings),
        findings,
    };
}
/** Parse the tiny fixture shape `{ host, serverKey, tools }`. */
export function loadHostCatalogFromUnknown(value, source) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new HostCatalogError(`${source}: expected { host, serverKey, tools }.`);
    }
    const record = value;
    if (!isHostId(record.host)) {
        throw new HostCatalogError(`${source}: host must be one of ${HOST_IDS.join(", ")}.`);
    }
    if (typeof record.serverKey !== "string") {
        throw new HostCatalogError(`${source}: serverKey must be a string.`);
    }
    if (!Array.isArray(record.tools)) {
        throw new HostCatalogError(`${source}: tools must be an array.`);
    }
    const tools = record.tools.map((entry, index) => {
        if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
            throw new HostCatalogError(`${source}: tools[${index}] is not an object.`);
        }
        const name = entry.name;
        if (typeof name !== "string" || name.length === 0) {
            throw new HostCatalogError(`${source}: tools[${index}] is missing a name.`);
        }
        return entry;
    });
    return { host: record.host, serverKey: record.serverKey, tools };
}
export function loadHostCatalogFile(path) {
    let raw;
    try {
        raw = readFileSync(path, "utf8");
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new HostCatalogError(`Cannot read ${path}: ${message}`);
    }
    let parsed;
    try {
        parsed = JSON.parse(raw);
    }
    catch {
        throw new HostCatalogError(`${path}: file is not valid JSON.`);
    }
    return loadHostCatalogFromUnknown(parsed, path);
}
function resolveCollisions(survivors, findings) {
    const groups = new Map();
    for (const item of survivors) {
        const list = groups.get(item.assembled.name);
        if (list)
            list.push(item);
        else
            groups.set(item.assembled.name, [item]);
    }
    const kept = new Set();
    for (const [assembledName, group] of groups) {
        const first = group[0];
        if (!first)
            continue;
        kept.add(first);
        if (group.length === 1)
            continue;
        const originals = group.map((item) => `"${item.original.name}"`).join(", ");
        findings.push({
            severity: "breaking",
            code: "HOST_NAME_COLLISION",
            tool: first.original.name,
            path: `/tools/${first.original.name}`,
            message: `Tools ${originals} assemble to the same host name "${assembledName}". Later tools are omitted from the assembled catalog.`,
            fix: "Rename the colliding tools so each host-visible name is unique after the documented rewrite.",
        });
    }
    return survivors.filter((item) => kept.has(item)).map((item) => item.assembled);
}
function rewriteName(host, serverKey, toolName) {
    switch (host) {
        case "claude-code":
            return `mcp__${sanitizeClaudeServerKey(serverKey)}__${toolName}`;
        case "cursor":
        case "vscode":
            return toolName.replaceAll(".", "_");
        case "raw":
            return toolName;
    }
}
/** Claude Code replaces server-key characters outside `[A-Za-z0-9_-]` with `_`. */
function sanitizeClaudeServerKey(serverKey) {
    return serverKey.replaceAll(/[^A-Za-z0-9_-]/g, "_");
}
function copyTool(tool, name) {
    return { ...tool, name };
}
function sanitizerSchemaPath(tool) {
    if (schemaHasRefOrDefs(tool.inputSchema))
        return `/tools/${tool.name}/inputSchema`;
    if (schemaHasRefOrDefs(tool.outputSchema))
        return `/tools/${tool.name}/outputSchema`;
    return undefined;
}
function schemaHasRefOrDefs(schema) {
    if (schema === undefined || typeof schema === "boolean")
        return false;
    return valueHasRefOrDefs(schema);
}
function valueHasRefOrDefs(value) {
    if (!value || typeof value !== "object")
        return false;
    if (Array.isArray(value))
        return value.some(valueHasRefOrDefs);
    const record = value;
    if (Object.prototype.hasOwnProperty.call(record, "$ref") || Object.prototype.hasOwnProperty.call(record, "$defs")) {
        return true;
    }
    return Object.values(record).some(valueHasRefOrDefs);
}
function sanitizerFinding(host, originalName, assembledName, path) {
    return {
        severity: "review",
        code: "HOST_SANITIZER_UNPROVEN",
        tool: originalName,
        path,
        message: `Tool "${assembledName}" on host "${host}" has $ref or $defs. This checker does not rewrite schemas and cannot prove whether the host strips those keywords.`,
        fix: "Inline $defs/$ref on the server, or review the schema the named host actually presents.",
    };
}
function assertTool(tool) {
    if (!tool || typeof tool !== "object" || typeof tool.name !== "string" || tool.name.length === 0) {
        throw new HostCatalogError("Each tool must be an object with a non-empty name.");
    }
}
function isHostId(value) {
    return typeof value === "string" && HOST_IDS.includes(value);
}
