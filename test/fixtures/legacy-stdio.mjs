import { readMessages, send, tool } from "./rpc.mjs";

let initialized = false;

readMessages((message) => {
  if (message.method === "server/discover") {
    send({
      jsonrpc: "2.0",
      id: message.id,
      error: { code: -32601, message: "Method not found" },
    });
    return;
  }

  if (message.method === "initialize") {
    send({
      jsonrpc: "2.0",
      id: message.id,
      result: {
        protocolVersion: "2025-11-25",
        capabilities: { tools: {} },
        serverInfo: { name: "legacy-fixture", version: "1.0.0" },
      },
    });
    return;
  }

  if (message.method === "notifications/initialized") {
    initialized = true;
    send({ jsonrpc: "2.0", id: "server-ping", method: "ping" });
    return;
  }

  if (message.id === "server-ping" && message.result) {
    return;
  }

  if (message.method === "tools/list") {
    if (!initialized) {
      send({
        jsonrpc: "2.0",
        id: message.id,
        error: { code: -32000, message: "Client skipped handshake" },
      });
      return;
    }
    send({
      jsonrpc: "2.0",
      id: message.id,
      result: { tools: [tool("legacy_echo", "Legacy tool")] },
    });
    return;
  }

  if (message.id !== undefined && message.method) {
    send({
      jsonrpc: "2.0",
      id: message.id,
      error: { code: -32601, message: `Unknown method ${message.method}` },
    });
  }
});
