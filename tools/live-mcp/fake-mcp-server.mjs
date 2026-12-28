import { createServer } from "node:http";

const tools = [
  {
    name: "echo_made_up",
    description: "Echo a made-up word.",
    inputSchema: {
      type: "object", properties: { word: { type: "string" } }, required: ["word"],
    },
  },
  {
    name: "add_numbers",
    description: "Add two numbers.",
    inputSchema: {
      type: "object", properties: { a: { type: "number" }, b: { type: "number" } }, required: ["a", "b"],
    },
  },
];

// Streamable HTTP with JSON responses and no session ID or server event stream.
export function fakeMcpServer(bearer, log) {
  if (!bearer) throw new Error("Missing test bearer");
  const stats = { connections: 0 };
  const server = createServer(async (req, res) => {
    if (req.headers.authorization !== `Bearer ${bearer}`) {
      log("unauthorized");
      return res.writeHead(401).end();
    }
    if (req.url !== "/mcp") return res.writeHead(404).end();
    if (req.method !== "POST") return res.writeHead(405, { Allow: "POST" }).end();

    let message;
    try {
      let body = "";
      for await (const chunk of req.setEncoding("utf8")) {
        body += chunk;
        if (body.length > 1024 * 1024) return res.writeHead(413).end();
      }
      message = JSON.parse(body);
    } catch {
      return res.writeHead(400).end();
    }
    if (message?.jsonrpc !== "2.0") return res.writeHead(400).end();
    const { id, method, params } = message;
    if (id === undefined) return res.writeHead(202).end();
    const reply = (payload) => {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ jsonrpc: "2.0", id, ...payload }));
    };
    switch (method) {
      case "initialize":
        return reply({ result: {
          protocolVersion: "2025-11-25",
          capabilities: { tools: {} },
          serverInfo: { name: "made-up", version: "1.0.0" },
        } });
      case "ping":
        return reply({ result: {} });
      case "tools/list":
        log("list");
        return reply({ result: { tools } });
      case "tools/call": {
        const { name, arguments: args } = params ?? {};
        let text;
        if (name === "echo_made_up" && typeof args?.word === "string") {
          text = "Moonberry echoes " + args.word;
        } else if (name === "add_numbers" && Number.isFinite(args?.a) && Number.isFinite(args.b)) {
          text = String(args.a + args.b);
        } else {
          return reply({ error: { code: -32602, message: "Invalid tool or arguments" } });
        }
        log("call");
        return reply({ result: { content: [{ type: "text", text }] } });
      }
      default:
        return reply({ error: { code: -32601, message: "Method not found" } });
    }
  });
  // Count even a bare TCP connection, an invalid request or an initialize-only client.
  server.on("connection", () => { stats.connections++; });
  server.once("listening", () => log("listening"));
  return { server, stats };
}
