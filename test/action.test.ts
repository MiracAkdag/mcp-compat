import { describe, expect, it } from "vitest";
import {
  buildCheckArgs,
  canCommentOnPullRequest,
  escapeMarkdownCell,
  escapeWorkflowData,
  formatSummaryTable,
  resolveCliLaunch,
  resolveNpxLaunch,
  splitCommand,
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

  it("splits a stdio command without a shell", () => {
    expect(splitCommand('node "server file.js" --flag')).toEqual([
      "node",
      "server file.js",
      "--flag",
    ]);
  });

  it("prefers MCP_CATALOG_COMPAT_CLI, then Action dist/cli.js, then cwd dist, then npx", () => {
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
      }),
    ).toEqual({
      command: "npx",
      prefixArgs: ["--yes", "--package=github:MiracAkdag/mcp-compat#v0.2.0", "mcp-catalog-compat"],
      source: "npx",
    });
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
});
