import { readMessages, send, tool } from "./rpc.mjs";

const pages = {
  start: {
    tools: [tool("alpha", "First page")],
    nextCursor: "",
  },
  "": {
    tools: [tool("beta", "Second page, empty cursor")],
    nextCursor: "page-3",
  },
  "page-3": {
    tools: [tool("gamma", "Last page")],
  },
};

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
          "io.modelcontextprotocol/serverInfo": { name: "modern-fixture", version: "1.0.0" },
        },
      },
    });
    return;
  }

  if (message.method === "tools/list") {
    const cursor = message.params?.cursor;
    const page = cursor === undefined ? pages.start : pages[cursor];
    if (!page) {
      send({
        jsonrpc: "2.0",
        id: message.id,
        error: { code: -32602, message: "Unknown cursor" },
      });
      return;
    }
    send({
      jsonrpc: "2.0",
      id: message.id,
      result: { resultType: "complete", ttlMs: 0, cacheScope: "private", ...page },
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
