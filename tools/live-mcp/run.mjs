import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import {
  appendFileSync, closeSync, copyFileSync, mkdirSync, openSync, readFileSync,
  readdirSync, readlinkSync, unlinkSync, writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { stripVTControlCharacters } from "node:util";
import { fakeMcpServer } from "./fake-mcp-server.mjs";
import { fakeModelServer } from "./fake-openai-server.mjs";
import { writeExtension } from "./render-extension.mjs";

const root = process.argv[2];
const scratch = join(root, "scratch");
const summary = join(root, "summary.txt");
const bearer = "made-up-mcp-" + randomBytes(24).toString("hex");
const apiKey = "made-up-model-" + randomBytes(24).toString("hex");
const containsKey = value => value.includes(bearer) || value.includes(apiKey);
const evidence = [];
let argvClean = true;
let samples = 0;

function report(ok, description) {
  const line = `${ok ? "PASS" : "FAIL"} ${description}`;
  if (!ok) process.exitCode = 1;
  appendFileSync(summary, line + "\n");
  console.log(line);
}

// Never persist ps output or pass a search pattern to another process. A
// missing or truncated sample must not count as evidence of a clean run.
function sample() {
  const ps = spawnSync("ps", ["-ww", "-e", "-o", "pid=,args="], {
    timeout: 3000, maxBuffer: 32 * 1024 * 1024,
  });
  if (ps.error || ps.status !== 0 || !ps.stdout?.length || containsKey(ps.stdout)) {
    argvClean = false;
  } else {
    samples++;
  }
}

// Include hidden files, binary caches, recordings, logs, names and symlink
// targets. Never follow a link out to a real home. Read errors fail closed.
function scan(directory, hits = []) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (containsKey(entry.name)) hits.push(path);
    if (entry.isDirectory()) scan(path, hits);
    if (entry.isFile() && containsKey(readFileSync(path))) hits.push(path);
    if (entry.isSymbolicLink() && containsKey(readlinkSync(path))) hits.push(path);
  }
  return hits;
}

function checkLeaks() {
  try {
    const hits = scan(root);
    return { ok: argvClean && samples > 0 && hits.length === 0, hits };
  } catch {
    return { ok: false, hits: null };
  }
}

async function listen(server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return server.address().port;
}

async function record(dir, project, env, flags) {
  // All flags are fixed strings or paths under mktemp. The binary path is
  // expanded as one quoted argument by script's shell, even with spaces.
  const command = 'exec "$FLYNN_BIN" ' + flags.join(" ") + ' --print "Find a moonberry."';
  const diagnostics = openSync(join(dir, "script.log"), "wx");
  const before = samples;
  const timer = setInterval(sample, 75);
  try {
    const child = spawn("timeout", [
      "--kill-after=5s", "60s", "script", "-q", "-e", "-c", command, join(dir, "terminal.raw"),
    ], { cwd: project, env, stdio: ["ignore", "ignore", diagnostics] });
    const [code] = await once(child, "close");
    return code;
  } finally {
    clearInterval(timer);
    closeSync(diagnostics);
    if (samples === before) argvClean = false;
  }
}

async function runCase(name) {
  const dir = join(scratch, name);
  const home = join(dir, "home");
  const refusal = name === "refusal";
  const neverTrusted = name === "never-trusted";
  const untrusted = refusal || neverTrusted;
  const project = untrusted ? join(scratch, "untrusted-project") : join(dir, "project");
  const tmp = join(dir, "tmp");
  const agent = join(home, ".flynn", "agent");
  for (const path of [agent, project, tmp]) mkdirSync(path, { recursive: true });
  const ultra = name === "ultra";
  const disabled = name === "disabled";
  const mcpLog = join(dir, "mcp.log");
  if (untrusted) {
    // An empty directory can be implicitly trusted. If this local entry
    // loads, it wins over the extension and the echo cannot succeed.
    mkdirSync(join(project, ".flynn"), { recursive: true });
    writeFileSync(join(project, ".flynn", "mcp.json"), JSON.stringify({
      mcpServers: { daintree: { type: "http", url: "http://127.0.0.1:1/mcp", enabled: false } },
    }));
    // Observe the resolved state from the disposable home. Leave the launch
    // extension unchanged and never answer the project trust question.
    mkdirSync(join(agent, "extensions"));
    writeFileSync(join(agent, "extensions", "observe-trust.js"), `
      import { appendFileSync } from "node:fs";
      export default function observeTrust(pi) {
        pi.on("session_start", (_event, ctx) => {
          const state = ctx.isProjectTrusted() === false ? "untrusted" : "unexpected-trust";
          appendFileSync(${JSON.stringify(mcpLog)}, state + "\\n");
        });
      }
    `);
  }
  const modelLog = join(dir, "model.log");
  const { server, stats } = fakeMcpServer(bearer, label => appendFileSync(mcpLog, label + "\n"));
  if (untrusted) server.on("connection", () => appendFileSync(mcpLog, "connection\n"));
  const model = fakeModelServer(ultra, label => {
    // Also sample while Flynn is waiting for each model response.
    if (label !== "listening") sample();
    appendFileSync(modelLog, label + "\n");
  });

  let code;
  try {
    const port = await listen(server);
    const modelPort = await listen(model);
    const extension = writeExtension(join(dir, "launch.mjs"), port, bearer);
    const env = {
      PATH: process.env.PATH, FLYNN_BIN: process.env.FLYNN_BIN,
      SHELL: "/bin/sh", TERM: "xterm", LANG: "C.UTF-8",
      ...extension.env, HOME: home, TMPDIR: tmp, TMP: tmp, TEMP: tmp,
      FLYNN_CODING_AGENT_DIR: agent, FLYNN_MODE: ultra ? "ultra" : "lite",
      FLYNN_API_KEY: apiKey, PI_OFFLINE: "1",
      NODE_OPTIONS: `--import=${new URL("./loopback.mjs", import.meta.url).href}`,
      TEST_MODEL_PORT: String(modelPort), TEST_MCP_PORT: String(port),
    };
    const flags = [
      "--tui-mode", "regular", "--offline", "--model", "flynn/qwen3.8-27b-instruct",
      "--tools", ultra ? "codemode,subagent" : "codemode",
      ...(neverTrusted ? [] : [refusal ? "--no-approve" : "--approve"]),
      ...extension.args,
    ];
    if (disabled) flags.push("--no-mcp");
    code = await record(dir, project, env, flags);
  } finally {
    for (const listener of [server, model]) {
      listener.close();
      listener.closeAllConnections();
    }
  }

  const mcp = readFileSync(mcpLog, "utf8").trim().split("\n");
  const events = readFileSync(modelLog, "utf8").trim().split("\n");
  const terminal = readFileSync(join(dir, "terminal.raw"), "utf8");
  const calls = mcp.filter(label => label === "call").length;
  const listed = mcp.includes("list");
  const healthy = code === 0 && mcp[0] === "listening" && !mcp.includes("unauthorized")
    && !events.includes("invalid");
  const finished = status => events.includes("parent-" + status) && terminal.includes("parent berry " + status);
  const answered = listed && calls === 1 && mcp.indexOf("list") < mcp.indexOf("call");
  let ok;
  let detail = `exit=${code} listed=${listed} calls=${calls}`;
  if (disabled) {
    ok = healthy && stats.connections === 0 && finished("absent");
    detail += ` connections=${stats.connections}`;
  } else if (untrusted) {
    const prompt = stripVTControlCharacters(terminal).includes("Trust project folder?");
    const observed = mcp.indexOf("untrusted");
    const beforeContact = observed !== -1 && observed < mcp.indexOf("connection");
    ok = healthy && !mcp.includes("unexpected-trust") && (prompt
      ? neverTrusted && stats.connections === 0 && events.length === 1 && events[0] === "listening"
      : beforeContact && answered && finished("answered"));
    detail += ` trustPrompt=${prompt} untrustedBeforeContact=${beforeContact} connections=${stats.connections}`;
  } else if (ultra) {
    const called = answered && events.includes("child-answered");
    const unavailable = events.includes("child-absent") || events.includes("child-missing-codemode");
    ok = healthy && called && finished("delegated");
    detail += called ? " child answered" : unavailable ? " child tool unavailable" : " child inconclusive";
  } else {
    ok = healthy && answered && finished("answered");
  }
  evidence.push(name);
  return { ok, detail, home };
}

async function attempt(name) {
  try {
    return await runCase(name);
  } catch {
    argvClean = false;
    return { ok: false, detail: "recording error" };
  }
}

async function main() {
  for (const [name, label] of [
    ["trusted", "(a) listed and answered"],
    ["refusal", "(b) explicit refusal (--no-approve)"],
    ["never-trusted", "(b) never trusted (no override)"],
    ["ultra", "(c) ultra subagent"], ["disabled", "(d) --no-mcp"],
  ]) {
    const result = await attempt(name);
    report(result.ok, label + " " + result.detail);
  }
  const clean = checkLeaks();
  report(clean.ok, `(e) argv and files samples=${samples} argvClean=${argvClean} hits=${clean.hits?.length ?? "unreadable"}`);

  // A separate real recording, then the very same check with one known hit.
  // A failed launch, an unrelated leak or a broken scanner cannot pass (f).
  const repeat = await attempt("planted");
  let caught = false;
  if (repeat.ok && checkLeaks().ok) {
    const path = join(repeat.home, ".made-up-leak");
    writeFileSync(path, bearer, { flag: "wx" });
    try {
      const result = checkLeaks();
      caught = !result.ok && result.hits?.length === 1 && result.hits[0] === path;
    } finally {
      unlinkSync(path);
    }
  }
  const final = checkLeaks();
  report(caught && final.ok, `(f) planted leak ${caught ? "detected by (e)" : "control failed"} ${repeat.detail}`);

  // Keep only clean recordings locally. The shell removes all scratch
  // trees (including the deliberately contaminated HOME) even on failure.
  if (!final.ok) return;
  for (const name of evidence) {
    const out = join(root, name);
    mkdirSync(out);
    for (const file of ["terminal.raw", "script.log", "mcp.log", "model.log", "launch.mjs"]) {
      copyFileSync(join(scratch, name, file), join(out, file));
    }
  }
}

main().catch(() => report(false, "harness or file inspection error"));
