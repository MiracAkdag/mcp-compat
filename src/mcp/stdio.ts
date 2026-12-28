import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { CaptureError, STDIO_STDOUT_LIMIT_BYTES } from "./errors.js";
import {
  isFailure,
  isRequest,
  isResponse,
  parseJsonRpc,
  type JsonRpcId,
  type JsonRpcMessage,
  type JsonRpcNotification,
  type JsonRpcRequest,
} from "./jsonrpc.js";
import { buildChildEnv, resolveSpawn } from "./spawn.js";

const STDERR_LIMIT = 8_000;
const STDIN_GRACE_MS = 500;
const TERM_GRACE_MS = 500;

export interface StdioTarget {
  command: string;
  args: string[];
  env?: Record<string, string>;
  cwd?: string;
}

interface Pending {
  resolve: (message: JsonRpcMessage) => void;
  reject: (error: Error) => void;
  timer: NodeJS.Timeout;
}

export class StdioTransport {
  private readonly child: ChildProcessWithoutNullStreams;
  private readonly pending = new Map<string, Pending>();
  private buffer = "";
  private stderr = "";
  private closed = false;
  private exitError: CaptureError | undefined;

  constructor(target: StdioTarget) {
    const launched = resolveSpawn(target.command, target.args);
    this.child = spawn(launched.command, launched.args, {
      cwd: target.cwd,
      env: buildChildEnv(target.env ?? {}),
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
      shell: false,
      detached: process.platform !== "win32",
    });

    this.child.stdout.setEncoding("utf8");
    this.child.stderr.setEncoding("utf8");
    this.child.stdin.on("error", () => {
      // EPIPE after the child exits must not become an unhandled stream error.
    });
    this.child.stdout.on("data", (chunk: string) => this.onStdout(chunk));
    this.child.stderr.on("data", (chunk: string) => this.onStderr(chunk));
    this.child.on("error", (error) => {
      const hint =
        process.platform === "win32" && /npx(\.cmd)?$/i.test(target.command)
          ? " On Windows the client launches npx through node and npx-cli.js."
          : "";
      this.failAll(new CaptureError(`Cannot start ${target.command}: ${error.message}.${hint}`));
    });
    this.child.on("exit", (code, signal) => {
      if (this.closed) return;
      const reason = signal ? `signal ${signal}` : `exit ${code ?? "unknown"}`;
      this.failAll(new CaptureError(`Server process ended before the catalog was captured (${reason}).`, this.stderrTail()));
    });
  }

  stderrTail(): string | undefined {
    const text = this.stderr.trim();
    return text.length > 0 ? text : undefined;
  }

  async request(message: JsonRpcRequest, timeoutMs: number): Promise<JsonRpcMessage> {
    if (this.exitError) throw this.exitError;
    this.write(message);
    const key = String(message.id);
    return await new Promise<JsonRpcMessage>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(key);
        this.notify({
          jsonrpc: "2.0",
          method: "notifications/cancelled",
          params: { requestId: message.id, reason: "timeout" },
        });
        reject(new CaptureError(`Timed out waiting for ${message.method}.`, this.stderrTail()));
      }, timeoutMs);
      this.pending.set(key, { resolve, reject, timer });
    });
  }

  notify(message: JsonRpcNotification): void {
    if (this.closed || this.child.stdin.destroyed) return;
    this.write(message);
  }

  async close(): Promise<void> {
    if (this.closed) return;
    this.closed = true;
    this.failAll(new CaptureError("Capture closed."));
    try {
      if (!this.child.stdin.destroyed) this.child.stdin.end();
    } catch {
      // stdin may already be closed.
    }

    if (await waitForExit(this.child, STDIN_GRACE_MS)) return;

    sendSignal(this.child, "SIGTERM");
    if (await waitForExit(this.child, TERM_GRACE_MS)) return;

    forceKill(this.child);
    await waitForExit(this.child, TERM_GRACE_MS);
  }

  private write(message: JsonRpcRequest | JsonRpcNotification | Record<string, unknown>): void {
    const line = `${JSON.stringify(message)}\n`;
    try {
      this.child.stdin.write(line);
    } catch {
      // A closed stdin is reported through the error listener or a later timeout.
    }
  }

  private onStdout(chunk: string): void {
    if (this.closed || this.exitError) return;
    this.buffer += chunk;
    while (true) {
      const newline = this.buffer.indexOf("\n");
      if (newline === -1) {
        if (utf8Bytes(this.buffer) > STDIO_STDOUT_LIMIT_BYTES) {
          this.buffer = "";
          this.failAll(
            new CaptureError(
              `Server stdout exceeded the ${STDIO_STDOUT_LIMIT_BYTES}-byte unterminated buffer limit.`,
              this.stderrTail(),
            ),
          );
        }
        return;
      }
      const raw = this.buffer.slice(0, newline).replace(/\r$/, "");
      this.buffer = this.buffer.slice(newline + 1);
      if (utf8Bytes(raw) > STDIO_STDOUT_LIMIT_BYTES) {
        this.buffer = "";
        this.failAll(
          new CaptureError(
            `Server stdout line exceeded the ${STDIO_STDOUT_LIMIT_BYTES}-byte limit.`,
            this.stderrTail(),
          ),
        );
        return;
      }
      if (raw.trim().length === 0) continue;
      this.onLine(raw);
      if (this.exitError) return;
    }
  }

  private onLine(raw: string): void {
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw) as unknown;
    } catch {
      this.failAll(
        new CaptureError("Server wrote a non-JSON line to stdout. MCP stdout must contain only JSON-RPC messages.", this.stderrTail()),
      );
      return;
    }

    let message: JsonRpcMessage;
    try {
      message = parseJsonRpc(parsed);
    } catch (error) {
      this.failAll(error instanceof CaptureError ? error : new CaptureError(String(error)));
      return;
    }

    if (isRequest(message)) {
      this.answerServerRequest(message);
      return;
    }
    if (!isResponse(message) || message.id === null) return;

    const pending = this.pending.get(String(message.id));
    if (!pending) return;
    clearTimeout(pending.timer);
    this.pending.delete(String(message.id));
    if (isFailure(message) && message.error.code === undefined) {
      pending.reject(new CaptureError("Server returned a malformed JSON-RPC error."));
      return;
    }
    pending.resolve(message);
  }

  private answerServerRequest(message: JsonRpcRequest): void {
    if (message.method === "ping") {
      this.write({ jsonrpc: "2.0", id: message.id, result: {} });
      return;
    }
    this.write({
      jsonrpc: "2.0",
      id: message.id,
      error: { code: -32601, message: `mcp-compat does not implement ${message.method}` },
    });
  }

  private onStderr(chunk: string): void {
    this.stderr += chunk;
    if (this.stderr.length > STDERR_LIMIT) {
      this.stderr = this.stderr.slice(this.stderr.length - STDERR_LIMIT);
    }
  }

  private failAll(error: CaptureError): void {
    this.exitError = error;
    for (const [key, pending] of this.pending) {
      clearTimeout(pending.timer);
      pending.reject(error);
      this.pending.delete(key);
    }
  }
}

function waitForExit(child: ChildProcessWithoutNullStreams, timeoutMs: number): Promise<boolean> {
  if (alreadyExited(child)) return Promise.resolve(true);
  return Promise.race([onceExit(child).then(() => true), delay(timeoutMs).then(() => alreadyExited(child))]);
}

function onceExit(child: ChildProcessWithoutNullStreams): Promise<void> {
  if (alreadyExited(child)) return Promise.resolve();
  return new Promise((resolve) => child.once("exit", () => resolve()));
}

function alreadyExited(child: ChildProcessWithoutNullStreams): boolean {
  return child.exitCode !== null || child.signalCode !== null;
}

function sendSignal(child: ChildProcessWithoutNullStreams, signal: NodeJS.Signals): void {
  if (alreadyExited(child) || child.pid === undefined) return;
  try {
    if (process.platform !== "win32") {
      try {
        process.kill(-child.pid, signal);
        return;
      } catch {
        // Fall through to killing the child directly.
      }
    }
    child.kill(signal);
  } catch {
    // Child already exited.
  }
}

function forceKill(child: ChildProcessWithoutNullStreams): void {
  if (alreadyExited(child) || child.pid === undefined) return;
  try {
    if (process.platform === "win32") {
      const killer = spawn("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
        shell: false,
        stdio: "ignore",
        windowsHide: true,
      });
      killer.on("error", () => {
        try {
          child.kill();
        } catch {
          // Child already exited.
        }
      });
      return;
    }
    sendSignal(child, "SIGKILL");
  } catch {
    try {
      child.kill("SIGKILL");
    } catch {
      // Child already exited.
    }
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function utf8Bytes(text: string): number {
  return Buffer.byteLength(text, "utf8");
}

export function nextId(state: { n: number }): JsonRpcId {
  state.n += 1;
  return state.n;
}
