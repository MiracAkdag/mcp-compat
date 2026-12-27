import { CaptureError } from "./errors.js";
export function isRecord(value) {
    return !!value && typeof value === "object" && !Array.isArray(value);
}
export function parseJsonRpc(value) {
    if (!isRecord(value) || value.jsonrpc !== "2.0") {
        throw new CaptureError("Server sent a message that is not JSON-RPC 2.0.");
    }
    return value;
}
export function isResponse(message) {
    return "id" in message && ("result" in message || "error" in message) && !("method" in message);
}
export function isRequest(message) {
    return "method" in message && "id" in message && !("result" in message) && !("error" in message);
}
export function isFailure(message) {
    return isResponse(message) && "error" in message;
}
export function isSuccess(message) {
    return isResponse(message) && "result" in message;
}
export function supportedVersionsFromError(error) {
    if (!isRecord(error.data) || !Array.isArray(error.data.supported))
        return [];
    return error.data.supported.filter((item) => typeof item === "string");
}
