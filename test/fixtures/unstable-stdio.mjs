import { readMessages, send, tool } from "./rpc.mjs";

let drains = 0;

readMessages((message) => {
  if (message.method === "server/discover") {
    send({
      jsonrpc: "2.0",
      id: message.id,
      result: {
        resultType: "complete",
        supportedVersions: ["2026-07-28"],
        capabilities: { tools: {} },
        _meta: {
          "io.modelcontextprotocol/serverInfo": { name: "unstable-fixture", version: "1.0.0" },
        },
      },
    });
    return;
  }

  if (message.method === "tools/list") {
    if (message.params?.cursor === undefined) drains += 1;
    const tools =
      drains <= 1
        ? [tool("alpha", "First listing")]
        : [tool("alpha", "First listing"), tool("beta", "Second listing")];
    send({
      jsonrpc: "2.0",
      id: message.id,
      result: { resultType: "complete", tools },
    });
    return;
  }

  if (message.id !== undefined) {
    send({
      jsonrpc: "2.0",
      id: message.id,
      error: { code: -32601, message: `Unknown method ${message.method}` },
    });
  }
});
