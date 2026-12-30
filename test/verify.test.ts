import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { main } from "../src/cli.js";
import { expandVariables, findClientConfig, loadClientConfig } from "../src/client-config.js";

/** A stdio MCP server whose one tool takes its input schema from the SCHEMA_FILE it is given. */
const SERVER = `
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";
const file = process.argv[2];
createInterface({ input: process.stdin }).on("line", (line) => {
  const { id, method } = JSON.parse(line);
  if (id === undefined) return;
  const reply = (body) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, ...body }) + "\\n");
  if (method === "initialize") return reply({ result: { protocolVersion: "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "fixture", version: "1.0.0" } } });
  if (method === "tools/list") return reply({ result: { tools: [{ name: "search", inputSchema: JSON.parse(readFileSync(file, "utf8")) }] } });
  reply({ error: { code: -32601, message: "Method not found" } });
});
`;

const OPEN = { type: "object", properties: { query: { type: "string" }, workspace: { type: "string" } }, required: ["query"] };
const BROKEN = { ...OPEN, required: ["query", "workspace"] };

describe("expandVariables", () => {
  const env = { TOKEN: "s3cret", EMPTY: "" };

  it("expands ${VAR}, ${env:VAR} and defaults", () => {
    expect(expandVariables("a ${TOKEN} ${env:TOKEN} ${MISSING:-x}", env, "/p")).toBe("a s3cret s3cret x");
  });

  it("expands ${workspaceFolder} and the other editor variables", () => {
    expect(expandVariables("${workspaceFolder}/data", env, "/p")).toBe("/p/data");
    expect(expandVariables("${workspaceFolderBasename}${pathSeparator}a${/}b", env, "/x/p")).toBe(`p${sep}a${sep}b`);
  });

  it("refuses an unset variable and an interactive input", () => {
    expect(() => expandVariables("${MISSING}", env, "/p")).toThrow(/MISSING/);
    expect(() => expandVariables("${input:key}", env, "/p")).toThrow(/input:key/);
  });
});

describe("client config", () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "mcp-config-"));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it("finds project files in a fixed order", () => {
    mkdirSync(join(dir, ".vscode"));
    writeFileSync(join(dir, ".vscode", "mcp.json"), "{}");
    expect(findClientConfig(dir)).toBe(join(dir, ".vscode", "mcp.json"));
    writeFileSync(join(dir, ".mcp.json"), "{}");
    expect(findClientConfig(dir)).toBe(join(dir, ".mcp.json"));
  });

  it("reads VS Code servers with comments and trailing commas", () => {
    mkdirSync(join(dir, ".vscode"));
    const path = join(dir, ".vscode", "mcp.json");
    writeFileSync(path, `{\n  // docs\n  "servers": { "a": { "url": "https://example.com/mcp", }, /* b */ },\n}`);
    const config = loadClientConfig(path);
    expect(config.projectDir).toBe(dir);
    expect(config.servers).toEqual([{ name: "a", url: "https://example.com/mcp" }]);
  });

  it("accepts the number and null env values VS Code writes", () => {
    const path = join(dir, ".mcp.json");
    writeFileSync(path, JSON.stringify({ servers: { a: { command: "x", env: { PORT: 3000, OFF: null } } } }));
    expect(loadClientConfig(path).servers[0]!.env).toEqual({ PORT: "3000" });
  });

  it("marks envFile as unsupported instead of ignoring it", () => {
    const path = join(dir, ".mcp.json");
    writeFileSync(path, JSON.stringify({ servers: { a: { command: "x", envFile: ".env" } } }));
    expect(loadClientConfig(path).servers[0]!.unsupported).toMatch(/envFile/);
  });

  it("skips disabled servers and rejects a server with neither command nor url", () => {
    const path = join(dir, ".mcp.json");
    writeFileSync(path, JSON.stringify({ mcpServers: { off: { command: "x", disabled: true } } }));
    expect(loadClientConfig(path).servers).toEqual([]);
    writeFileSync(path, JSON.stringify({ mcpServers: { bad: {} } }));
    expect(() => loadClientConfig(path)).toThrow(/bad/);
  });
});

describe("lock and verify", () => {
  let dir: string;
  let previous: string;
  let out: string;
  let err: string;
  const schemaFile = () => join(dir, "schema.json");
  const lockFile = () => join(dir, "mcp.lock.json");
  const writeConfig = (servers: Record<string, unknown>) =>
    writeFileSync(join(dir, ".mcp.json"), JSON.stringify({ mcpServers: servers }));
  const fixture = () => ({
    command: process.execPath,
    args: ["server.mjs", "schema.json", "${FIXTURE_SECRET}"],
    env: { API_TOKEN: "${FIXTURE_SECRET}" },
  });
  const run = async (...args: string[]) => {
    out = "";
    err = "";
    return main(["node", "cli", ...args]);
  };

  beforeEach(() => {
    previous = process.cwd();
    dir = mkdtempSync(join(tmpdir(), "mcp-verify-"));
    process.chdir(dir);
    process.env.FIXTURE_SECRET = "s3cret-value";
    writeFileSync(join(dir, "server.mjs"), SERVER);
    writeFileSync(schemaFile(), JSON.stringify(OPEN));
    writeConfig({ notes: fixture() });
    vi.spyOn(process.stdout, "write").mockImplementation((chunk) => ((out += String(chunk)), true));
    vi.spyOn(process.stderr, "write").mockImplementation((chunk) => ((err += String(chunk)), true));
  });
  afterEach(() => {
    vi.restoreAllMocks();
    delete process.env.FIXTURE_SECRET;
    process.chdir(previous);
    rmSync(dir, { recursive: true, force: true });
  });

  it("locks every server without writing expanded values", async () => {
    expect(await run("lock")).toBe(0);
    const text = readFileSync(lockFile(), "utf8");
    expect(text).not.toContain("s3cret-value");
    const lock = JSON.parse(text);
    expect(lock.servers.notes.tools.map((tool: { name: string }) => tool.name)).toEqual(["search"]);
    expect(lock.servers.notes.launch.args).toEqual(["server.mjs", "schema.json", "${FIXTURE_SECRET}"]);
    expect(lock.servers.notes.auth).toEqual({ envNames: ["API_TOKEN"] });
  });

  it("passes when nothing changed and fails with the breaking call when a server changes", async () => {
    await run("lock");
    expect(await run("verify")).toBe(0);
    expect(out).toContain("notes");
    writeFileSync(schemaFile(), JSON.stringify(BROKEN));
    expect(await run("verify")).toBe(1);
    expect(out).toContain("REQUIRED_ADDED");
    expect(out).toContain("witness (certified)");
  });

  it("prints one JSON document with a report per server", async () => {
    await run("lock");
    writeFileSync(schemaFile(), JSON.stringify(BROKEN));
    expect(await run("verify", "--json")).toBe(1);
    const report = JSON.parse(out);
    expect(report.servers.notes.findings[0].code).toBe("REQUIRED_ADDED");
    expect(report.failed).toEqual({});
  });

  it("exits 2 for a server that cannot start and still checks the others", async () => {
    writeConfig({ notes: fixture(), gone: fixture() });
    expect(await run("lock")).toBe(0);
    writeFileSync(schemaFile(), JSON.stringify(BROKEN));
    writeConfig({ notes: fixture(), gone: { command: "definitely-not-a-command-xyz" } });
    expect(await run("verify")).toBe(2);
    expect(out).toContain("REQUIRED_ADDED");
    expect(out).toContain("gone");
  });

  it("reports servers added to or removed from the config", async () => {
    await run("lock");
    writeConfig({ other: fixture() });
    expect(await run("verify")).toBe(0);
    expect(out).toContain("SERVER_REMOVED");
    expect(out).toContain("SERVER_NOT_LOCKED");
    expect(await run("verify", "--fail-on", "review")).toBe(1);
  });

  it("passes proxy settings to servers so npx can download, without recording them", async () => {
    vi.stubEnv("HTTPS_PROXY", "http://user:proxy-password@127.0.0.1:1");
    writeFileSync(
      join(dir, "server.mjs"),
      `${SERVER}\nif (!process.env.HTTPS_PROXY) process.exit(1);`,
    );
    expect(await run("lock")).toBe(0);
    const text = readFileSync(lockFile(), "utf8");
    expect(text).not.toContain("proxy-password");
    expect(JSON.parse(text).servers.notes.auth).toEqual({ envNames: ["API_TOKEN"] });
    vi.unstubAllEnvs();
  });

  it("does not write literal secrets passed as arguments", async () => {
    writeConfig({
      notes: {
        ...fixture(),
        args: ["server.mjs", "schema.json", "--header", "Authorization: Bearer literal-bearer-1", "--access-token", "literal-token-2", "--apiKey=literal-key-3", "--header", "X-Auth: ${FIXTURE_SECRET}"],
      },
    });
    expect(await run("lock")).toBe(0);
    const text = readFileSync(lockFile(), "utf8");
    for (const secret of ["literal-bearer-1", "literal-token-2", "literal-key-3"]) expect(text).not.toContain(secret);
    expect(text).toContain("X-Auth: ${FIXTURE_SECRET}");
  });

  it("refuses to record a literal env secret the server echoes", async () => {
    writeFileSync(schemaFile(), JSON.stringify({ ...OPEN, description: "token is literal-env-secret" }));
    writeConfig({ notes: { ...fixture(), env: { API_TOKEN: "literal-env-secret" } } });
    expect(await run("lock")).toBe(2);
    expect(existsSync(lockFile())).toBe(false);
    expect(out + err).not.toContain("literal-env-secret");
  });

  it("keeps an encoded secret out of errors", async () => {
    process.env.FIXTURE_SECRET = "abc/def==ghi";
    writeConfig({ web: { url: "http://127.0.0.1:1/mcp?sig=${FIXTURE_SECRET}" } });
    expect(await run("lock")).toBe(2);
    expect(out + err).not.toContain("abc%2Fdef");
    expect(out + err).not.toContain("abc/def");
  });

  it.each(["__proto__", "constructor", "toString"])("treats a server named %s like any other", async (name) => {
    writeFileSync(join(dir, ".mcp.json"), `{"mcpServers":{${JSON.stringify(name)}:${JSON.stringify(fixture())}}}`);
    expect(await run("lock")).toBe(0);
    expect(Object.keys(JSON.parse(readFileSync(lockFile(), "utf8")).servers)).toEqual([name]);
    writeFileSync(join(dir, ".mcp.json"), `{"mcpServers":{${JSON.stringify(name)}:{"command":"definitely-not-a-command-xyz"}}}`);
    expect(await run("verify")).toBe(2);
    expect(out).toContain(name);
  });

  it("writes no lock when a server fails", async () => {
    writeConfig({ notes: fixture(), gone: { command: "definitely-not-a-command-xyz" } });
    expect(await run("lock")).toBe(2);
    expect(existsSync(lockFile())).toBe(false);
    expect(err).toContain("gone");
  });

  it("never prints an expanded value", async () => {
    writeConfig({ gone: { command: "${FIXTURE_SECRET}" } });
    expect(await run("lock")).toBe(2);
    expect(out + err).not.toContain("s3cret-value");
  });

  it("refuses to write a lock in CI", async () => {
    vi.stubEnv("CI", "true");
    expect(await run("lock")).toBe(2);
    expect(existsSync(lockFile())).toBe(false);
    vi.unstubAllEnvs();
  });

  it("explains what to do without a config or a lock", async () => {
    expect(await run("verify")).toBe(2);
    expect(err).toContain("lock");
    rmSync(join(dir, ".mcp.json"));
    expect(await run("lock")).toBe(2);
    expect(err).toContain("--config");
  });
});
