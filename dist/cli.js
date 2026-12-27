#!/usr/bin/env node
import { copyFileSync, existsSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { BehaviorError, runBehaviorCheck } from "./behavior.js";
import { compareTools, worstSeverity } from "./compat/tools.js";
import { assembleHostCatalog, HOST_IDS, HostCatalogError, loadHostCatalogFile, } from "./host.js";
import { LoadError, loadCatalogFile, loadToolsFile } from "./load.js";
import { compareCaptureContext } from "./lock.js";
import { CaptureError } from "./mcp/errors.js";
import { formatJson, formatMarkdown, formatSarif, formatText } from "./report.js";
import { captureCatalog, serializeCatalog, writeCatalog } from "./snapshot.js";
const CLI_NAME = "mcp-catalog-compat";
const HELP = `${CLI_NAME} — can yesterday's MCP clients still call today's tools?

Usage:
  ${CLI_NAME} demo [breaking|optional-add|description-only|live] [options]
  ${CLI_NAME} compare <baseline.json> <candidate.json> [options]
  ${CLI_NAME} compare examples/baseline.json examples/breaking.json
  ${CLI_NAME} snapshot [options] -- <command> [args...]
  ${CLI_NAME} snapshot --http <url> [options]
  ${CLI_NAME} check <baseline.json> [options] -- <command> [args...]
  ${CLI_NAME} check <baseline.json> --http <url> [options]
  ${CLI_NAME} update <baseline.json> [options] -- <command> [args...]
  ${CLI_NAME} update <baseline.json> --http <url> [options]
  ${CLI_NAME} host <baseline.json> <candidate.json> --host <id> --server-key <key> [options]
  ${CLI_NAME} behavior --allow <tool> [options] -- <command> [args...]
  ${CLI_NAME} behavior --allow <tool> --http <url> [options]

Compare options:
  --json                 Print machine-readable findings
  --markdown             Print a Markdown findings table
  --sarif                Print SARIF 2.1.0 findings
  --fail-on <level>      breaking | review | never   (default: breaking)
  --ignore-descriptions  Do not report description changes

Live options:
  --http <url>           Capture a Streamable HTTP server
  --header <Name:Value>  Extra HTTP header; repeatable. Values are never printed
  --env <NAME[=VALUE]>   Extra process environment for a stdio server
  --out <file>           Write a canonical lockfile (snapshot)
  --timeout <ms>         Per-request timeout (default: 15000)
  --verbose              Include captured server stderr on failure

Host options:
  --host <id>            claude-code | cursor | vscode | raw
  --server-key <key>     MCP server key used by the named host

Behavior options:
  --allow <tool>         Allowlisted tool name; repeatable. Required.
  --call                 Invoke allowlisted tools. Default is dry-run.

Exit codes:
  0  compatible at the chosen fail-on level, or snapshot succeeded
  1  findings at or above the fail-on level
  2  usage or input error

Accepted catalog shapes:
  { "tools": [ ... ] }
  { "result": { "tools": [ ... ] } }
  [ ... ]
  a lockfile written by snapshot
`;
export async function main(argv) {
    const args = argv.slice(2);
    if (args.length === 0 || args.includes("-h") || args.includes("--help")) {
        process.stdout.write(HELP);
        return args.length === 0 ? 2 : 0;
    }
    const command = args[0];
    try {
        if (command === "demo")
            return await runDemo(args.slice(1));
        if (command === "compare")
            return runCompare(args.slice(1));
        if (command === "snapshot")
            return await runSnapshot(args.slice(1));
        if (command === "check")
            return await runCheck(args.slice(1));
        if (command === "update")
            return await runUpdate(args.slice(1));
        if (command === "host")
            return runHost(args.slice(1));
        if (command === "behavior")
            return await runBehavior(args.slice(1));
        process.stderr.write(`Unknown command: ${command}\n\n${HELP}`);
        return 2;
    }
    catch (error) {
        return writeFailure(error, args.includes("--verbose"));
    }
}
const DEMO_CASES = {
    "optional-add": {
        file: "optional-add.json",
        failOn: "breaking",
        expectStatus: 0,
        title: "optional add stays compatible",
    },
    breaking: {
        file: "breaking.json",
        failOn: "breaking",
        expectStatus: 1,
        title: "required add, rename, enum shrink, and lost output guarantee fail",
    },
    "description-only": {
        file: "description-only.json",
        failOn: "breaking",
        expectStatus: 0,
        title: "description rewrite stays review and does not fail default CI",
    },
};
function bundledFile(...parts) {
    const here = dirname(fileURLToPath(import.meta.url));
    const candidates = [join(here, "..", ...parts), join(here, "..", "..", ...parts)];
    for (const candidate of candidates) {
        if (existsSync(candidate))
            return candidate;
    }
    throw new LoadError(`Bundled file ${parts.join("/")} is missing. Reinstall mcp-catalog-compat.`);
}
function bundledExample(name) {
    return bundledFile("examples", name);
}
/** Resolve cwd files first, then bundled examples/ and corpus/ fixtures from any directory. */
export function resolveCatalogPath(path) {
    if (existsSync(path))
        return path;
    const normalized = path.replaceAll("\\", "/");
    const example = /(?:^|\/)examples\/([^/]+\.json)$/.exec(normalized);
    if (example) {
        try {
            return bundledExample(example[1] ?? basename(path));
        }
        catch {
            return path;
        }
    }
    const corpus = /(?:^|\/)corpus\/((?:pairs\/)?[^/]+\.json)$/.exec(normalized);
    if (corpus?.[1]) {
        try {
            return bundledFile("corpus", ...corpus[1].split("/"));
        }
        catch {
            return path;
        }
    }
    return path;
}
async function runDemo(args) {
    const options = readCompareOptions(args);
    if (typeof options === "number")
        return options;
    const names = positional(args, new Set(["--fail-on"]));
    if (names.length > 1) {
        process.stderr.write("demo takes at most one fixture name: breaking, optional-add, description-only, or live.\n");
        return 2;
    }
    const selected = names[0] ?? "";
    if (selected === "live")
        return runLiveDemo();
    if (selected && !(selected in DEMO_CASES)) {
        process.stderr.write("demo fixture must be breaking, optional-add, description-only, or live.\n");
        return 2;
    }
    const baseline = bundledExample("baseline.json");
    if (selected) {
        const fixture = DEMO_CASES[selected];
        return runCompare([baseline, bundledExample(fixture.file), ...args.filter((arg) => arg !== selected)]);
    }
    process.stdout.write(`${CLI_NAME} demo — optional add passes, required add fails, description rewrite is review.\n\n`);
    let matched = true;
    for (const [name, fixture] of Object.entries(DEMO_CASES)) {
        process.stdout.write(`== ${name}: ${fixture.title}\n`);
        const status = runCompare([
            baseline,
            bundledExample(fixture.file),
            "--fail-on",
            fixture.failOn,
        ]);
        process.stdout.write(`exit ${status}\n\n`);
        if (status !== fixture.expectStatus)
            matched = false;
    }
    process.stdout.write(matched
        ? "Demo split matched: optional-add 0, breaking 1, description-only 0.\n"
        : "Demo split did not match the documented verdicts.\n");
    return matched ? 0 : 1;
}
async function runLiveDemo() {
    const dir = mkdtempSync(join(tmpdir(), "mcp-catalog-compat-demo-"));
    const launch = join(dir, "server.mjs");
    const baseline = join(dir, "baseline.json");
    const node = process.execPath;
    try {
        process.stdout.write(`${CLI_NAME} demo live — snapshot A, check A, fail B on a required field, pass C, fail C at review.\n\n`);
        copyFileSync(bundledFile("examples", "demo", "server-a.mjs"), launch);
        process.stdout.write("== snapshot A\n");
        const snapshot = await captureCatalog({ transport: "stdio", stdio: { command: node, args: [launch] } }, { timeoutMs: 15_000 });
        writeCatalog(baseline, snapshot);
        process.stderr.write(`Wrote ${snapshot.tools.length} tools to a temporary baseline\n\n`);
        process.stdout.write("== A unchanged\n");
        const same = await runCheck([baseline, "--", node, launch]);
        process.stdout.write(`exit ${same}\n\n`);
        copyFileSync(bundledFile("examples", "demo", "server-b.mjs"), launch);
        process.stdout.write("== B required field and related breaks\n");
        const breaking = await runCheck([baseline, "--", node, launch]);
        process.stdout.write(`exit ${breaking}\n\n`);
        copyFileSync(bundledFile("examples", "demo", "server-c.mjs"), launch);
        process.stdout.write("== C optional add stays compatible\n");
        const optional = await runCheck([baseline, "--", node, launch]);
        process.stdout.write(`exit ${optional}\n\n`);
        process.stdout.write("== C description rewrite fails at review\n");
        const review = await runCheck([baseline, "--fail-on", "review", "--", node, launch]);
        process.stdout.write(`exit ${review}\n\n`);
        const matched = same === 0 && breaking === 1 && optional === 0 && review === 1;
        process.stdout.write(matched
            ? "Live demo split matched: A 0, B 1, C 0, C review 1.\n"
            : "Live demo split did not match the documented verdicts.\n");
        return matched ? 0 : 1;
    }
    finally {
        rmSync(dir, { recursive: true, force: true });
    }
}
function runCompare(args) {
    const options = readCompareOptions(args);
    if (typeof options === "number")
        return options;
    const files = positional(args, new Set(["--fail-on"]));
    if (files.length !== 2) {
        process.stderr.write(`compare needs a baseline file and a candidate file.\n\n${HELP}`);
        return 2;
    }
    const baseline = loadCatalogFile(resolveCatalogPath(files[0]));
    const candidate = loadCatalogFile(resolveCatalogPath(files[1]));
    return emitCompare(baseline.tools, candidate.tools, options, files[0], compareCaptureContext(baseline, candidate));
}
async function runSnapshot(args) {
    const live = readLiveOptions(args);
    if (typeof live === "number")
        return live;
    if (live.out && refuseCiWrite("snapshot --out"))
        return 2;
    const catalog = await captureCatalog(live.target, { timeoutMs: live.timeoutMs });
    const body = serializeCatalog(catalog);
    if (live.out) {
        writeCatalog(live.out, catalog);
        process.stderr.write(`Wrote ${catalog.tools.length} tools to ${live.out}\n`);
    }
    else {
        process.stdout.write(body);
    }
    return 0;
}
async function runCheck(args) {
    const options = readCompareOptions(args);
    if (typeof options === "number")
        return options;
    const live = readLiveOptions(args);
    if (typeof live === "number")
        return live;
    const files = positional(args, liveValueFlags());
    if (files.length !== 1) {
        process.stderr.write(`check needs a baseline file and a live server.\n\n${HELP}`);
        return 2;
    }
    const baseline = loadCatalogFile(files[0]);
    const catalog = await captureCatalog(live.target, { timeoutMs: live.timeoutMs });
    return emitCompare(baseline.tools, catalog.tools, options, files[0], compareCaptureContext(baseline, catalog));
}
async function runUpdate(args) {
    const options = readCompareOptions(args);
    if (typeof options === "number")
        return options;
    const live = readLiveOptions(args);
    if (typeof live === "number")
        return live;
    if (refuseCiWrite("update"))
        return 2;
    const files = positional(args, liveValueFlags());
    if (files.length !== 1) {
        process.stderr.write(`update needs a baseline file and a live server.\n\n${HELP}`);
        return 2;
    }
    const baselinePath = files[0];
    const baseline = loadCatalogFile(baselinePath);
    const catalog = await captureCatalog(live.target, { timeoutMs: live.timeoutMs });
    emitCompare(baseline.tools, catalog.tools, { ...options, failOn: "never" }, baselinePath, compareCaptureContext(baseline, catalog));
    writeCatalog(baselinePath, catalog);
    process.stderr.write(`Updated ${baselinePath} with ${catalog.tools.length} tools\n`);
    return 0;
}
function runHost(args) {
    const options = readCompareOptions(args);
    if (typeof options === "number")
        return options;
    const files = positional(args, new Set(["--fail-on", "--host", "--server-key"]));
    if (files.length !== 2) {
        process.stderr.write(`host needs a baseline file and a candidate file.\n\n${HELP}`);
        return 2;
    }
    const hostFlag = readFlag(args, "--host");
    const serverKeyFlag = readFlag(args, "--server-key");
    const baselinePath = resolveCatalogPath(files[0]);
    const candidatePath = resolveCatalogPath(files[1]);
    const baselineHost = tryLoadHostFile(baselinePath);
    const candidateHost = tryLoadHostFile(candidatePath);
    const host = (hostFlag ?? baselineHost?.host ?? candidateHost?.host);
    const serverKey = serverKeyFlag ?? baselineHost?.serverKey ?? candidateHost?.serverKey;
    if (!host || !HOST_IDS.includes(host)) {
        process.stderr.write(`host needs --host ${HOST_IDS.join(" | ")}.\n`);
        return 2;
    }
    if (!serverKey) {
        process.stderr.write("host needs --server-key <key>.\n");
        return 2;
    }
    const baselineTools = baselineHost?.tools ?? loadToolsFile(baselinePath);
    const candidateTools = candidateHost?.tools ?? loadToolsFile(candidatePath);
    const assembledBaseline = assembleHostCatalog({ host, serverKey, tools: baselineTools });
    const assembledCandidate = assembleHostCatalog({ host, serverKey, tools: candidateTools });
    const compared = compareTools(assembledBaseline.tools, assembledCandidate.tools, {
        reportDescriptions: !options.ignoreDescriptions,
    });
    const result = {
        findings: [...assembledBaseline.findings, ...assembledCandidate.findings, ...compared.findings],
        baselineTools: assembledBaseline.tools.length,
        candidateTools: assembledCandidate.tools.length,
    };
    return emitResult(result, options, files[0]);
}
async function runBehavior(args) {
    const options = readCompareOptions(args);
    if (typeof options === "number")
        return options;
    const live = readLiveOptions(args);
    if (typeof live === "number")
        return live;
    const allowlist = readAllowlist(args);
    if (allowlist.length === 0) {
        process.stderr.write("behavior needs --allow <tool>.\n");
        return 2;
    }
    const result = await runBehaviorCheck({
        target: live.target,
        allowlist,
        dryRun: !args.includes("--call"),
        timeoutMs: live.timeoutMs,
    });
    if (options.json) {
        process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    }
    else {
        const compared = {
            findings: result.findings,
            baselineTools: result.tools.length,
            candidateTools: result.tools.length,
        };
        process.stdout.write(`${formatText(compared)}\n`);
        process.stdout.write(result.dryRun ? "dry-run: no tools were called\n" : "live: allowlisted tools were called\n");
        for (const tool of result.tools) {
            process.stdout.write(`  ${tool.name}: args ${tool.argsGenerated ? "proven" : "unproven"}, called ${tool.called ? "yes" : "no"}${tool.skipped ? `, skipped ${tool.skipped}` : ""}\n`);
        }
    }
    if (options.failOn === "never")
        return 0;
    const worst = worstSeverity(result.findings);
    if (worst === "breaking")
        return 1;
    if (options.failOn === "review" && worst === "review")
        return 1;
    return 0;
}
function emitCompare(baseline, candidate, options, baselinePath, extra = []) {
    const result = compareTools(baseline, candidate, { reportDescriptions: !options.ignoreDescriptions });
    result.findings.push(...extra);
    return emitResult(result, options, baselinePath);
}
function emitResult(result, options, baselinePath) {
    if (options.sarif)
        process.stdout.write(formatSarif(result, baselinePath));
    else if (options.markdown)
        process.stdout.write(`${formatMarkdown(result)}\n`);
    else if (options.json)
        process.stdout.write(formatJson(result));
    else
        process.stdout.write(`${formatText(result)}\n`);
    if (options.failOn === "never")
        return 0;
    const worst = worstSeverity(result.findings);
    if (worst === "breaking")
        return 1;
    if (options.failOn === "review" && worst === "review")
        return 1;
    return 0;
}
function readCompareOptions(args) {
    const failOn = readFlag(args, "--fail-on") ?? "breaking";
    if (failOn !== "breaking" && failOn !== "review" && failOn !== "never") {
        process.stderr.write(`Invalid --fail-on value: ${failOn}\n`);
        return 2;
    }
    const json = args.includes("--json");
    const markdown = args.includes("--markdown");
    const sarif = args.includes("--sarif");
    if ([json, markdown, sarif].filter(Boolean).length > 1) {
        process.stderr.write("Use only one of --json, --markdown, or --sarif.\n");
        return 2;
    }
    return {
        json,
        markdown,
        sarif,
        ignoreDescriptions: args.includes("--ignore-descriptions"),
        failOn,
    };
}
function readLiveOptions(args) {
    const timeoutRaw = readFlag(args, "--timeout");
    const timeoutMs = timeoutRaw === undefined ? 15_000 : Number(timeoutRaw);
    if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
        process.stderr.write(`Invalid --timeout value: ${timeoutRaw}\n`);
        return 2;
    }
    const http = readFlag(args, "--http");
    const command = commandAfterDash(args);
    if (http && command) {
        process.stderr.write("Use either --http or a stdio command, not both.\n");
        return 2;
    }
    if (!http && !command) {
        process.stderr.write("Provide --http <url> or a stdio command after --.\n\n");
        process.stderr.write(HELP);
        return 2;
    }
    const out = readFlag(args, "--out");
    if (http) {
        const headers = readHeaders(args);
        if (typeof headers === "number")
            return headers;
        const live = {
            target: { transport: "http", http: { url: http, headers } },
            timeoutMs,
        };
        if (out)
            live.out = out;
        return live;
    }
    const env = readEnv(args);
    if (typeof env === "number")
        return env;
    const live = {
        target: {
            transport: "stdio",
            stdio: { command: command.command, args: command.args, env },
        },
        timeoutMs,
    };
    if (out)
        live.out = out;
    return live;
}
function readHeaders(args) {
    const headers = {};
    for (let index = 0; index < args.length; index += 1) {
        if (args[index] !== "--header")
            continue;
        const raw = args[index + 1];
        if (!raw || raw.startsWith("-")) {
            process.stderr.write("--header needs a Name:Value pair.\n");
            return 2;
        }
        const split = raw.indexOf(":");
        if (split <= 0) {
            process.stderr.write("--header needs a Name:Value pair.\n");
            return 2;
        }
        headers[raw.slice(0, split).trim()] = raw.slice(split + 1).trim();
    }
    return headers;
}
function readEnv(args) {
    const env = {};
    for (let index = 0; index < args.length; index += 1) {
        if (args[index] !== "--env")
            continue;
        const raw = args[index + 1];
        if (!raw || raw.startsWith("-")) {
            process.stderr.write("--env needs NAME or NAME=VALUE.\n");
            return 2;
        }
        const split = raw.indexOf("=");
        if (split === -1) {
            const value = process.env[raw];
            if (value === undefined) {
                process.stderr.write(`Environment variable ${raw} is not set.\n`);
                return 2;
            }
            env[raw] = value;
        }
        else {
            env[raw.slice(0, split)] = raw.slice(split + 1);
        }
    }
    return env;
}
function readAllowlist(args) {
    const names = [];
    const stop = args.indexOf("--");
    const limit = stop === -1 ? args.length : stop;
    for (let index = 0; index < limit; index += 1) {
        if (args[index] !== "--allow")
            continue;
        const raw = args[index + 1];
        if (!raw || raw.startsWith("-"))
            continue;
        names.push(raw);
    }
    return names;
}
function tryLoadHostFile(path) {
    try {
        return loadHostCatalogFile(path);
    }
    catch (error) {
        if (error instanceof HostCatalogError)
            return undefined;
        throw error;
    }
}
function liveValueFlags() {
    return new Set(["--fail-on", "--http", "--header", "--env", "--out", "--timeout", "--allow", "--host", "--server-key"]);
}
function commandAfterDash(args) {
    const index = args.indexOf("--");
    if (index === -1)
        return undefined;
    const command = args[index + 1];
    if (!command)
        return undefined;
    return { command, args: args.slice(index + 2) };
}
function positional(args, valuedFlags) {
    const values = [];
    for (let index = 0; index < args.length; index += 1) {
        const arg = args[index];
        if (arg === "--")
            break;
        if (valuedFlags.has(arg)) {
            index += 1;
            continue;
        }
        if (arg.startsWith("-"))
            continue;
        values.push(arg);
    }
    return values;
}
function readFlag(args, name) {
    const stop = args.indexOf("--");
    const limit = stop === -1 ? args.length : stop;
    const index = args.indexOf(name);
    if (index === -1 || index >= limit)
        return undefined;
    return args[index + 1];
}
function refuseCiWrite(command) {
    const ci = process.env.CI;
    if (ci === undefined || ci === "" || ci === "false" || ci === "0")
        return false;
    process.stderr.write(`${command} refuses to write a baseline when CI=${ci}. Capture locally and commit the file.\n`);
    return true;
}
function writeFailure(error, verbose) {
    if (error instanceof LoadError ||
        error instanceof CaptureError ||
        error instanceof HostCatalogError ||
        error instanceof BehaviorError ||
        error instanceof Error) {
        process.stderr.write(`${error.message}\n`);
        if (verbose && error instanceof CaptureError && error.stderrTail) {
            process.stderr.write(`${error.stderrTail}\n`);
        }
        return 2;
    }
    process.stderr.write(`${String(error)}\n`);
    return 2;
}
export function isCliEntry(entry = process.argv[1], self = fileURLToPath(import.meta.url)) {
    if (!entry)
        return false;
    try {
        return realpathSync(entry) === realpathSync(self);
    }
    catch {
        const normalized = entry.replaceAll("\\", "/");
        return (/(?:^|\/)cli\.(?:js|ts)$/.test(normalized) ||
            /(?:^|\/)mcp-catalog-compat(?:\.cmd)?$/.test(normalized) ||
            /(?:^|\/)mcp-compat(?:\.cmd)?$/.test(normalized));
    }
}
if (isCliEntry()) {
    void main(process.argv).then((code) => {
        process.exitCode = code;
    });
}
