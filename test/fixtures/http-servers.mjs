import { createServer } from "node:http";
import { tool } from "./rpc.mjs";

export function startModernHttp() {
  return listen((req, body, res) => {
    if (req.method !== "POST") {
      res.writeHead(405).end();
      return;
    }
    const message = JSON.parse(body);
    if (message.method === "server/discover") {
      json(res, {
        jsonrpc: "2.0",
        id: message.id,
        result: {
          resultType: "complete",
          supportedVersions: ["2026-07-28"],
          capabilities: { tools: {} },
          ttlMs: 0,
          cacheScope: "private",
          _meta: { "io.modelcontextprotocol/serverInfo": { name: "modern-http", version: "1.0.0" } },
        },
      });
      return;
    }
    if (message.method === "tools/list") {
      const payload = {
        jsonrpc: "2.0",
        id: message.id,
        result: {
          resultType: "complete",
          tools: [tool("http_alpha", "HTTP tool")],
          ttlMs: 0,
          cacheScope: "private",
        },
      };
      res.writeHead(200, { "Content-Type": "text/event-stream" });
      res.end(`event: message\ndata: ${JSON.stringify(payload)}\n\n`);
      return;
    }
    json(res, {
      jsonrpc: "2.0",
      id: message.id ?? null,
      error: { code: -32601, message: "Unknown method" },
    }, 404);
  });
}

export function startLegacyHttp() {
  const sessions = new Set();
  return listen((req, body, res) => {
    if (req.method === "DELETE") {
      res.writeHead(405).end();
      return;
    }
    if (req.method !== "POST") {
      res.writeHead(405).end();
      return;
    }
    const message = JSON.parse(body || "{}");
    if (message.method === "server/discover") {
      res.writeHead(400, { "Content-Type": "text/plain" });
      res.end("initialize first");
      return;
    }
    if (message.method === "initialize") {
      const session = "legacy-session";
      sessions.add(session);
      res.writeHead(200, {
        "Content-Type": "application/json",
        "MCP-Session-Id": session,
      });
      res.end(
        JSON.stringify({
          jsonrpc: "2.0",
          id: message.id,
          result: {
            protocolVersion: "2025-11-25",
            capabilities: { tools: {} },
            serverInfo: { name: "legacy-http", version: "1.0.0" },
          },
        }),
      );
      return;
    }
    const session = req.headers["mcp-session-id"];
    if (!session || !sessions.has(session)) {
      res.writeHead(400).end("missing session");
      return;
    }
    if (message.method === "notifications/initialized") {
      res.writeHead(202).end();
      return;
    }
    if (message.method === "tools/list") {
      json(res, {
        jsonrpc: "2.0",
        id: message.id,
        result: { tools: [tool("http_legacy", "Legacy HTTP tool")] },
      });
      return;
    }
    json(res, {
      jsonrpc: "2.0",
      id: message.id ?? null,
      error: { code: -32601, message: "Unknown method" },
    });
  });
}

export function startUnauthorizedHttp() {
  return listen((_req, _body, res) => {
    res.writeHead(401, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "nope" }));
  });
}

function listen(handler) {
  const server = createServer((req, res) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => handler(req, Buffer.concat(chunks).toString("utf8"), res));
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      resolve({
        url: `http://127.0.0.1:${address.port}/mcp`,
        close: () =>
          new Promise((done, fail) => {
            server.close((error) => (error ? fail(error) : done()));
          }),
      });
    });
  });
}

function json(res, body, status = 200) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}
