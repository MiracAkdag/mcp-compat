import { readMessages, send } from "./rpc.mjs";

const tools = [
  {
    name: "echo",
    description: "Echo a message. Read-style fixture tool.",
    annotations: { readOnlyHint: true },
    inputSchema: {
      type: "object",
      properties: { message: { type: "string" } },
      required: ["message"],
      additionalProperties: false,
    },
    outputSchema: {
      type: "object",
      properties: { message: { type: "string" } },
      required: ["message"],
      additionalProperties: false,
    },
  },
  {
    name: "crash",
    description: "Exits the process if called. Must never be invoked unless allowlisted.",
    annotations: { readOnlyHint: true, destructiveHint: true },
    inputSchema: {
      type: "object",
      properties: { reason: { type: "string" } },
      required: ["reason"],
      additionalProperties: false,
    },
  },
  {
    name: "unproven",
    description: "Schema uses anyOf, so arguments cannot be generated.",
    annotations: { readOnlyHint: true },
    inputSchema: {
      type: "object",
      properties: {
        query: { anyOf: [{ type: "string" }, { type: "number" }] },
      },
      required: ["query"],
      additionalProperties: false,
    },
  },
  {
    name: "bad_output",
    description: "Returns structuredContent that does not match outputSchema.",
    inputSchema: {
      type: "object",
      properties: { message: { type: "string" } },
      required: ["message"],
      additionalProperties: false,
    },
    outputSchema: {
      type: "object",
      properties: { message: { type: "string" }, count: { type: "integer" } },
      required: ["message", "count"],
      additionalProperties: false,
    },
  },
  {
    name: "lenient",
    description: "Accepts a missing required field. Used to prove invalid-argument detection.",
    inputSchema: {
      type: "object",
      properties: { message: { type: "string" } },
      required: ["message"],
      additionalProperties: false,
    },
  },
];

readMessages((message) => {
  if (message.method === "server/discover") {
    send({
      jsonrpc: "2.0",
      id: message.id,
      result: {
        resultType: "complete",
        supportedVersions: ["2026-07-28"],
        capabilities: { tools: {} },
        ttlMs: 0,
        cacheScope: "private",
        _meta: {
          "io.modelcontextprotocol/serverInfo": { name: "behavior-fixture", version: "1.0.0" },
        },
      },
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
        serverInfo: { name: "behavior-fixture", version: "1.0.0" },
      },
    });
    return;
  }

  if (message.method === "notifications/initialized") {
    return;
  }

  if (message.method === "tools/list") {
    send({
      jsonrpc: "2.0",
      id: message.id,
      result: { resultType: "complete", ttlMs: 0, cacheScope: "private", tools },
    });
    return;
  }

  if (message.method === "tools/call") {
    const name = message.params?.name;
    const args = message.params?.arguments ?? {};
    if (name === "crash") {
      process.exit(1);
    }
    if (name === "echo") {
      if (typeof args.message !== "string") {
        send({
          jsonrpc: "2.0",
          id: message.id,
          error: { code: -32602, message: "message is required" },
        });
        return;
      }
      send(callResult(message.id, { message: args.message }));
      return;
    }
    if (name === "bad_output") {
      if (typeof args.message !== "string") {
        send({
          jsonrpc: "2.0",
          id: message.id,
          error: { code: -32602, message: "message is required" },
        });
        return;
      }
      send(callResult(message.id, { message: 12 }));
      return;
    }
    if (name === "lenient") {
      send(callResult(message.id, { message: args.message ?? "" }));
      return;
    }
    if (name === "unproven") {
      send({
        jsonrpc: "2.0",
        id: message.id,
        error: { code: -32602, message: "unproven arguments" },
      });
      return;
    }
    send({
      jsonrpc: "2.0",
      id: message.id,
      error: { code: -32602, message: `Unknown tool ${name}` },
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

function callResult(id, structuredContent) {
  return {
    jsonrpc: "2.0",
    id,
    result: {
      resultType: "complete",
      content: [{ type: "text", text: JSON.stringify(structuredContent) }],
      structuredContent,
      isError: false,
    },
  };
}
