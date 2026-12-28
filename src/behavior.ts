import { stableStringify } from "./canonical.js";
import { CaptureError } from "./mcp/errors.js";
import { isFailure, isRecord, isSuccess, type JsonRpcMessage } from "./mcp/jsonrpc.js";
import { captureCatalog, type SnapshotTarget } from "./snapshot.js";
import type { Finding, ToolDef } from "./types.js";
import { generateMinimalArgs, requiredPropertyNames } from "./behavior/args.js";
import { openCallSession, type CallSession } from "./behavior/session.js";
import { validateStructuredContent } from "./behavior/validate.js";

type ErrorChannel = "jsonrpc-error" | "isError" | "success";

export interface BehaviorOptions {
  target: SnapshotTarget;
  allowlist: string[];
  /** When omitted, the check is a dry run and no tool is invoked. */
  dryRun?: boolean;
  timeoutMs?: number;
}

export interface BehaviorToolReport {
  name: string;
  argsGenerated: boolean;
  arguments?: Record<string, unknown>;
  called: boolean;
  skipped?: string;
}

export interface BehaviorResult {
  dryRun: boolean;
  protocolVersion: string;
  era: "modern" | "legacy";
  findings: Finding[];
  tools: BehaviorToolReport[];
}

export class BehaviorError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BehaviorError";
  }
}

export async function runBehaviorCheck(options: BehaviorOptions): Promise<BehaviorResult> {
  const allowlist = normalizeAllowlist(options.allowlist);
  if (allowlist.length === 0) {
    throw new BehaviorError("behavior requires a non-empty allowlist of tool names.");
  }

  const dryRun = options.dryRun ?? true;
  const timeoutMs = options.timeoutMs ?? 15_000;
  const catalog = await captureCatalog(options.target, { timeoutMs });
  const byName = new Map(catalog.tools.map((tool) => [tool.name, tool]));
  const findings: Finding[] = [];
  const tools: BehaviorToolReport[] = [];

  if (dryRun) {
    for (const name of allowlist) {
      tools.push(dryRunTool(name, byName.get(name), findings));
    }
    return {
      dryRun: true,
      protocolVersion: catalog.protocolVersion,
      era: catalog.era,
      findings,
      tools,
    };
  }

  const session = await openCallSession(options.target, timeoutMs);
  try {
    for (const name of allowlist) {
      const report = await liveTool(name, byName.get(name), session, timeoutMs, findings);
      tools.push(report);
      if (report.skipped === "process-crashed") break;
    }
  } finally {
    await session.close();
  }

  return {
    dryRun: false,
    protocolVersion: catalog.protocolVersion,
    era: catalog.era,
    findings,
    tools,
  };
}

function normalizeAllowlist(allowlist: string[]): string[] {
  if (!Array.isArray(allowlist)) {
    throw new BehaviorError("behavior requires a non-empty allowlist of tool names.");
  }
  const seen = new Set<string>();
  const names: string[] = [];
  for (const item of allowlist) {
    if (typeof item !== "string" || item.trim().length === 0) {
      throw new BehaviorError("Allowlist entries must be non-empty tool names.");
    }
    const name = item.trim();
    if (seen.has(name)) continue;
    seen.add(name);
    names.push(name);
  }
  return names;
}

function dryRunTool(name: string, tool: ToolDef | undefined, findings: Finding[]): BehaviorToolReport {
  if (!tool) {
    findings.push(missingTool(name));
    return { name, argsGenerated: false, called: false, skipped: "missing" };
  }

  const generated = generateMinimalArgs(tool.inputSchema);
  if (!generated.ok) {
    findings.push(unproven(name, generated.reason));
    return { name, argsGenerated: false, called: false, skipped: "args-unproven" };
  }
  return {
    name,
    argsGenerated: true,
    arguments: generated.value,
    called: false,
    skipped: "dry-run",
  };
}

async function liveTool(
  name: string,
  tool: ToolDef | undefined,
  session: CallSession,
  timeoutMs: number,
  findings: Finding[],
): Promise<BehaviorToolReport> {
  if (!tool) {
    findings.push(missingTool(name));
    return { name, argsGenerated: false, called: false, skipped: "missing" };
  }

  const generated = generateMinimalArgs(tool.inputSchema);
  const report: BehaviorToolReport = {
    name,
    argsGenerated: generated.ok,
    called: false,
  };
  if (generated.ok) report.arguments = generated.value;
  else findings.push(unproven(name, generated.reason));

  if (generated.ok) {
    const outcome = await invoke(session, name, generated.value, timeoutMs);
    report.called = true;
    if (outcome.kind === "crashed") {
      findings.push(crashed(name, "The server process ended during tools/call.", "/tools/" + name));
      report.skipped = "process-crashed";
      return report;
    }
    if (outcome.kind === "timeout") throw outcome.error;
    const channel = outcome.kind === "error" ? "jsonrpc-error" : resultChannel(outcome.message);
    if (channel === "jsonrpc-error" || channel === "isError") {
      findings.push({
        severity: "breaking",
        code: "BEHAVIOR_CALL_FAILED",
        tool: name,
        path: `/tools/${name}`,
        message: callFailureMessage(name, outcome, channel),
        fix: "Return a successful tools/call result for arguments that satisfy inputSchema.",
      });
    } else {
      checkOutput(tool, outcome.message, findings);
    }
  } else {
    report.skipped = "args-unproven";
  }

  const required = requiredPropertyNames(tool.inputSchema);
  if (required.length === 0) return report;

  const invalid = await invoke(session, name, {}, timeoutMs);
  report.called = true;
  if (invalid.kind === "crashed") {
    findings.push(
      crashed(name, "The server process ended after an invalid tools/call.", `/tools/${name}/arguments`),
    );
    report.skipped = "process-crashed";
    return report;
  }
  if (invalid.kind === "timeout") throw invalid.error;
  if (invalid.kind === "success" && !resultIsError(invalid.message)) {
    findings.push({
      severity: "breaking",
      code: "BEHAVIOR_INVALID_ARGS_ACCEPTED",
      tool: name,
      path: `/tools/${name}/arguments`,
      message: `Tool "${name}" succeeded when a required argument was omitted.`,
      fix: "Reject missing required arguments with a JSON-RPC error or isError: true.",
    });
  }

  try {
    await session.ping(timeoutMs);
  } catch (error) {
    if (isProcessCrash(error)) {
      findings.push(
        crashed(name, "The server process did not stay alive after an invalid tools/call.", `/tools/${name}`),
      );
      report.skipped = "process-crashed";
      return report;
    }
    throw error;
  }

  return report;
}

type InvokeOutcome =
  | { kind: "success"; message: JsonRpcMessage }
  | { kind: "error"; message: JsonRpcMessage }
  | { kind: "crashed"; error: CaptureError }
  | { kind: "timeout"; error: CaptureError };

async function invoke(
  session: CallSession,
  name: string,
  args: Record<string, unknown>,
  timeoutMs: number,
): Promise<InvokeOutcome> {
  try {
    const message = await session.callTool(name, args, timeoutMs);
    if (isFailure(message)) return { kind: "error", message };
    return { kind: "success", message };
  } catch (error) {
    if (isProcessCrash(error)) {
      return { kind: "crashed", error: error instanceof CaptureError ? error : new CaptureError(String(error)) };
    }
    if (error instanceof CaptureError && /Timed out/.test(error.message)) {
      return { kind: "timeout", error };
    }
    throw error;
  }
}

function checkOutput(tool: ToolDef, message: JsonRpcMessage, findings: Finding[]): void {
  if (tool.outputSchema === undefined) return;
  if (resultChannel(message) !== "success") return;
  if (!isSuccess(message) || !isRecord(message.result)) {
    findings.push(contentMissing(tool.name));
    findings.push(structuredContentMissing(tool.name));
    return;
  }

  const result = message.result;
  const content = result.content;
  if (!Array.isArray(content)) {
    findings.push(contentMissing(tool.name));
  }

  const structured = result.structuredContent;
  if (!("structuredContent" in result) || structured === undefined) {
    findings.push(structuredContentMissing(tool.name));
    return;
  }

  const issues = validateStructuredContent(tool.outputSchema, structured);
  for (const issue of issues) {
    findings.push({
      severity: "breaking",
      code: "BEHAVIOR_OUTPUT_MISMATCH",
      tool: tool.name,
      path: `/tools/${tool.name}${issue.path}`,
      message: issue.message,
      fix: "Return structuredContent that satisfies the declared outputSchema.",
    });
  }

  if (!Array.isArray(content)) return;
  const parsed = singleJsonTextEntry(content);
  if (parsed === undefined) return;
  if (stableStringify(parsed) !== stableStringify(structured)) {
    findings.push({
      severity: "review",
      code: "BEHAVIOR_CONTENT_MISMATCH",
      tool: tool.name,
      path: `/tools/${tool.name}/content`,
      message: `Tool "${tool.name}" structuredContent ${shortJson(structured)} disagrees with content JSON ${shortJson(parsed)}.`,
      fix: "Return the same JSON value in structuredContent and in the text content entry.",
    });
  }
}

function resultChannel(message: JsonRpcMessage): ErrorChannel {
  try {
    if (isFailure(message)) return "jsonrpc-error";
    if (resultIsError(message)) return "isError";
    if (isSuccess(message)) return "success";
    return "jsonrpc-error";
  } catch {
    return "jsonrpc-error";
  }
}

function resultIsError(message: JsonRpcMessage): boolean {
  return isSuccess(message) && isRecord(message.result) && message.result.isError === true;
}

function singleJsonTextEntry(content: unknown[]): unknown | undefined {
  const parsed: unknown[] = [];
  for (const entry of content) {
    if (!isRecord(entry) || entry.type !== "text" || typeof entry.text !== "string") continue;
    try {
      parsed.push(JSON.parse(entry.text) as unknown);
    } catch {
      // Non-JSON text is not comparable to structuredContent.
    }
  }
  return parsed.length === 1 ? parsed[0] : undefined;
}

function contentMissing(name: string): Finding {
  return {
    severity: "breaking",
    code: "BEHAVIOR_CONTENT_MISSING",
    tool: name,
    path: `/tools/${name}/content`,
    message: `Tool "${name}" succeeded without a content array. The MCP tools/call result requires content.`,
    fix: "Return a content array on every successful tools/call result.",
  };
}

function structuredContentMissing(name: string): Finding {
  return {
    severity: "breaking",
    code: "BEHAVIOR_STRUCTURED_CONTENT_MISSING",
    tool: name,
    path: `/tools/${name}/structuredContent`,
    message: `Tool "${name}" declares outputSchema but returned no structuredContent on a non-error call.`,
    fix: "Return structuredContent that satisfies outputSchema on every successful tools/call.",
  };
}

function shortJson(value: unknown): string {
  const text = JSON.stringify(value);
  return text.length > 80 ? `${text.slice(0, 77)}...` : text;
}

function callFailureMessage(name: string, outcome: InvokeOutcome, channel: ErrorChannel): string {
  if (outcome.kind === "error") {
    const detail = isFailure(outcome.message) ? outcome.message.error.message : "JSON-RPC error";
    return `Tool "${name}" failed with a proven argument object: ${detail}`;
  }
  if (channel === "isError") {
    return `Tool "${name}" returned isError: true for a proven argument object.`;
  }
  return `Tool "${name}" failed with a proven argument object.`;
}

function isProcessCrash(error: unknown): boolean {
  if (!(error instanceof CaptureError)) return false;
  return /ended before|process ended|Cannot start/i.test(error.message);
}

function missingTool(name: string): Finding {
  return {
    severity: "breaking",
    code: "BEHAVIOR_TOOL_MISSING",
    tool: name,
    path: `/tools/${name}`,
    message: `Allowlisted tool "${name}" is not in the captured catalog.`,
    fix: "Remove the name from the allowlist, or restore the tool.",
  };
}

function unproven(name: string, reason: string): Finding {
  return {
    severity: "review",
    code: "BEHAVIOR_ARGS_UNPROVEN",
    tool: name,
    path: `/tools/${name}/inputSchema`,
    message: reason,
    fix: "Use a closed object schema whose required properties are string, number, integer, boolean, enum, or const.",
  };
}

function crashed(name: string, message: string, path: string): Finding {
  return {
    severity: "breaking",
    code: "BEHAVIOR_PROCESS_CRASHED",
    tool: name,
    path,
    message,
    fix: "Keep the server process alive after tools/call, including invalid arguments.",
  };
}
