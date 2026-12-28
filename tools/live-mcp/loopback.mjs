// Loaded only in the throwaway Flynn processes. The CLI has a fixed model
// endpoint and replaces fetch when it installs Undici. Keep routing both
// implementations, including in the child process launched by ultra.
const { TEST_MODEL_PORT, TEST_MCP_PORT, FLYNN_SUBAGENT_DEPTH } = process.env;
const chat = "/v1/chat/completions";
let transport = globalThis.fetch;

async function localFetch(input, init) {
  const url = new URL(input?.url ?? input);
  if (url.href === `http://127.0.0.1:${TEST_MCP_PORT}/mcp`) {
    return transport(input, init);
  }
  if (url.protocol !== "https:" || url.pathname !== chat) {
    throw new Error("Unexpected request in loopback test");
  }
  const request = new Request(input, init);
  return transport(`http://127.0.0.1:${TEST_MODEL_PORT}${chat}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-made-up-role": FLYNN_SUBAGENT_DEPTH === "1" ? "child" : "parent",
    },
    body: await request.text(),
    signal: request.signal,
    redirect: "error",
  });
}

Object.defineProperty(globalThis, "fetch", {
  get: () => localFetch,
  set: (next) => { if (next !== localFetch) transport = next; },
});
