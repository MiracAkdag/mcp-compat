import { spawn } from "node:child_process";
import { CaptureError, STDIO_STDOUT_LIMIT_BYTES } from "./errors.js";
import { isFailure, isRequest, isResponse, parseJsonRpc, } from "./jsonrpc.js";
import { buildChildEnv, resolveSpawn } from "./spawn.js";
const STDERR_LIMIT = 8_000;
export class StdioTransport {
    child;
    pending = new Map();
    buffer = "";
    stderr = "";
    closed = false;
    exitError;
    constructor(target) {
        const launched = resolveSpawn(target.command, target.args);
        this.child = spawn(launched.command, launched.args, {
            cwd: target.cwd,
            env: buildChildEnv(target.env ?? {}),
            stdio: ["pipe", "pipe", "pipe"],
            windowsHide: true,
            shell: false,
        });
        this.child.stdout.setEncoding("utf8");
        this.child.stderr.setEncoding("utf8");
        this.child.stdout.on("data", (chunk) => this.onStdout(chunk));
        this.child.stderr.on("data", (chunk) => this.onStderr(chunk));
        this.child.on("error", (error) => {
            const hint = process.platform === "win32" && /npx(\.cmd)?$/i.test(target.command)
                ? " On Windows the client launches npx through node and npx-cli.js."
                : "";
            this.failAll(new CaptureError(`Cannot start ${target.command}: ${error.message}.${hint}`));
        });
        this.child.on("exit", (code, signal) => {
            if (this.closed)
                return;
            const reason = signal ? `signal ${signal}` : `exit ${code ?? "unknown"}`;
            this.failAll(new CaptureError(`Server process ended before the catalog was captured (${reason}).`, this.stderrTail()));
        });
    }
    stderrTail() {
        const text = this.stderr.trim();
        return text.length > 0 ? text : undefined;
    }
    async request(message, timeoutMs) {
        if (this.exitError)
            throw this.exitError;
        this.write(message);
        const key = String(message.id);
        return await new Promise((resolve, reject) => {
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
    notify(message) {
        if (this.closed || this.child.stdin.destroyed)
            return;
        this.write(message);
    }
    async close() {
        if (this.closed)
            return;
        this.closed = true;
        this.failAll(new CaptureError("Capture closed."));
        if (!this.child.stdin.destroyed)
            this.child.stdin.end();
        const exited = await Promise.race([
            onceExit(this.child).then(() => true),
            delay(2_000).then(() => false),
        ]);
        if (!exited && this.child.exitCode === null) {
            this.child.kill();
            await Promise.race([onceExit(this.child), delay(1_000)]);
        }
    }
    write(message) {
        const line = `${JSON.stringify(message)}\n`;
        this.child.stdin.write(line);
    }
    onStdout(chunk) {
        if (this.closed || this.exitError)
            return;
        this.buffer += chunk;
        while (true) {
            const newline = this.buffer.indexOf("\n");
            if (newline === -1) {
                if (utf8Bytes(this.buffer) > STDIO_STDOUT_LIMIT_BYTES) {
                    this.buffer = "";
                    this.failAll(new CaptureError(`Server stdout exceeded the ${STDIO_STDOUT_LIMIT_BYTES}-byte unterminated buffer limit.`, this.stderrTail()));
                }
                return;
            }
            const raw = this.buffer.slice(0, newline).replace(/\r$/, "");
            this.buffer = this.buffer.slice(newline + 1);
            if (utf8Bytes(raw) > STDIO_STDOUT_LIMIT_BYTES) {
                this.buffer = "";
                this.failAll(new CaptureError(`Server stdout line exceeded the ${STDIO_STDOUT_LIMIT_BYTES}-byte limit.`, this.stderrTail()));
                return;
            }
            if (raw.trim().length === 0)
                continue;
            this.onLine(raw);
            if (this.exitError)
                return;
        }
    }
    onLine(raw) {
        let parsed;
        try {
            parsed = JSON.parse(raw);
        }
        catch {
            this.failAll(new CaptureError("Server wrote a non-JSON line to stdout. MCP stdout must contain only JSON-RPC messages.", this.stderrTail()));
            return;
        }
        let message;
        try {
            message = parseJsonRpc(parsed);
        }
        catch (error) {
            this.failAll(error instanceof CaptureError ? error : new CaptureError(String(error)));
            return;
        }
        if (isRequest(message)) {
            this.answerServerRequest(message);
            return;
        }
        if (!isResponse(message) || message.id === null)
            return;
        const pending = this.pending.get(String(message.id));
        if (!pending)
            return;
        clearTimeout(pending.timer);
        this.pending.delete(String(message.id));
        if (isFailure(message) && message.error.code === undefined) {
            pending.reject(new CaptureError("Server returned a malformed JSON-RPC error."));
            return;
        }
        pending.resolve(message);
    }
    answerServerRequest(message) {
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
    onStderr(chunk) {
        this.stderr += chunk;
        if (this.stderr.length > STDERR_LIMIT) {
            this.stderr = this.stderr.slice(this.stderr.length - STDERR_LIMIT);
        }
    }
    failAll(error) {
        this.exitError = error;
        for (const [key, pending] of this.pending) {
            clearTimeout(pending.timer);
            pending.reject(error);
            this.pending.delete(key);
        }
    }
}
function onceExit(child) {
    if (child.exitCode !== null)
        return Promise.resolve();
    return new Promise((resolve) => child.once("exit", () => resolve()));
}
function delay(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}
function utf8Bytes(text) {
    return Buffer.byteLength(text, "utf8");
}
export function nextId(state) {
    state.n += 1;
    return state.n;
}
