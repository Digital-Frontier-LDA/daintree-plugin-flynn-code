// Adapted from daintree-plugin-pi/tools/fake-openai-server.mjs. Only
// fixed events go to the log. No prompt, tool result or header is saved.
import { createServer } from "node:http";

const lookup = 'await describeTool("mcp__daintree__echo_made_up")';
const probe = `if (!(${lookup})) return "berry absent";
return (await tools.mcp__daintree__echo_made_up({word:"plum"})).content[0].text;`;
const discover = `return (${lookup}) ? "berry listed" : "berry absent";`;

function decide(body, child, ultra, log, restart) {
  const role = child ? "child" : "parent";
  const finish = (status) => {
    log(`${role}-${status}`);
    return { content: `${role} berry ${status}` };
  };
  const ask = (id, name, args) => {
    const tool = body.tools?.find(t => (t.function ?? t.custom)?.name === name);
    if (!tool) return finish(`missing-${name}`);
    log(`${role}-ask-${name}`);
    const call = tool.type === "custom"
      ? { id, type: "custom", custom: { name, input: args.code } }
      : { id, type: "function", function: { name, arguments: JSON.stringify(args) } };
    return { tool_calls: [call] };
  };

  // A resumed request contains the old tool result too. Demand both sides
  // of the saved turn and answer only a new call made after the new input.
  const messages = body.messages;
  const user = messages.findLastIndex(message => message.role === "user");
  if (restart) {
    const has = (message, text) => JSON.stringify(message.content ?? "").includes(text);
    const first = messages.findIndex(m => m.role === "user" && has(m, "Find a moonberry."));
    const reply = messages.findIndex(m => m.role === "assistant" && has(m, "parent berry answered"));
    if (!(first >= 0 && first < reply && reply < user && has(messages[user], "Find another plum."))) {
      return finish("missing-history");
    }
    log("resumed");
  }
  const last = (restart ? messages.slice(user + 1) : messages).findLast(message => message.role === "tool");
  // Only the child is ever asked to call MCP in the ultra case. Let the
  // parent finish discovery before Flynn snapshots its tools for the child.
  if (ultra && !child) {
    if (!last) return ask("call_list", "codemode", { code: discover });
    if (last.tool_call_id === "call_list" && last.content.includes("berry listed")) {
      return ask("call_delegate", "subagent", { task: "Echo a made-up plum." });
    }
    if (last.tool_call_id === "call_delegate" && last.content.includes(": completed ---")
        && last.content.includes("child berry ")) return finish("delegated");
    return finish("failed");
  }
  const echoId = restart ? "call_again" : "call_echo";
  if (!last) return ask(echoId, "codemode", { code: probe });
  if (last.tool_call_id === echoId) {
    if (last.content.includes("Moonberry echoes plum")) return finish("answered");
    if (last.content.includes("berry absent")) return finish("absent");
  }
  return finish("failed");
}

function respond(res, message, stream) {
  const base = { id: "made-up", created: 0, model: "made-up-model" };
  const usage = { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 };
  const finish_reason = message.tool_calls ? "tool_calls" : "stop";
  if (!stream) {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({ ...base, object: "chat.completion", usage,
      choices: [{ index: 0, message: { role: "assistant", ...message }, finish_reason }] }));
  }
  res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
  const send = (delta, reason, counts) => {
    const chunk = { ...base, object: "chat.completion.chunk", usage: counts,
      choices: [{ index: 0, delta, finish_reason: reason }] };
    res.write(`data: ${JSON.stringify(chunk)}\n\n`);
  };
  if (message.tool_calls) message.tool_calls[0].index = 0;
  send({ role: "assistant", ...message }, null);
  send({}, finish_reason, usage);
  res.end("data: [DONE]\n\n");
}

export function fakeModelServer(ultra, log, restart = false) {
  const server = createServer(async (req, res) => {
    if (req.method !== "POST" || req.url !== "/v1/chat/completions") {
      return res.writeHead(404).end();
    }
    try {
      let body = "";
      for await (const chunk of req.setEncoding("utf8")) {
        body += chunk;
        if (body.length > 4 * 1024 * 1024) return res.writeHead(413).end();
      }
      const request = JSON.parse(body);
      const child = req.headers["x-made-up-role"] === "child";
      const message = decide(request, child, ultra, log, restart);
      respond(res, message, request.stream === true);
    } catch {
      log("invalid");
      res.writeHead(400).end();
    }
  });
  server.once("listening", () => log("listening"));
  return server;
}
