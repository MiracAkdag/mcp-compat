import { execFileSync } from "node:child_process";

/** Default git-blob size cap: 20 MiB. */
export const GIT_MAX_BYTES = 20 * 1024 * 1024;

const REF_PATTERN = /^[A-Za-z0-9._/~^@-]+$/;

export class GitRefError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GitRefError";
  }
}

export interface ReadFileFromGitRefOptions {
  cwd?: string;
  defaultPath?: string;
  maxBytes?: number;
}

export function parseAgainstSpec(
  spec: string,
  defaultPath?: string,
): { ref: string; path: string } {
  if (typeof spec !== "string" || spec.length === 0) {
    throw new GitRefError("Git baseline spec is empty.");
  }
  if (spec.includes("\0")) {
    throw new GitRefError("Git baseline spec must not contain null bytes.");
  }

  const colon = spec.indexOf(":");
  let ref: string;
  let path: string | undefined;

  if (colon === -1) {
    ref = spec;
    path = defaultPath;
  } else {
    ref = spec.slice(0, colon);
    path = spec.slice(colon + 1);
  }

  validateRef(ref);

  if (path === undefined || path.length === 0) {
    throw new GitRefError(
      `Git baseline spec "${spec}" has no file path. Use <ref>:<path> or pass a default path such as "mcp-tools.json".`,
    );
  }

  validateRepoPath(path);
  return { ref, path };
}

export function readFileFromGitRef(
  spec: string,
  options?: ReadFileFromGitRefOptions,
): { ref: string; path: string; content: string; commitSha: string } {
  const parsed = parseAgainstSpec(spec, options?.defaultPath);
  const maxBytes = options?.maxBytes ?? GIT_MAX_BYTES;
  if (!Number.isFinite(maxBytes) || maxBytes <= 0) {
    throw new GitRefError("maxBytes must be a positive number.");
  }

  const cwd = options?.cwd;
  const commitSha = resolveCommitSha(parsed.ref, cwd);
  const content = showFileAtCommit(commitSha, parsed.path, cwd, maxBytes);
  return { ref: parsed.ref, path: parsed.path, content, commitSha };
}

function validateRef(ref: string): void {
  if (ref.length === 0) {
    throw new GitRefError("Git ref is empty.");
  }
  if (ref.startsWith("-")) {
    throw new GitRefError(`Git ref "${ref}" must not start with "-".`);
  }
  if (ref.includes("..")) {
    throw new GitRefError(`Git ref "${ref}" must not contain "..".`);
  }
  if (!REF_PATTERN.test(ref)) {
    throw new GitRefError(
      `Git ref "${ref}" contains characters outside [A-Za-z0-9._/~^@-]. Whitespace and shell metacharacters are rejected.`,
    );
  }
}

function validateRepoPath(path: string): void {
  if (/[\u0000-\u001f\u007f]/.test(path)) {
    throw new GitRefError("Git file path must not contain ASCII control characters.");
  }
  if (path.includes("\\")) {
    throw new GitRefError(
      `Git file path "${path}" must use POSIX separators ("/"), not backslashes.`,
    );
  }
  if (path.startsWith("/") || /^[A-Za-z]:/.test(path)) {
    throw new GitRefError(`Git file path "${path}" must be repository-relative, not absolute.`);
  }
  const segments = path.split("/");
  if (segments.some((segment) => segment.length === 0 || segment === "." || segment === "..")) {
    throw new GitRefError(
      `Git file path "${path}" must not contain empty, ".", or ".." segments.`,
    );
  }
}

function resolveCommitSha(ref: string, cwd: string | undefined): string {
  const output = runGit(["rev-parse", "--verify", `${ref}^{commit}`], cwd, 64 * 1024);
  const sha = output.trim();
  if (!/^[0-9a-f]{40,64}$/i.test(sha)) {
    throw new GitRefError(`git rev-parse returned an unexpected commit id for ref "${ref}".`);
  }
  return sha.toLowerCase();
}

function showFileAtCommit(
  commitSha: string,
  path: string,
  cwd: string | undefined,
  maxBytes: number,
): string {
  try {
    return runGit(["show", `${commitSha}:${path}`], cwd, maxBytes);
  } catch (error) {
    if (error instanceof GitRefError) {
      if (/ENOBUFS|maxBuffer|stdout maxBuffer/i.test(error.message)) {
        throw new GitRefError(
          `File "${path}" at commit ${commitSha} exceeds the ${maxBytes}-byte limit.`,
        );
      }
      if (
        /does not exist|exists on disk, but not in|path .* does not exist|bad object|invalid object/i.test(
          error.message,
        )
      ) {
        throw new GitRefError(
          `File "${path}" was not found at commit ${commitSha}. Check the path in the --against spec.`,
        );
      }
      throw error;
    }
    throw error;
  }
}

function runGit(args: string[], cwd: string | undefined, maxBuffer: number): string {
  try {
    const options: {
      encoding: "utf8";
      maxBuffer: number;
      shell: false;
      stdio: ["ignore", "pipe", "pipe"];
      cwd?: string;
      windowsHide: boolean;
    } = {
      encoding: "utf8",
      maxBuffer,
      shell: false,
      stdio: ["ignore", "pipe", "pipe"],
      windowsHide: true,
    };
    if (cwd !== undefined) options.cwd = cwd;
    return execFileSync("git", args, options);
  } catch (error) {
    throw wrapGitError(error, args, cwd);
  }
}

function wrapGitError(error: unknown, args: string[], cwd: string | undefined): GitRefError {
  const err = error as {
    code?: string | number;
    errno?: string | number;
    status?: number;
    message?: string;
    stderr?: string | Buffer;
    stdout?: string | Buffer;
  };
  const stderr = bufferToString(err.stderr).trim();
  const stdout = bufferToString(err.stdout).trim();
  const detail = stderr || stdout || err.message || String(error);
  const where = cwd ? ` (cwd ${cwd})` : "";

  if (err.code === "ENOENT" || err.errno === "ENOENT") {
    return new GitRefError(
      `git is not installed or not on PATH${where}. Install Git and retry the --against baseline.`,
    );
  }
  if (err.code === "ENOBUFS" || /maxBuffer/i.test(String(err.message))) {
    return new GitRefError(`git ${args.join(" ")} output exceeded the configured size limit.`);
  }

  if (args[0] === "rev-parse") {
    return new GitRefError(
      `Git ref was not found${where}: ${detail}. Check that the ref exists in this repository.`,
    );
  }
  if (args[0] === "show") {
    return new GitRefError(`Could not read file from git${where}: ${detail}`);
  }
  return new GitRefError(`git ${args.join(" ")} failed${where}: ${detail}`);
}

function bufferToString(value: string | Buffer | undefined): string {
  if (value === undefined) return "";
  return typeof value === "string" ? value : value.toString("utf8");
}
