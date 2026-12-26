#!/usr/bin/env node
import { compareTools, worstSeverity } from "./compat/tools.js";
import { LoadError, loadToolsFile } from "./load.js";
import { formatJson, formatText } from "./report.js";

const HELP = `mcp-compat — can yesterday's MCP clients still call today's tools?

Usage:
  mcp-compat compare <baseline.json> <candidate.json> [options]

Options:
  --json                 Print machine-readable findings
  --fail-on <level>      breaking | review | never   (default: breaking)
  --ignore-descriptions  Do not report description changes
  -h, --help             Show this help

Exit codes:
  0  compatible at the chosen fail-on level
  1  findings at or above the fail-on level
  2  usage or input error

Accepted input shapes:
  { "tools": [ ... ] }
  { "result": { "tools": [ ... ] } }
  [ ... ]
`;

export function main(argv: string[]): number {
  const args = argv.slice(2);
  if (args.length === 0 || args.includes("-h") || args.includes("--help")) {
    process.stdout.write(HELP);
    return args.length === 0 ? 2 : 0;
  }

  if (args[0] !== "compare") {
    process.stderr.write(`Unknown command: ${args[0]}\n\n${HELP}`);
    return 2;
  }

  const json = args.includes("--json");
  const ignoreDescriptions = args.includes("--ignore-descriptions");
  const failOn = readFlag(args, "--fail-on") ?? "breaking";
  if (failOn !== "breaking" && failOn !== "review" && failOn !== "never") {
    process.stderr.write(`Invalid --fail-on value: ${failOn}\n`);
    return 2;
  }

  const files = args.filter((arg, index) => {
    if (arg.startsWith("-")) return false;
    if (index > 0 && args[index - 1] === "--fail-on") return false;
    return arg !== "compare";
  });

  if (files.length !== 2) {
    process.stderr.write(`compare needs a baseline file and a candidate file.\n\n${HELP}`);
    return 2;
  }

  try {
    const baseline = loadToolsFile(files[0]!);
    const candidate = loadToolsFile(files[1]!);
    const result = compareTools(baseline, candidate, { reportDescriptions: !ignoreDescriptions });
    process.stdout.write(json ? formatJson(result) : `${formatText(result)}\n`);

    if (failOn === "never") return 0;
    const worst = worstSeverity(result.findings);
    if (worst === "breaking") return 1;
    if (failOn === "review" && worst === "review") return 1;
    return 0;
  } catch (error) {
    const message = error instanceof LoadError || error instanceof Error ? error.message : String(error);
    process.stderr.write(`${message}\n`);
    return 2;
  }
}

function readFlag(args: string[], name: string): string | undefined {
  const index = args.indexOf(name);
  if (index === -1) return undefined;
  return args[index + 1];
}

const isDirectRun = process.argv[1] && /cli\.(js|ts)$/.test(process.argv[1].replaceAll("\\", "/"));
if (isDirectRun) {
  process.exitCode = main(process.argv);
}
