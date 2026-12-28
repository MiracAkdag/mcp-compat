import { stableStringify } from "../canonical.js";
import { compareSchema } from "./schema.js";
import type { CompareOptions, CompareResult, Finding, ToolDef } from "../types.js";

const DEFAULT_INPUT = { type: "object" };

export function compareTools(
  baseline: ToolDef[],
  candidate: ToolDef[],
  options: CompareOptions = {},
): CompareResult {
  const reportDescriptions = options.reportDescriptions ?? true;
  const findings: Finding[] = [];
  const oldMap = indexTools(baseline, "baseline");
  const newMap = indexTools(candidate, "candidate");

  for (const name of oldMap.keys()) {
    if (!newMap.has(name)) {
      findings.push({
        severity: "breaking",
        code: "TOOL_REMOVED",
        tool: name,
        path: `/tools/${name}`,
        message: `Tool "${name}" is missing from the candidate.`,
        fix: "Keep the old name as an alias, or bump a major version and document the removal.",
      });
    }
  }

  for (const name of newMap.keys()) {
    if (!oldMap.has(name)) {
      findings.push({
        severity: "compatible",
        code: "TOOL_ADDED",
        tool: name,
        path: `/tools/${name}`,
        message: `Tool "${name}" was added.`,
      });
    }
  }

  for (const [name, oldTool] of oldMap) {
    const newTool = newMap.get(name);
    if (!newTool) continue;

    compareSchema(
      oldTool.inputSchema ?? DEFAULT_INPUT,
      newTool.inputSchema ?? DEFAULT_INPUT,
      "input",
      name,
      `/tools/${name}/inputSchema`,
      findings,
    );

    if (oldTool.outputSchema !== undefined || newTool.outputSchema !== undefined) {
      if (oldTool.outputSchema !== undefined && newTool.outputSchema === undefined) {
        findings.push({
          severity: "breaking",
          code: "OUTPUT_SCHEMA_REMOVED",
          tool: name,
          path: `/tools/${name}/outputSchema`,
          message: `Tool "${name}" no longer declares an outputSchema.`,
        });
      } else if (oldTool.outputSchema === undefined && newTool.outputSchema !== undefined) {
        findings.push({
          severity: "review",
          code: "OUTPUT_SCHEMA_ADDED",
          tool: name,
          path: `/tools/${name}/outputSchema`,
          message: `Tool "${name}" now declares an outputSchema. Clients that validate structuredContent may start rejecting old result shapes.`,
        });
      } else {
        compareSchema(
          oldTool.outputSchema,
          newTool.outputSchema,
          "output",
          name,
          `/tools/${name}/outputSchema`,
          findings,
        );
      }
    }

    if (reportDescriptions && (oldTool.description ?? "") !== (newTool.description ?? "")) {
      findings.push({
        severity: "review",
        code: "DESCRIPTION_CHANGED",
        tool: name,
        path: `/tools/${name}/description`,
        message: `Description of "${name}" changed. Models choose tools from this text, so the call pattern can change even when the schema does not.`,
      });
    }

    if (!sameJson(oldTool.title, newTool.title)) {
      findings.push({
        severity: "review",
        code: "TITLE_CHANGED",
        tool: name,
        path: `/tools/${name}/title`,
        message: `Title of "${name}" changed. Hosts and models may present this label to the caller.`,
      });
    }

    if (!sameJson(oldTool.icons, newTool.icons)) {
      findings.push({
        severity: "review",
        code: "ICONS_CHANGED",
        tool: name,
        path: `/tools/${name}/icons`,
        message: `Icons of "${name}" changed. Hosts may present different artwork for this tool.`,
      });
    }

    if (!sameJson(oldTool.annotations, newTool.annotations)) {
      findings.push({
        severity: "review",
        code: "ANNOTATIONS_CHANGED",
        tool: name,
        path: `/tools/${name}/annotations`,
        message: `Annotations of "${name}" changed. Hosts may treat read-only or destructive hints differently.`,
      });
    }

    compareTaskSupport(oldTool, newTool, name, findings);
    if (!sameJson(oldTool._meta, newTool._meta)) {
      findings.push({
        severity: "review",
        code: "TOOL_META_CHANGED",
        tool: name,
        path: `/tools/${name}/_meta`,
        message: `Tool _meta of "${name}" changed. Hosts and intermediaries may key behavior off this metadata.`,
      });
    }
  }

  return {
    findings,
    baselineTools: baseline.length,
    candidateTools: candidate.length,
  };
}

function indexTools(tools: ToolDef[], side: "baseline" | "candidate"): Map<string, ToolDef> {
  const map = new Map<string, ToolDef>();
  for (const tool of tools) {
    if (map.has(tool.name)) {
      throw new Error(`Duplicate tool name "${tool.name}" in the ${side} catalog.`);
    }
    map.set(tool.name, tool);
  }
  return map;
}

function compareTaskSupport(oldTool: ToolDef, newTool: ToolDef, name: string, findings: Finding[]): void {
  const oldSupport = taskSupportOf(oldTool);
  const newSupport = taskSupportOf(newTool);
  if (normalizeTaskSupport(oldSupport) === normalizeTaskSupport(newSupport)) return;
  if (normalizeTaskSupport(newSupport) === "required" && normalizeTaskSupport(oldSupport) !== "required") {
    findings.push({
      severity: "breaking",
      code: "TASK_SUPPORT_REQUIRED",
      tool: name,
      path: `/tools/${name}/execution/taskSupport`,
      message: `Tool "${name}" now requires task-based execution. Yesterday's non-task callers cannot invoke it.`,
      fix: "Keep taskSupport optional or forbidden, or ship a new tool name.",
    });
    return;
  }
  findings.push({
    severity: "review",
    code: "TASK_SUPPORT_CHANGED",
    tool: name,
    path: `/tools/${name}/execution/taskSupport`,
    message: `execution.taskSupport of "${name}" changed from ${oldSupport ?? "absent"} to ${newSupport ?? "absent"}.`,
  });
}

function taskSupportOf(tool: ToolDef): string | undefined {
  const execution = tool.execution;
  if (!execution || typeof execution !== "object" || Array.isArray(execution)) return undefined;
  const support = (execution as Record<string, unknown>).taskSupport;
  return typeof support === "string" ? support : undefined;
}

function normalizeTaskSupport(value: string | undefined): "forbidden" | "optional" | "required" {
  if (value === "optional" || value === "required") return value;
  return "forbidden";
}

function sameJson(left: unknown, right: unknown): boolean {
  return stableStringify(left ?? null) === stableStringify(right ?? null);
}

export function worstSeverity(findings: Finding[]): "breaking" | "review" | "compatible" {
  if (findings.some((finding) => finding.severity === "breaking")) return "breaking";
  if (findings.some((finding) => finding.severity === "review")) return "review";
  return "compatible";
}
