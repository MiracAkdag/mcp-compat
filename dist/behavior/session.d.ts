import { type JsonRpcMessage } from "../mcp/jsonrpc.js";
import type { SnapshotTarget } from "../snapshot.js";
export interface CallSession {
    era: "modern" | "legacy";
    protocolVersion: string;
    callTool(name: string, args: Record<string, unknown>, timeoutMs: number): Promise<JsonRpcMessage>;
    ping(timeoutMs: number): Promise<void>;
    close(): Promise<void>;
}
export declare function openCallSession(target: SnapshotTarget, timeoutMs: number): Promise<CallSession>;
