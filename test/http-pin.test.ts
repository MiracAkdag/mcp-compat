import { createServer, type RequestListener, type Server } from "node:http";
import { createServer as createTcpServer, Socket } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const dnsLookup = vi.hoisted(() => vi.fn());

vi.mock("node:dns/promises", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:dns/promises")>();
  return { ...actual, lookup: dnsLookup };
});

import {
  assertResolvedHttpHost,
  createPinnedLookup,
  deleteSession,
  pinnedHttpPost,
  postHttp,
  resolveAndValidateHttpHost,
} from "../src/mcp/http.js";

const loopback = { address: "127.0.0.1", family: 4 as const };
const request = { jsonrpc: "2.0" as const, id: 1, method: "ping" };
const reply = JSON.stringify({ jsonrpc: "2.0", id: 1, result: {} });

const servers: Server[] = [];

async function startServer(handler: RequestListener): Promise<{ port: number; connections: () => number }> {
  const server = createServer(handler);
  let connections = 0;
  server.on("connection", () => {
    connections += 1;
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("expected a TCP address");
  return { port: address.port, connections: () => connections };
}

function jsonServer(seen: Array<{ host: string | undefined; path: string | undefined; body: string }>): RequestListener {
  return (req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => {
      seen.push({ host: req.headers.host, path: req.url, body: Buffer.concat(chunks).toString("utf8") });
      res.writeHead(200, { "Content-Type": "application/json", "MCP-Session-Id": "pinned-session" });
      res.end(reply);
    });
  };
}

beforeEach(() => {
  dnsLookup.mockReset();
  dnsLookup.mockRejectedValue(new Error("unexpected DNS lookup"));
});

afterEach(async () => {
  vi.restoreAllMocks();
  while (servers.length > 0) {
    const server = servers.pop();
    if (!server) continue;
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

describe("createPinnedLookup", () => {
  it("answers both the all and single-address lookup signatures", () => {
    const lookup = createPinnedLookup(loopback);
    const all = vi.fn();
    lookup("mcp.example", { all: true }, all);
    expect(all).toHaveBeenCalledWith(null, [{ address: "127.0.0.1", family: 4 }]);

    const single = vi.fn();
    lookup("mcp.example", {}, single);
    expect(single).toHaveBeenCalledWith(null, "127.0.0.1", 4);

    const ipv6 = createPinnedLookup({ address: "::1", family: 6 });
    const single6 = vi.fn();
    ipv6("mcp.example", { all: false }, single6);
    expect(single6).toHaveBeenCalledWith(null, "::1", 6);
    expect(dnsLookup).not.toHaveBeenCalled();
  });
});

describe("resolveAndValidateHttpHost", () => {
  it("returns IP literals and localhost without DNS", async () => {
    await expect(resolveAndValidateHttpHost(new URL("http://127.0.0.1/mcp"))).resolves.toEqual(loopback);
    await expect(resolveAndValidateHttpHost(new URL("http://[::1]/mcp"))).resolves.toEqual({
      address: "::1",
      family: 6,
    });
    await expect(resolveAndValidateHttpHost(new URL("http://localhost/mcp"))).resolves.toEqual(loopback);
    await expect(resolveAndValidateHttpHost(new URL("http://localhost./mcp"))).resolves.toEqual(loopback);
    expect(dnsLookup).not.toHaveBeenCalled();
  });

  it("returns the first safe address after checking every answer", async () => {
    dnsLookup.mockResolvedValue([
      { address: "2001:db8::1", family: 6 },
      { address: "192.0.2.10", family: 4 },
    ]);
    await expect(resolveAndValidateHttpHost(new URL("https://mcp.example/mcp"))).resolves.toEqual({
      address: "2001:db8::1",
      family: 6,
    });
    expect(dnsLookup).toHaveBeenCalledWith("mcp.example", { all: true });
    await expect(assertResolvedHttpHost(new URL("https://mcp.example/mcp"))).resolves.toBeUndefined();
  });

  it("fails closed when the resolver returns no addresses", async () => {
    dnsLookup.mockResolvedValue([]);
    await expect(postHttp({ url: "http://mcp.example/mcp" }, request, {}, 1000)).rejects.toThrow(/no addresses/);
  });
});

describe("DNS rebinding protection", () => {
  it.each([
    "169.254.169.254",
    "::ffff:169.254.169.254",
    "[64:ff9b::169.254.169.254]",
    "::ffff:0:169.254.169.254",
    "fe80::1",
  ])("refuses %s before opening a TCP connection", async (blocked) => {
    const server = await startServer((_req, res) => res.end(reply));
    const connect = vi.spyOn(Socket.prototype, "connect");
    dnsLookup.mockResolvedValue([
      { address: "127.0.0.1", family: 4 },
      { address: blocked, family: blocked.includes(":") ? 6 : 4 },
    ]);

    await expect(postHttp({ url: `http://rebind.example:${server.port}/mcp` }, request, {}, 1000)).rejects.toThrow(
      /Refusing to contact/,
    );
    await deleteSession({ url: `http://rebind.example:${server.port}/mcp` }, "s", "2025-11-25", 1000);
    expect(connect).not.toHaveBeenCalled();
    expect(server.connections()).toBe(0);
  });

  it("connects to the validated address even if DNS would answer differently later", async () => {
    const seen: Array<{ host: string | undefined; path: string | undefined; body: string }> = [];
    const server = await startServer(jsonServer(seen));
    dnsLookup
      .mockResolvedValueOnce([{ address: "127.0.0.1", family: 4 }])
      .mockResolvedValue([{ address: "169.254.169.254", family: 4 }]);

    const exchange = await postHttp({ url: `http://rebind.example:${server.port}/mcp` }, request, {}, 1000);
    expect(exchange.status).toBe(200);
    expect(dnsLookup).toHaveBeenCalledTimes(1);
    expect(seen[0]?.host).toBe(`rebind.example:${server.port}`);
  });
});

describe("pinnedHttpPost", () => {
  it("posts to the pinned address and keeps the original Host header", async () => {
    const seen: Array<{ host: string | undefined; path: string | undefined; body: string }> = [];
    const server = await startServer(jsonServer(seen));
    const url = new URL(`http://pinned.invalid:${server.port}/mcp?x=1`);

    const exchange = await pinnedHttpPost({
      url,
      pinned: loopback,
      body: request,
      headers: { host: "evil.example", "Content-Type": "application/json" },
      timeoutMs: 1000,
    });

    expect(exchange).toEqual({
      status: 200,
      message: { jsonrpc: "2.0", id: 1, result: {} },
      sessionId: "pinned-session",
      bodyText: reply,
    });
    expect(seen).toEqual([{ host: url.host, path: "/mcp?x=1", body: JSON.stringify(request) }]);
    expect(dnsLookup).not.toHaveBeenCalled();
  });

  it("sends the original hostname as TLS SNI over the pinned connection", async () => {
    let hello: Buffer | undefined;
    const server = createTcpServer((socket) => {
      socket.once("data", (chunk: Buffer) => {
        hello = chunk;
        socket.destroy();
      });
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("expected a TCP address");
    try {
      await expect(
        pinnedHttpPost({
          url: new URL(`https://pinned.invalid:${address.port}/mcp`),
          pinned: loopback,
          body: request,
          timeoutMs: 1000,
        }),
      ).rejects.toThrow(/Cannot reach/);
      expect(hello?.includes(Buffer.from("pinned.invalid"))).toBe(true);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it("parses SSE responses", async () => {
    const server = await startServer((_req, res) => {
      res.writeHead(200, { "Content-Type": "text/event-stream" });
      res.end(`event: message\ndata: ${reply}\n\n`);
    });
    const exchange = await pinnedHttpPost({
      url: new URL(`http://pinned.invalid:${server.port}/mcp`),
      pinned: loopback,
      body: request,
      timeoutMs: 1000,
    });
    expect(exchange.message).toEqual({ jsonrpc: "2.0", id: 1, result: {} });
  });

  it("refuses a 302 redirect without following it", async () => {
    const next = await startServer((_req, res) => res.end(reply));
    const server = await startServer((_req, res) => {
      res.writeHead(302, { Location: `http://127.0.0.1:${next.port}/next` });
      res.end();
    });
    await expect(
      pinnedHttpPost({
        url: new URL(`http://pinned.invalid:${server.port}/mcp`),
        pinned: loopback,
        body: request,
        timeoutMs: 1000,
      }),
    ).rejects.toThrow(/redirect .* is not followed/);
    expect(next.connections()).toBe(0);
  });

  it("enforces the body cap on declared and streamed responses", async () => {
    const declared = await startServer((_req, res) => {
      res.writeHead(200, { "Content-Length": "65" });
      res.end("x".repeat(65));
    });
    await expect(
      pinnedHttpPost({
        url: new URL(`http://pinned.invalid:${declared.port}/mcp`),
        pinned: loopback,
        body: request,
        timeoutMs: 1000,
        maxBytes: 64,
      }),
    ).rejects.toThrow(/exceeded the 64-byte limit/);

    let closed: Promise<void> = Promise.resolve();
    const streamed = await startServer((req, res) => {
      closed = new Promise((resolve) => req.socket.once("close", () => resolve()));
      res.writeHead(200, { "Content-Type": "application/json" });
      res.write("x".repeat(40));
      res.write("x".repeat(40));
    });
    await expect(
      pinnedHttpPost({
        url: new URL(`http://pinned.invalid:${streamed.port}/mcp`),
        pinned: loopback,
        body: request,
        timeoutMs: 2000,
        maxBytes: 64,
      }),
    ).rejects.toThrow(/exceeded the 64-byte limit/);
    await closed;
  });

  it("accepts a body exactly at the cap", async () => {
    const server = await startServer((_req, res) => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(reply);
    });
    const exchange = await pinnedHttpPost({
      url: new URL(`http://pinned.invalid:${server.port}/mcp`),
      pinned: loopback,
      body: request,
      timeoutMs: 1000,
      maxBytes: Buffer.byteLength(reply),
    });
    expect(exchange.status).toBe(200);
  });

  it("times out a silent server and a stalled body", async () => {
    const silent = await startServer(() => {});
    await expect(
      pinnedHttpPost({
        url: new URL(`http://pinned.invalid:${silent.port}/mcp`),
        pinned: loopback,
        body: request,
        timeoutMs: 100,
      }),
    ).rejects.toThrow(/Timed out contacting/);

    const stalled = await startServer((_req, res) => {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.write("{");
    });
    await expect(
      postHttp({ url: `http://localhost:${stalled.port}/mcp` }, request, {}, 100),
    ).rejects.toThrow(/Timed out contacting/);
  });
});
