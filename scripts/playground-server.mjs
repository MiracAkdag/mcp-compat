#!/usr/bin/env node
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const distEntry = join(root, "dist", "index.js");
const host = "127.0.0.1";
const port = Number(process.env.PLAYGROUND_PORT || 4173);
const maxBodyBytes = 2 * 1024 * 1024;

if (!existsSync(distEntry)) {
  process.stderr.write("Missing dist/index.js. Run npm run build first.\n");
  process.exit(1);
}

if (!Number.isInteger(port) || port <= 0 || port > 65535) {
  process.stderr.write(`Invalid PLAYGROUND_PORT: ${process.env.PLAYGROUND_PORT}\n`);
  process.exit(1);
}

const { compareTools, loadToolsFromUnknown, worstSeverity } = await import(
  pathToFileURL(distEntry).href
);

const staticFiles = new Map([
  ["/", { path: join(root, "playground", "index.html"), type: "text/html; charset=utf-8" }],
  ["/index.html", { path: join(root, "playground", "index.html"), type: "text/html; charset=utf-8" }],
  ["/playground.js", { path: join(root, "playground", "playground.js"), type: "text/javascript; charset=utf-8" }],
  ["/examples/baseline.json", { path: join(root, "examples", "baseline.json"), type: "application/json; charset=utf-8" }],
  ["/examples/breaking.json", { path: join(root, "examples", "breaking.json"), type: "application/json; charset=utf-8" }],
  ["/examples/compatible.json", { path: join(root, "examples", "compatible.json"), type: "application/json; charset=utf-8" }],
]);

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? "/", `http://${host}`);
    if (req.method === "GET") {
      await serveStatic(res, url.pathname);
      return;
    }
    if (req.method === "POST" && url.pathname === "/compare") {
      await handleCompare(req, res);
      return;
    }
    sendJson(res, 405, { error: "Method not allowed." });
  } catch (error) {
    const status = typeof error?.status === "number" ? error.status : 500;
    const message = status === 500 ? "Playground server error." : error.message;
    if (!res.headersSent) sendJson(res, status, { error: message });
  }
});

server.listen(port, host, () => {
  process.stdout.write(`mcp-compat playground: http://${host}:${port}\n`);
});

async function serveStatic(res, pathname) {
  const file = staticFiles.get(pathname);
  if (!file) {
    sendJson(res, 404, { error: "Not found." });
    return;
  }
  const body = await readFile(file.path);
  res.writeHead(200, {
    "Content-Type": file.type,
    "Cache-Control": "no-store",
  });
  res.end(body);
}

async function handleCompare(req, res) {
  const contentType = req.headers["content-type"] ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    sendJson(res, 415, { error: "POST /compare expects application/json." });
    return;
  }

  let payload;
  try {
    payload = JSON.parse(await readBody(req));
  } catch (error) {
    if (error?.status === 413) {
      sendJson(res, 413, { error: error.message });
      return;
    }
    sendJson(res, 400, { error: "Request body is not valid JSON." });
    return;
  }

  try {
    const baseline = parseCatalog(payload?.baseline, "baseline");
    const candidate = parseCatalog(payload?.candidate, "candidate");
    const result = compareTools(baseline, candidate);
    sendJson(res, 200, {
      result,
      worst: worstSeverity(result.findings),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    sendJson(res, 400, { error: message });
  }
}

function parseCatalog(value, source) {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.length === 0) {
      throw Object.assign(new Error(`${source}: paste a catalog JSON document.`), { status: 400 });
    }
    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw Object.assign(new Error(`${source}: catalog is not valid JSON.`), { status: 400 });
    }
    return loadToolsFromUnknown(parsed, source);
  }
  if (value && typeof value === "object") {
    return loadToolsFromUnknown(value, source);
  }
  throw Object.assign(new Error(`${source}: expected catalog JSON.`), { status: 400 });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBodyBytes) {
        const error = Object.assign(new Error("Request body too large."), { status: 413 });
        reject(error);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function sendJson(res, status, body) {
  const text = `${JSON.stringify(body)}\n`;
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(text);
}
