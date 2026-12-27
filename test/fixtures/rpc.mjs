export function readMessages(onMessage) {
  let buffer = "";
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (chunk) => {
    buffer += chunk;
    while (true) {
      const newline = buffer.indexOf("\n");
      if (newline === -1) return;
      const line = buffer.slice(0, newline).replace(/\r$/, "");
      buffer = buffer.slice(newline + 1);
      if (!line.trim()) continue;
      onMessage(JSON.parse(line));
    }
  });
}

export function send(message) {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

export function tool(name, description) {
  return {
    name,
    description,
    icons: [{ src: `https://example.test/${name}.png`, mimeType: "image/png", theme: "light" }],
    annotations: { readOnlyHint: true, destructiveHint: false },
    inputSchema: {
      type: "object",
      properties: { q: { type: "string" } },
      additionalProperties: false,
    },
  };
}
