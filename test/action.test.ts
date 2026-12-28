import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  allowCliOverride,
  buildCheckArgs,
  buildCliEnv,
  buildSarifFromJson,
  canCommentOnPullRequest,
  escapeMarkdownCell,
  escapeWorkflowData,
  findStickyComment,
  formatSummaryTable,
  main,
  parseCommandArgs,
  parseEnvAllow,
  parseHeaderEnv,
  redactUrl,
  resolveCliLaunch,
  resolveNpxLaunch,
  resolveWorkingDirectory,
  splitCommand,
  STICKY_COMMENT_MARKER,
  upsertStickyComment,
  wrapUntrustedLine,
} from "../action/run.mjs";

describe("action escaping", () => {
  it("replaces newlines so a finding cannot open a new workflow command", () => {
    const escaped = escapeWorkflowData("ok\n::error::pwned\r\nnext");
    expect(escaped).not.toMatch(/[\r\n]/);
    expect(escaped).toContain(": :error: :pwned");
  });

  it("wraps untrusted lines so :: cannot start the line", () => {
    const line = wrapUntrustedLine("::set-env name=FOO::bar");
    expect(line.startsWith("::")).toBe(false);
    expect(line.startsWith(" ")).toBe(true);
    expect(line).not.toContain("::");
  });

  it("escapes markdown table cells from untrusted tool names", () => {
    expect(escapeMarkdownCell("list|notes\nmore")).toBe("list\\|notes more");
  });

  it("neutralizes links, HTML, backticks, mentions, newlines, and pipes", () => {
    const escaped = escapeMarkdownCell("[link](https://evil)\n<script>`backtick`</script>\n@mention|pipe");
    expect(escaped).toContain("\\[link\\]");
    expect(escaped).toContain("&lt;script&gt;");
    expect(escaped).toContain("\\`backtick\\`");
    expect(escaped).toContain("@\u200bmention");
    expect(escaped).not.toContain("@mention");
    expect(escaped).not.toMatch(/[\r\n]/);
    expect(escaped).toContain("\\|pipe");
    expect(escaped).not.toContain("<script>");
    expect(escaped).not.toContain("[link](https://evil)");
  });
});

describe("action summary", () => {
  it("renders a findings table", () => {
    const markdown = formatSummaryTable(
      {
        baselineTools: 2,
        candidateTools: 1,
        findings: [
          {
            severity: "breaking",
            code: "TOOL_REMOVED",
            tool: "list_notebooks",
            path: "tools.list_notebooks",
            message: "Tool was removed.",
            fix: "Keep the tool or bump the caller.",
          },
          {
            severity: "review",
            code: "DESCRIPTION_CHANGED",
            tool: "search|notes",
            path: "tools.search.description",
            message: "Description changed.\nSee catalog.",
            fix: "Review the new description.",
          },
        ],
      },
      { exitCode: 1 },
    );

    expect(markdown).toContain("| Severity | Code | Tool | Path | Message | Fix |");
    expect(markdown).toContain("TOOL_REMOVED");
    expect(markdown).toContain("list_notebooks");
    expect(markdown).toContain("search\\|notes");
    expect(markdown).toContain("Description changed. See catalog.");
    expect(markdown).toContain("Verdict: **fail**");
  });

  it("renders witness payloads and waiver counts", () => {
    const markdown = formatSummaryTable(
      {
        baselineTools: 1,
        candidateTools: 1,
        waived: 2,
        expiredWaivers: ["TOOL_REMOVED list_notebooks"],
        findings: [
          {
            severity: "breaking",
            code: "REQUIRED_ADDED",
            tool: "search_notes",
            path: "/tools/search_notes/inputSchema/properties/workspace",
            message: "Property workspace is now required.",
            witness: { workspace: "acme" },
          },
        ],
      },
      { exitCode: 1 },
    );
    expect(markdown).toContain("2 waived");
    expect(markdown).toContain("Expired waivers:");
    expect(markdown).toContain("TOOL_REMOVED list_notebooks");
    expect(markdown).toContain("### Witness payloads");
    expect(markdown).toContain('"workspace": "acme"');
  });

  it("says could not run without inventing findings", () => {
    const markdown = formatSummaryTable(null, {
      couldNotRun: true,
      errorMessage: "baseline file is missing",
    });
    expect(markdown).toContain("Could not run");
    expect(markdown).toContain("baseline file is missing");
    expect(markdown).not.toContain("| Severity |");
  });
});

describe("action pull request comments", () => {
  const sameRepo = {
    pull_request: {
      number: 7,
      head: { repo: { fork: false, full_name: "acme/server" } },
      base: { repo: { full_name: "acme/server" } },
    },
  };
  const fork = {
    pull_request: {
      number: 8,
      head: { repo: { fork: true, full_name: "contributor/server" } },
      base: { repo: { full_name: "acme/server" } },
    },
  };

  it("comments only with a token on a same-repository pull_request", () => {
    expect(
      canCommentOnPullRequest({
        token: "ghs_test",
        eventName: "pull_request",
        event: sameRepo,
      }),
    ).toBe(true);
  });

  it("does not comment without a token, on push, or from a fork", () => {
    expect(
      canCommentOnPullRequest({ token: "", eventName: "pull_request", event: sameRepo }),
    ).toBe(false);
    expect(
      canCommentOnPullRequest({ token: "ghs_test", eventName: "push", event: sameRepo }),
    ).toBe(false);
    expect(
      canCommentOnPullRequest({ token: "ghs_test", eventName: "pull_request", event: fork }),
    ).toBe(false);
  });

  it("PATCHes an existing sticky comment and POSTs when none exists", async () => {
    const posted: Array<{ url: string; method: string; body?: string }> = [];
    const patched: Array<{ url: string; method: string; body?: string }> = [];

    const postFetch = async (url: string, init?: { method?: string; body?: string }) => {
      posted.push({ url: String(url), method: init?.method ?? "GET", body: init?.body });
      if ((init?.method ?? "GET") === "GET") {
        return {
          ok: true,
          status: 200,
          headers: { get: () => null },
          json: async () => [{ id: 1, body: "unrelated" }],
        };
      }
      return { ok: true, status: 201, headers: { get: () => null }, json: async () => ({}) };
    };

    const created = await upsertStickyComment({
      token: "ghs_test",
      repo: "acme/server",
      number: 7,
      body: "first run",
      fetchImpl: postFetch as unknown as typeof fetch,
    });
    expect(created.method).toBe("POST");
    expect(posted.some((call) => call.method === "POST")).toBe(true);
    expect(posted.find((call) => call.method === "POST")?.body).toContain(STICKY_COMMENT_MARKER);

    const patchFetch = async (url: string, init?: { method?: string; body?: string }) => {
      patched.push({ url: String(url), method: init?.method ?? "GET", body: init?.body });
      if ((init?.method ?? "GET") === "GET") {
        return {
          ok: true,
          status: 200,
          headers: { get: () => null },
          json: async () => [{ id: 42, body: `${STICKY_COMMENT_MARKER}\nold` }],
        };
      }
      return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({}) };
    };

    const updated = await upsertStickyComment({
      token: "ghs_test",
      repo: "acme/server",
      number: 7,
      body: "second run",
      fetchImpl: patchFetch as unknown as typeof fetch,
    });
    expect(updated.method).toBe("PATCH");
    expect(patched.some((call) => call.method === "PATCH" && call.url.includes("/issues/comments/42"))).toBe(
      true,
    );
    expect(findStickyComment([{ id: 42, body: `${STICKY_COMMENT_MARKER}\nold` }])?.id).toBe(42);
  });
});

describe("action check invocation", () => {
  it("builds a check command and never snapshot or update", () => {
    const stdio = buildCheckArgs({
      baseline: "mcp-tools.json",
      failOn: "breaking",
      command: "node server.js",
      url: "",
    });
    expect(stdio).toEqual([
      "check",
      "mcp-tools.json",
      "--json",
      "--fail-on",
      "breaking",
      "--",
      "node",
      "server.js",
    ]);
    expect(stdio).not.toContain("snapshot");
    expect(stdio).not.toContain("update");

    const http = buildCheckArgs({
      baseline: "mcp-tools.json",
      failOn: "review",
      command: "",
      url: "http://127.0.0.1:3000/mcp",
    });
    expect(http).toContain("--http");
    expect(http).not.toContain("--");
  });

  it("adds base-ref, policy, env-allow, header-env, and strict-hash flags", () => {
    const args = buildCheckArgs({
      baseline: "mcp-tools.json",
      failOn: "breaking",
      command: "node server.js",
      url: "",
      baseRef: "origin/main",
      policy: "mcp-compat.policy.json",
      envAllow: ["MCP_TOKEN"],
      headers: [{ header: "Authorization", envName: "MCP_HTTP_AUTH", value: "secret-value" }],
      strictHash: "true",
    });
    expect(args).toContain("--against");
    expect(args).toContain("origin/main");
    expect(args).toContain("--policy");
    expect(args).toContain("mcp-compat.policy.json");
    expect(args).toContain("--env");
    expect(args).toContain("MCP_TOKEN");
    expect(args).toContain("--header");
    expect(args).toContain("Authorization:secret-value");
    expect(args).toContain("--strict-hash");
    expect(args.indexOf("--against")).toBeLessThan(args.indexOf("--"));
  });

  it("uses command-args instead of splitCommand when provided", () => {
    const args = buildCheckArgs({
      baseline: "mcp-tools.json",
      failOn: "breaking",
      command: "ignored",
      commandArgs: ["node", "server file.js", "--flag=a b"],
      url: "",
    });
    expect(args.slice(-4)).toEqual(["--", "node", "server file.js", "--flag=a b"]);
  });

  it("splits a stdio command without a shell", () => {
    expect(splitCommand('node "server file.js" --flag')).toEqual([
      "node",
      "server file.js",
      "--flag",
    ]);
  });

  it("parses command-args JSON including spaces and quotes, and rejects invalid JSON", () => {
    expect(parseCommandArgs('["node", "server file.js", "--name=\\"quoted\\""]')).toEqual([
      "node",
      "server file.js",
      '--name="quoted"',
    ]);
    expect(() => parseCommandArgs("node server.js")).toThrow(/JSON array/);
    expect(() => parseCommandArgs('["node", ""]')).toThrow(/JSON array/);
    expect(() => parseCommandArgs('{"cmd":"node"}')).toThrow(/JSON array/);
  });

  it("parses env-allow and header-env without putting missing header secrets on argv", () => {
    expect(parseEnvAllow("MCP_TOKEN, API_KEY")).toEqual(["MCP_TOKEN", "API_KEY"]);
    expect(() => parseEnvAllow("MCP-TOKEN")).toThrow(/Invalid env-allow/);
    const headers = parseHeaderEnv("Authorization=MCP_HTTP_AUTH, X-Api-Key=MISSING_KEY", {
      MCP_HTTP_AUTH: "sekrit",
    });
    expect(headers).toEqual([{ header: "Authorization", envName: "MCP_HTTP_AUTH", value: "sekrit" }]);
  });

  it("rejects working-directory traversal outside GITHUB_WORKSPACE", () => {
    const workspace = join(tmpdir(), "mcp-workspace");
    expect(resolveWorkingDirectory(".", { workspace, cwd: workspace })).toBe(
      resolveWorkingDirectory(workspace, { workspace, cwd: workspace }),
    );
    expect(() => resolveWorkingDirectory("..", { workspace, cwd: workspace })).toThrow(
      /GITHUB_WORKSPACE/,
    );
    expect(() => resolveWorkingDirectory("../outside", { workspace, cwd: workspace })).toThrow(
      /GITHUB_WORKSPACE/,
    );
  });

  it("does not forward GITHUB_TOKEN or header env vars to the CLI child", () => {
    const child = buildCliEnv(
      {
        PATH: "/usr/bin",
        GITHUB_TOKEN: "ghs_secret",
        GH_TOKEN: "ghs_other",
        MCP_HTTP_AUTH: "header-secret",
        MCP_TOKEN: "stdio-secret",
      },
      { strip: ["MCP_HTTP_AUTH"] },
    );
    expect(child.GITHUB_TOKEN).toBeUndefined();
    expect(child.GH_TOKEN).toBeUndefined();
    expect(child.MCP_HTTP_AUTH).toBeUndefined();
    expect(child.MCP_TOKEN).toBe("stdio-secret");
    expect(child.PATH).toBe("/usr/bin");
  });

  it("prefers MCP_CATALOG_COMPAT_CLI locally, then Action dist/cli.js, then cwd dist, then npx", () => {
    expect(
      resolveCliLaunch({
        env: { MCP_CATALOG_COMPAT_CLI: "dist/cli.js", INPUT_VERSION: "0.2.0" },
        cwd: "/repo",
        exists: () => false,
      }),
    ).toMatchObject({ command: process.execPath, prefixArgs: ["dist/cli.js"], source: "env" });

    expect(
      resolveCliLaunch({
        env: { INPUT_VERSION: "0.2.0" },
        cwd: "/repo",
        actionPath: "/action",
        exists: (path) => String(path).replaceAll("\\", "/").endsWith("/action/dist/cli.js"),
      }),
    ).toMatchObject({ source: "local" });

    expect(
      resolveCliLaunch({
        env: { INPUT_VERSION: "0.2.0" },
        cwd: "/repo",
        platform: "linux",
        exists: () => false,
        warn: () => undefined,
      }),
    ).toEqual({
      command: "npx",
      prefixArgs: ["--yes", "--package=github:MiracAkdag/mcp-compat#v0.2.0", "mcp-catalog-compat"],
      source: "npx",
    });
  });

  it("blocks MCP_CATALOG_COMPAT_CLI on GitHub Actions unless override is allowed", () => {
    expect(allowCliOverride({ GITHUB_ACTIONS: "true" })).toBe(false);
    expect(allowCliOverride({ GITHUB_ACTIONS: "true", INPUT_ALLOW_CLI_OVERRIDE: "true" })).toBe(true);
    expect(
      resolveCliLaunch({
        env: {
          GITHUB_ACTIONS: "true",
          MCP_CATALOG_COMPAT_CLI: "evil.js",
          INPUT_VERSION: "0.2.0",
        },
        cwd: "/repo",
        actionPath: "/action",
        exists: (path) => String(path).replaceAll("\\", "/").endsWith("/action/dist/cli.js"),
      }),
    ).toMatchObject({ source: "local" });
  });

  it("falls back to version 0.5.0 when INPUT_VERSION is unset", () => {
    expect(
      resolveCliLaunch({
        env: {},
        cwd: "/repo",
        platform: "linux",
        exists: () => false,
        warn: () => undefined,
      }),
    ).toEqual({
      command: "npx",
      prefixArgs: ["--yes", "--package=github:MiracAkdag/mcp-compat#v0.5.0", "mcp-catalog-compat"],
      source: "npx",
    });
  });

  it("refuses floating version refs for the npx fallback", () => {
    expect(() =>
      resolveCliLaunch({
        env: { INPUT_VERSION: "main" },
        cwd: "/repo",
        exists: () => false,
      }),
    ).toThrow(/floating version/);
  });

  it("launches Windows npx through node and npx-cli.js", () => {
    const npxCli = "C:/Program Files/nodejs/node_modules/npm/bin/npx-cli.js";
    const launched = resolveNpxLaunch({
      platform: "win32",
      execPath: "C:/Program Files/nodejs/node.exe",
      env: { PATH: "C:/Program Files/nodejs" },
      exists: (path) => String(path).replaceAll("\\", "/") === npxCli,
    });
    expect(launched.command).toBe("C:/Program Files/nodejs/node.exe");
    expect(launched.prefixArgs.map((part) => part.replaceAll("\\", "/"))).toEqual([npxCli]);
  });

  it("redacts userinfo, query strings, and token path segments", () => {
    expect(redactUrl("https://user:pass@example.com/mcp?token=abc")).toBe(
      "https://***:***@example.com/mcp?***",
    );
    expect(redactUrl("https://example.com/v1/token/s3cr3t-value/mcp")).toContain("/token/***/");
  });
});

describe("action SARIF conversion", () => {
  it("produces SARIF 2.1.0 with witness metadata from JSON", () => {
    const sarif = JSON.parse(
      buildSarifFromJson(
        {
          baselineTools: 1,
          candidateTools: 0,
          findings: [
            {
              severity: "breaking",
              code: "TOOL_REMOVED",
              tool: "list_notebooks",
              path: "/tools/list_notebooks",
              message: 'Tool "list_notebooks" is missing from the candidate.',
              fix: "Keep the tool.",
              witness: { name: "list_notebooks" },
            },
          ],
        },
        "mcp-tools.json",
      ),
    ) as {
      version: string;
      runs: Array<{
        tool: { driver: { name: string } };
        results: Array<{
          ruleId: string;
          level: string;
          properties: { witness?: { name: string } };
        }>;
      }>;
    };
    expect(sarif.version).toBe("2.1.0");
    expect(sarif.runs[0]?.tool.driver.name).toBe("mcp-catalog-compat");
    expect(sarif.runs[0]?.results[0]?.ruleId).toBe("TOOL_REMOVED");
    expect(sarif.runs[0]?.results[0]?.level).toBe("error");
    expect(sarif.runs[0]?.results[0]?.properties.witness).toEqual({ name: "list_notebooks" });
  });
});

describe("action demo loop", () => {
  it("passes demo server A against the committed demo baseline", async () => {
    const status = await runAction({
      INPUT_BASELINE: "examples/demo/mcp-tools.json",
      INPUT_COMMAND: "node examples/demo/server-a.mjs",
      INPUT_FAIL_ON: "breaking",
      INPUT_COMMENT: "false",
    });
    expect(status).toBe(0);
  });

  it("fails demo server B against the committed demo baseline", async () => {
    const status = await runAction({
      INPUT_BASELINE: "examples/demo/mcp-tools.json",
      INPUT_COMMAND: "node examples/demo/server-b.mjs",
      INPUT_FAIL_ON: "breaking",
      INPUT_COMMENT: "false",
    });
    expect(status).toBe(1);
  });

  it("exits 2 when the baseline file is missing", async () => {
    const status = await runAction({
      INPUT_BASELINE: "examples/demo/does-not-exist.json",
      INPUT_COMMAND: "node examples/demo/server-a.mjs",
      INPUT_FAIL_ON: "breaking",
      INPUT_COMMENT: "false",
    });
    expect(status).toBe(2);
  });

  it("writes SARIF from the JSON report without a second server start", async () => {
    const dir = mkdtempSync(join(tmpdir(), "mcp-action-sarif-"));
    const sarifFile = join(dir, "out.sarif");
    const status = await runAction({
      INPUT_BASELINE: "examples/demo/mcp-tools.json",
      INPUT_COMMAND: "node examples/demo/server-b.mjs",
      INPUT_FAIL_ON: "breaking",
      INPUT_COMMENT: "false",
      INPUT_SARIF_FILE: sarifFile,
    });
    expect(status).toBe(1);
    const sarif = JSON.parse(readFileSync(sarifFile, "utf8")) as { version: string };
    expect(sarif.version).toBe("2.1.0");
  });
});

async function runAction(overrides: Record<string, string>): Promise<number> {
  const keys = [
    "INPUT_BASELINE",
    "INPUT_COMMAND",
    "INPUT_COMMAND_ARGS",
    "INPUT_URL",
    "INPUT_FAIL_ON",
    "INPUT_WORKING_DIRECTORY",
    "INPUT_COMMENT",
    "INPUT_SARIF_FILE",
    "INPUT_RESULT_JSON",
    "INPUT_BASE_REF",
    "INPUT_POLICY",
    "INPUT_STRICT_HASH",
    "GITHUB_TOKEN",
    "GITHUB_STEP_SUMMARY",
    "GITHUB_OUTPUT",
    "GITHUB_EVENT_NAME",
    "GITHUB_EVENT_PATH",
    "MCP_CATALOG_COMPAT_CLI",
  ];
  const previous = new Map<string, string | undefined>();
  for (const key of keys) previous.set(key, process.env[key]);
  for (const key of keys) delete process.env[key];
  process.env.GITHUB_ACTION_PATH = process.cwd();
  for (const [key, value] of Object.entries(overrides)) process.env[key] = value;
  try {
    return await main();
  } finally {
    for (const [key, value] of previous) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}
