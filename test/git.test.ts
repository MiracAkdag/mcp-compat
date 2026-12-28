import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { GitRefError, parseAgainstSpec, readFileFromGitRef } from "../src/git.js";

const tempDirs: string[] = [];

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("parseAgainstSpec", () => {
  it("uses the default path when the spec is only a ref", () => {
    expect(parseAgainstSpec("origin/main", "mcp-tools.json")).toEqual({
      ref: "origin/main",
      path: "mcp-tools.json",
    });
  });

  it("parses origin/main:path/to/mcp-tools.json", () => {
    expect(parseAgainstSpec("origin/main:path/to/mcp-tools.json")).toEqual({
      ref: "origin/main",
      path: "path/to/mcp-tools.json",
    });
  });

  it("parses HEAD~1, a full SHA, and a tag", () => {
    expect(parseAgainstSpec("HEAD~1:mcp-tools.json")).toEqual({
      ref: "HEAD~1",
      path: "mcp-tools.json",
    });
    const sha = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
    expect(parseAgainstSpec(`${sha}:mcp-tools.json`)).toEqual({
      ref: sha,
      path: "mcp-tools.json",
    });
    expect(parseAgainstSpec("v0.4.0:mcp-tools.json")).toEqual({
      ref: "v0.4.0",
      path: "mcp-tools.json",
    });
  });

  it("rejects option injection such as a leading -c", () => {
    expect(() => parseAgainstSpec("-c:mcp-tools.json")).toThrow(GitRefError);
    expect(() => parseAgainstSpec("-c")).toThrow(GitRefError);
    expect(() => parseAgainstSpec("--upload-pack=evil:mcp-tools.json")).toThrow(GitRefError);
  });

  it("rejects .. path traversal", () => {
    expect(() => parseAgainstSpec("HEAD:../secret.json")).toThrow(GitRefError);
    expect(() => parseAgainstSpec("HEAD:foo/../../etc/passwd")).toThrow(GitRefError);
  });

  it("rejects absolute paths", () => {
    expect(() => parseAgainstSpec("HEAD:/etc/passwd")).toThrow(GitRefError);
  });

  it("rejects refs containing .. or whitespace", () => {
    expect(() => parseAgainstSpec("A..B:mcp-tools.json")).toThrow(GitRefError);
    expect(() => parseAgainstSpec("origin/main extra:mcp-tools.json")).toThrow(GitRefError);
  });

  it("rejects ASCII control characters in the file path", () => {
    expect(() => parseAgainstSpec("HEAD:mcp-tools.json\n")).toThrow(GitRefError);
    expect(() => parseAgainstSpec("HEAD:mcp-tools.json\t")).toThrow(GitRefError);
    expect(() => parseAgainstSpec("HEAD:foo\u0001bar.json")).toThrow(GitRefError);
  });
});

describe("readFileFromGitRef", () => {
  it("reads a baseline file from HEAD~1 in a real repository", () => {
    const repo = initRepoWithTwoCommits();
    const baseline = readFileFromGitRef("HEAD~1:mcp-tools.json", { cwd: repo });
    expect(baseline.ref).toBe("HEAD~1");
    expect(baseline.path).toBe("mcp-tools.json");
    expect(baseline.content).toBe('{"tools":[{"name":"ping"}]}\n');
    expect(baseline.commitSha).toMatch(/^[0-9a-f]{40}$/);

    const viaDefault = readFileFromGitRef("HEAD~1", {
      cwd: repo,
      defaultPath: "mcp-tools.json",
    });
    expect(viaDefault.content).toBe(baseline.content);
    expect(viaDefault.commitSha).toBe(baseline.commitSha);

    const head = readFileFromGitRef("HEAD:mcp-tools.json", { cwd: repo });
    expect(head.content).toBe('{"tools":[{"name":"ping"},{"name":"pong"}]}\n');
    expect(head.commitSha).not.toBe(baseline.commitSha);
  });

  it("errors when the file is missing at that ref", () => {
    const repo = initRepoWithTwoCommits();
    expect(() => readFileFromGitRef("HEAD~1:missing.json", { cwd: repo })).toThrow(GitRefError);
    expect(() => readFileFromGitRef("HEAD~1:missing.json", { cwd: repo })).toThrow(
      /not found|missing/i,
    );
  });

  it("errors when the ref is missing", () => {
    const repo = initRepoWithTwoCommits();
    expect(() => readFileFromGitRef("does-not-exist:mcp-tools.json", { cwd: repo })).toThrow(
      GitRefError,
    );
    expect(() => readFileFromGitRef("does-not-exist:mcp-tools.json", { cwd: repo })).toThrow(
      /not found|ref/i,
    );
  });
});

function initRepoWithTwoCommits(): string {
  const repo = mkdtempSync(join(tmpdir(), "mcp-compat-git-"));
  tempDirs.push(repo);
  git(repo, ["init"]);
  git(repo, ["config", "user.name", "mcp-compat-test"]);
  git(repo, ["config", "user.email", "mcp-compat-test@example.com"]);
  git(repo, ["config", "commit.gpgsign", "false"]);
  git(repo, ["config", "core.autocrlf", "false"]);

  writeFileSync(join(repo, "mcp-tools.json"), '{"tools":[{"name":"ping"}]}\n');
  git(repo, ["add", "mcp-tools.json"]);
  git(repo, ["commit", "-m", "baseline"]);

  writeFileSync(join(repo, "mcp-tools.json"), '{"tools":[{"name":"ping"},{"name":"pong"}]}\n');
  git(repo, ["add", "mcp-tools.json"]);
  git(repo, ["commit", "-m", "candidate"]);
  return repo;
}

function git(cwd: string, args: string[]): void {
  execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    shell: false,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
}
