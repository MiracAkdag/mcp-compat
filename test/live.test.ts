import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import { main } from "../src/cli.js";
import { HTTP_BODY_LIMIT_BYTES } from "../src/mcp/errors.js";
import { assertHttpUrl } from "../src/mcp/http.js";
import { StdioTransport } from "../src/mcp/stdio.js";
import { buildChildEnv, redactArgv, resolveExecutable, resolveSpawn } from "../src/mcp/spawn.js";
import { compareTools } from "../src/compat/tools.js";
import { loadToolsFile } from "../src/load.js";
import { captureCatalog, writeCatalog } from "../src/snapshot.js";
import { startLegacyHttp, startModernHttp, startUnauthorizedHttp } from "./fixtures/http-servers.mjs";

function fixture(name: string): string {
  return fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url));
}

describe("live catalog capture", () => {
  const closers: Array<() => Promise<void>> = [];

  afterEach(async () => {
    while (closers.length > 0) {
      const close = closers.pop();
      if (close) await close();
    }
  });

  it("drains modern stdio pagination, including an empty cursor", async () => {
    const catalog = await captureCatalog({
      transport: "stdio",
      stdio: { command: process.execPath, args: [fixture("modern-stdio.mjs")] },
    });
    expect(catalog.era).toBe("modern");
    expect(catalog.protocolVersion).toBe("2026-07-28");
    expect(catalog.tools.map((tool) => tool.name)).toEqual(["alpha", "beta", "gamma"]);
    expect(catalog.serverInfo?.name).toBe("modern-fixture");
    expect(catalog.pagination).toEqual({ pages: 3, complete: true });
    expect(catalog.cache).toEqual({ ttlMs: 0, cacheScope: "private" });
    expect(catalog.launch).toEqual({
      transport: "stdio",
      command: process.execPath,
      args: [fixture("modern-stdio.mjs")],
    });
  });

  it("keeps check green when a snapshot is compared with a fresh capture of the same server", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mcp-compat-recheck-"));
    const out = join(dir, "mcp-tools.json");
    const first = await captureCatalog({
      transport: "stdio",
      stdio: { command: process.execPath, args: [fixture("modern-stdio.mjs")] },
    });
    writeCatalog(out, first);
    const second = await captureCatalog({
      transport: "stdio",
      stdio: { command: process.execPath, args: [fixture("modern-stdio.mjs")] },
    });
    const result = compareTools(loadToolsFile(out), second.tools);
    expect(result.findings.filter((finding) => finding.severity !== "compatible")).toEqual([]);
  });

  it("fails when two tools/list drains disagree", async () => {
    await expect(
      captureCatalog({
        transport: "stdio",
        stdio: { command: process.execPath, args: [fixture("unstable-stdio.mjs")] },
      }),
    ).rejects.toThrow(/not stable/);
  });

  it("records stdio env names without values", async () => {
    const catalog = await captureCatalog({
      transport: "stdio",
      stdio: {
        command: process.execPath,
        args: [fixture("modern-stdio.mjs")],
        env: { MCP_COMPAT_TOKEN: "super-secret-value" },
      },
    });
    expect(catalog.auth).toEqual({ envNames: ["MCP_COMPAT_TOKEN"] });
    expect(JSON.stringify(catalog)).not.toContain("super-secret-value");
  });

  it("falls back to the legacy handshake and answers ping", async () => {
    const catalog = await captureCatalog({
      transport: "stdio",
      stdio: { command: process.execPath, args: [fixture("legacy-stdio.mjs")] },
    });
    expect(catalog.era).toBe("legacy");
    expect(catalog.tools.map((tool) => tool.name)).toEqual(["legacy_echo"]);
    expect(catalog.pagination).toEqual({ pages: 1, complete: true });
    expect(catalog.cache).toBeUndefined();
  });

  it("captures a modern HTTP server that answers tools/list over SSE", async () => {
    const server = await startModernHttp();
    closers.push(server.close);
    const catalog = await captureCatalog({ transport: "http", http: { url: server.url } });
    expect(catalog.era).toBe("modern");
    expect(catalog.tools[0]?.name).toBe("http_alpha");
    expect(catalog.pagination).toEqual({ pages: 1, complete: true });
    expect(catalog.cache).toEqual({ ttlMs: 0, cacheScope: "private" });
    expect(catalog.launch).toEqual({ transport: "http", url: server.url });
  });

  it("falls back to legacy HTTP and keeps the session header", async () => {
    const server = await startLegacyHttp();
    closers.push(server.close);
    const catalog = await captureCatalog({ transport: "http", http: { url: server.url } });
    expect(catalog.era).toBe("legacy");
    expect(catalog.tools[0]?.name).toBe("http_legacy");
  });

  it("does not fall back to initialize on HTTP 401", async () => {
    const server = await startUnauthorizedHttp();
    closers.push(server.close);
    await expect(captureCatalog({ transport: "http", http: { url: server.url } })).rejects.toThrow(/HTTP 401/);
  });

  it("times out a silent stdio server", async () => {
    await expect(
      captureCatalog(
        { transport: "stdio", stdio: { command: process.execPath, args: [fixture("hang-stdio.mjs")] } },
        { timeoutMs: 300 },
      ),
    ).rejects.toThrow(/Timed out/);
  });

  it("rejects non-JSON stdout", async () => {
    await expect(
      captureCatalog({
        transport: "stdio",
        stdio: { command: process.execPath, args: [fixture("noisy-stdio.mjs")] },
      }),
    ).rejects.toThrow(/non-JSON/);
  });

  it("rewrites Windows npx to npx.cmd", () => {
    expect(resolveExecutable("npx", "win32")).toBe("npx.cmd");
    expect(resolveExecutable("npx.cmd", "win32")).toBe("npx.cmd");
    expect(resolveExecutable("npx", "linux")).toBe("npx");
  });

  it("launches Windows npx through node and npx-cli.js", () => {
    expect(resolveSpawn("npx", ["--version"], "linux")).toEqual({
      command: "npx",
      args: ["--version"],
    });
    if (process.platform !== "win32") return;
    const launched = resolveSpawn("npx", ["--version"]);
    expect(launched.command).toBe(process.execPath);
    expect(launched.args[0]?.replaceAll("\\", "/")).toMatch(/npx-cli\.js$/);
    expect(launched.args.slice(1)).toEqual(["--version"]);
  });

  it("spawns Windows npx without EINVAL", async () => {
    if (process.platform !== "win32") return;
    const launched = resolveSpawn("npx", ["--version"]);
    const result = await new Promise<{ code: number | null; error?: string; stdout: string }>((resolve) => {
      const child = spawn(launched.command, launched.args, {
        stdio: ["ignore", "pipe", "pipe"],
        windowsHide: true,
        shell: false,
      });
      let stdout = "";
      child.stdout.setEncoding("utf8");
      child.stdout.on("data", (chunk: string) => {
        stdout += chunk;
      });
      child.on("error", (error) => {
        resolve({ code: 1, error: error.message, stdout });
      });
      child.on("close", (code) => {
        resolve({ code, stdout });
      });
    });
    expect(result.error).toBeUndefined();
    expect(result.code).toBe(0);
    expect(result.stdout.trim().length).toBeGreaterThan(0);
  });

  it("does not copy a dummy secret into the child environment", () => {
    const previous = process.env.MCP_COMPAT_DUMMY_SECRET;
    process.env.MCP_COMPAT_DUMMY_SECRET = "super-secret-value";
    try {
      const env = buildChildEnv({});
      expect(env.MCP_COMPAT_DUMMY_SECRET).toBeUndefined();
      expect(Object.values(env)).not.toContain("super-secret-value");
      const extras = buildChildEnv({ MCP_COMPAT_DUMMY_SECRET: "explicit" });
      expect(extras.MCP_COMPAT_DUMMY_SECRET).toBe("explicit");
    } finally {
      if (previous === undefined) delete process.env.MCP_COMPAT_DUMMY_SECRET;
      else process.env.MCP_COMPAT_DUMMY_SECRET = previous;
    }
  });

  it("does not inherit NODE_PATH unless it is passed explicitly", () => {
    const previous = process.env.NODE_PATH;
    process.env.NODE_PATH = "/tmp/parent-modules";
    try {
      const env = buildChildEnv({});
      expect(env.NODE_PATH).toBeUndefined();
      expect(env.node_path).toBeUndefined();
      const extras = buildChildEnv({ NODE_PATH: "/explicit/modules" });
      expect(extras.NODE_PATH).toBe("/explicit/modules");
    } finally {
      if (previous === undefined) delete process.env.NODE_PATH;
      else process.env.NODE_PATH = previous;
    }
  });

  it("blocks metadata, mapped IPv6, link-local, and cloud aliases", () => {
    const blocked = [
      "http://[::ffff:169.254.169.254]/mcp",
      "http://[::ffff:a9fe:a9fe]/mcp",
      "http://[fd00:ec2::254]/mcp",
      "http://[fe80::1]/mcp",
      "http://100.100.100.200/mcp",
      "http://instance-data/mcp",
      "http://metadata/mcp",
      "http://0.0.0.0/mcp",
    ];
    for (const url of blocked) {
      expect(() => assertHttpUrl(url), url).toThrow(/Refusing to contact/);
    }
    expect(assertHttpUrl("http://127.0.0.1:9/mcp").hostname).toMatch(/127\.0\.0\.1/);
    for (const url of [
      "http://[::ffff:0:169.254.169.254]/mcp",
      "http://[64:ff9b::169.254.169.254]/mcp",
      "http://[::a9fe:a9fe]/mcp",
    ]) {
      expect(() => assertHttpUrl(url), url).toThrow(/Refusing to contact/);
    }
    expect(assertHttpUrl("http://[::1]/mcp").hostname).toMatch(/::1/);
  });

  it("redacts secrets from argv, including flags and URL credentials", () => {
    expect(redactArgv(["--api-key=secret"])).toEqual(["--api-key=[redacted]"]);
    expect(redactArgv(["--token", "secret"])).toEqual(["--token", "[redacted]"]);
    expect(redactArgv(["-k", "live-secret"])).toEqual(["-k", "[redacted]"]);
    expect(redactArgv(["-k=live-secret"])).toEqual(["-k=[redacted]"]);
    expect(redactArgv(["API_KEY=live-secret"])).toEqual(["API_KEY=[redacted]"]);
    expect(redactArgv(["--port", "3000", "server.js", "--format", "json"])).toEqual([
      "--port",
      "3000",
      "server.js",
      "--format",
      "json",
    ]);
    const [redactedUrl] = redactArgv(["https://user:pass@example.com/mcp?access_token=abc&api_key=xyz"]);
    expect(redactedUrl).toBeDefined();
    expect(redactedUrl).not.toContain("user:pass");
    expect(redactedUrl).not.toContain("access_token=abc");
    expect(redactedUrl).not.toContain("api_key=xyz");
    expect(decodeURIComponent(redactedUrl ?? "")).toMatch(/redacted/);
    const [redactedPathUrl] = redactArgv([
      "https://user:pass@example.com/v1/token/live-secret/mcp?password=abc&secret=xyz",
    ]);
    expect(redactedPathUrl).toBeDefined();
    expect(redactedPathUrl).not.toContain("user:pass");
    expect(redactedPathUrl).not.toContain("live-secret");
    expect(redactedPathUrl).not.toContain("password=abc");
    expect(redactedPathUrl).not.toContain("secret=xyz");
    expect(decodeURIComponent(redactedPathUrl ?? "")).toMatch(/redacted/);
  });

  it("rejects modern tools/list when resultType is input_required", async () => {
    const server = await startInputRequiredHttp();
    closers.push(server.close);
    await expect(captureCatalog({ transport: "http", http: { url: server.url } })).rejects.toThrow(
      /input_required/,
    );
  });

  it("force-kills a hung stdio server without throwing on EPIPE", async () => {
    const transport = new StdioTransport({
      command: process.execPath,
      args: [fixture("hang-stdio.mjs")],
    });
    await expect(transport.close()).resolves.toBeUndefined();
    await expect(
      transport.request({ jsonrpc: "2.0", id: 1, method: "server/discover" }, 50),
    ).rejects.toThrow(/Capture closed|ended before|Cannot start|Timed out/);
  });

  it("fails when an HTTP response body exceeds the size limit", async () => {
    const server = await startOversizedHttp();
    closers.push(server.close);
    await expect(captureCatalog({ transport: "http", http: { url: server.url } })).rejects.toThrow(
      /exceeded the .*byte limit/,
    );
  });
});

describe("snapshot and check CLI", () => {
  it("writes a canonical snapshot and fails check after a breaking edit", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mcp-compat-"));
    const baseline = join(dir, "baseline.json");
    const snap = await runCli([
      "snapshot",
      "--out",
      baseline,
      "--",
      process.execPath,
      fixture("modern-stdio.mjs"),
    ]);
    expect(snap.status, snap.stderr).toBe(0);
    const saved = JSON.parse(readFileSync(baseline, "utf8")) as {
      format: string;
      hash: string;
      tools: Array<{ name: string }>;
    };
    expect(saved.format).toBe("mcp-catalog-compat.lock.v1");
    expect(saved.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(saved.tools.map((tool) => tool.name)).toEqual(["alpha", "beta", "gamma"]);

    const check = await runCli(["check", baseline, "--", process.execPath, fixture("legacy-stdio.mjs")]);
    expect(check.status).toBe(1);
    expect(check.stdout).toContain("TOOL_REMOVED");
  });

  it("does not print authorization header values", async () => {
    const server = await startUnauthorizedHttp();
    const result = await runCli([
      "snapshot",
      "--http",
      server.url,
      "--header",
      "Authorization: Bearer super-secret-token",
    ]);
    await server.close();
    expect(result.status).toBe(2);
    expect(`${result.stdout}${result.stderr}`).not.toContain("super-secret-token");
  });
});

async function startInputRequiredHttp(): Promise<{ url: string; close: () => Promise<void> }> {
  const server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(chunk as Buffer));
    req.on("end", () => {
      const message = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}") as {
        id?: number;
        method?: string;
      };
      if (message.method === "server/discover") {
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            jsonrpc: "2.0",
            id: message.id,
            result: {
              resultType: "complete",
              supportedVersions: ["2026-07-28"],
              capabilities: { tools: {} },
            },
          }),
        );
        return;
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          jsonrpc: "2.0",
          id: message.id,
          result: {
            resultType: "input_required",
            tools: [{ name: "needs_input" }],
          },
        }),
      );
    });
  });
  return await new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        throw new Error("expected a TCP address");
      }
      resolve({
        url: `http://127.0.0.1:${address.port}/mcp`,
        close: () =>
          new Promise((done, fail) => {
            server.close((error) => (error ? fail(error) : done()));
          }),
      });
    });
  });
}

async function startOversizedHttp(): Promise<{ url: string; close: () => Promise<void> }> {
  const body = "x".repeat(HTTP_BODY_LIMIT_BYTES + 1);
  const server = createServer((_req, res) => {
    res.writeHead(200, {
      "Content-Type": "application/json",
      "Content-Length": String(Buffer.byteLength(body)),
    });
    res.end(body);
  });
  return await new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        throw new Error("expected a TCP address");
      }
      resolve({
        url: `http://127.0.0.1:${address.port}/mcp`,
        close: () =>
          new Promise((done, fail) => {
            server.close((error) => (error ? fail(error) : done()));
          }),
      });
    });
  });
}

async function runCli(args: string[]): Promise<{ status: number; stdout: string; stderr: string }> {
  let stdout = "";
  let stderr = "";
  const originalOut = process.stdout.write.bind(process.stdout);
  const originalErr = process.stderr.write.bind(process.stderr);
  process.stdout.write = ((chunk: string | Uint8Array) => {
    stdout += chunk.toString();
    return true;
  }) as typeof process.stdout.write;
  process.stderr.write = ((chunk: string | Uint8Array) => {
    stderr += chunk.toString();
    return true;
  }) as typeof process.stderr.write;
  try {
    const status = await main(["node", "cli.js", ...args]);
    return { status, stdout, stderr };
  } finally {
    process.stdout.write = originalOut;
    process.stderr.write = originalErr;
  }
}
