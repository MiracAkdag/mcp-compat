import { stableStringify } from "../canonical.js";
import { compareSchema } from "./schema.js";
const DEFAULT_INPUT = { type: "object" };
export function compareTools(baseline, candidate, options = {}) {
    const reportDescriptions = options.reportDescriptions ?? true;
    const findings = [];
    const oldMap = new Map(baseline.map((tool) => [tool.name, tool]));
    const newMap = new Map(candidate.map((tool) => [tool.name, tool]));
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
        if (!newTool)
            continue;
        compareSchema(oldTool.inputSchema ?? DEFAULT_INPUT, newTool.inputSchema ?? DEFAULT_INPUT, "input", name, `/tools/${name}/inputSchema`, findings);
        if (oldTool.outputSchema !== undefined || newTool.outputSchema !== undefined) {
            if (oldTool.outputSchema !== undefined && newTool.outputSchema === undefined) {
                findings.push({
                    severity: "breaking",
                    code: "OUTPUT_SCHEMA_REMOVED",
                    tool: name,
                    path: `/tools/${name}/outputSchema`,
                    message: `Tool "${name}" no longer declares an outputSchema.`,
                });
            }
            else if (oldTool.outputSchema === undefined && newTool.outputSchema !== undefined) {
                findings.push({
                    severity: "review",
                    code: "OUTPUT_SCHEMA_ADDED",
                    tool: name,
                    path: `/tools/${name}/outputSchema`,
                    message: `Tool "${name}" now declares an outputSchema. Clients that validate structuredContent may start rejecting old result shapes.`,
                });
            }
            else {
                compareSchema(oldTool.outputSchema, newTool.outputSchema, "output", name, `/tools/${name}/outputSchema`, findings);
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
    }
    return {
        findings,
        baselineTools: baseline.length,
        candidateTools: candidate.length,
    };
}
function sameJson(left, right) {
    return stableStringify(left ?? null) === stableStringify(right ?? null);
}
export function worstSeverity(findings) {
    if (findings.some((finding) => finding.severity === "breaking"))
        return "breaking";
    if (findings.some((finding) => finding.severity === "review"))
        return "review";
    return "compatible";
}
