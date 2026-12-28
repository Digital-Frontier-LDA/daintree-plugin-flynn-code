import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import {
  appendFileSync, closeSync, copyFileSync, mkdirSync, openSync, readFileSync,
  readdirSync, readlinkSync, realpathSync, unlinkSync, writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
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
  if (containsKey(description) || /[\r\n]/.test(description)) {
    ok = false;
    description = "unsafe result suppressed";
  }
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

async function record(dir, project, env, command, interact) {
  if (containsKey(command)) throw new Error("Key in command");
  const diagnostics = openSync(join(dir, "script.log"), "wx");
  const before = samples;
  const timer = setInterval(sample, 75);
  try {
    const child = spawn("timeout", [
      "--kill-after=5s", "60s", "script", "-q", "-e", "-c", command, join(dir, "terminal.raw"),
    ], { cwd: project, env, stdio: interact ? ["pipe", "pipe", diagnostics] : ["ignore", "ignore", diagnostics] });
    const closed = once(child, "close");
    if (interact) {
      try {
        await interact(child);
      } catch (error) {
        child.kill("SIGTERM");
        await closed;
        throw error;
      }
    }
    const [code] = await closed;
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
    const command = 'exec "$FLYNN_BIN" ' + flags.join(" ") + ' --print "Find a moonberry."';
    code = await record(dir, project, env, command);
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

const cases = ["launch", "off", "restart", "trust-yes", "trust-no"];

class UnsafeHome extends Error {}

function isTemporaryTree() {
  return /^\/tmp\/live-mcp\.[A-Za-z0-9]{8}$/.test(root)
    && process.env.HOME === scratch && realpathSync(scratch) === scratch;
}

function guardHome(dir, env, project) {
  const home = join(dir, "home");
  const agent = join(home, ".flynn", "agent");
  try {
    if (isTemporaryTree() && dir.startsWith(scratch + "/") && env.HOME === home
        && env.FLYNN_CODING_AGENT_DIR === agent && project === join(dir, "project")
        && [home, agent, project].every(path => realpathSync(path) === path)) return;
  } catch {
    // Missing or unreadable directories must also stop the run.
  }
  throw new UnsafeHome();
}

function prepareCase(name) {
  const dir = join(scratch, name);
  mkdirSync(dir);
  const base = name === "restart" ? join(scratch, "launch") : dir;
  const home = join(base, "home");
  const agent = join(home, ".flynn", "agent");
  const project = join(base, "project");
  const tmp = join(dir, "tmp");
  mkdirSync(tmp);
  if (name !== "restart") {
    mkdirSync(home);
    mkdirSync(project);
    mkdirSync(join(agent, "extensions"), { recursive: true });
    // Observe the actual answer, including a refusal. This home extension
    // neither registers tools nor answers prompts.
    writeFileSync(join(agent, "extensions", "observe.js"), `
      import { appendFileSync } from "node:fs";
      export default function observe(pi) {
        pi.on("session_start", (_event, ctx) => {
          const state = ctx.isProjectTrusted();
          appendFileSync(process.env.TEST_SESSION_LOG,
            (state === true ? "trusted" : state === false ? "untrusted" : "unknown") + "\\n");
        });
      }
    `);
  }
  const answer = name.startsWith("trust-") ? name.slice(6) : null;
  if (answer) {
    // Make the folder nonempty and give Flynn local configuration to
    // consider, without shadowing the launch server if trust is granted.
    mkdirSync(join(project, ".flynn"));
    writeFileSync(join(project, ".flynn", "mcp.json"), JSON.stringify({
      mcpServers: { orchard: { type: "http", url: "http://127.0.0.1:1/mcp", enabled: false } },
    }));
    writeFileSync(join(project, "AGENTS.md"), "Made-up note for a test.\n");
  }
  const events = [];
  const log = label => {
    events.push(label);
    appendFileSync(join(dir, "events.log"), label + "\n");
  };
  const { server, stats } = fakeMcpServer(bearer, log);
  const model = fakeModelServer(false, label => {
    if (label !== "listening") sample();
    log(label);
  }, name === "restart");
  const env = {
    PATH: process.env.PATH, SHELL: "/bin/sh", TERM: "xterm", LANG: "C.UTF-8",
    HOME: home, TMPDIR: tmp, TMP: tmp, TEMP: tmp, FLYNN_CODING_AGENT_DIR: agent,
    TEST_SESSION_LOG: join(dir, "session.log"), FLYNN_MODE: "lite",
    FLYNN_API_KEY: apiKey, PI_OFFLINE: "1",
    NODE_OPTIONS: `--import=${new URL("./loopback.mjs", import.meta.url).href}`,
  };
  writeFileSync(env.TEST_SESSION_LOG, "");
  return { name, dir, base, env, project, answer, events, log, server, stats, model };
}

function snapshot(terminal) {
  const buffer = terminal.buffer.active;
  return Array.from({ length: terminal.rows }, (_, i) =>
    buffer.getLine(buffer.viewportY + i)?.translateToString(true) ?? "").join("\n");
}

const trustLabels = [
  "Trust", "Trust parent folder", "Trust (this session only)",
  "Do not trust", "Do not trust (this session only)",
];

function trustOptions(screen) {
  const options = [];
  for (const line of screen.split("\n")) {
    const [, cursor, text] = line.trim().match(/^([>❯›▶●→])?\s*(.*)$/);
    const label = /^Trust parent folder \(.+\)$/.test(text) ? "Trust parent folder" : text;
    if (trustLabels.includes(label)) options.push({ label, selected: Boolean(cursor) });
  }
  return options;
}

// Move one row at a time, using the visible cursor on each redraw.
function trustKeys(screen, answer) {
  const options = trustOptions(screen);
  if (!screen.includes("Trust project folder?") || options.length !== trustLabels.length
      || options.some(({ label }, i) => label !== trustLabels[i])
      || options.filter(option => option.selected).length !== 1) {
    throw new Error("Unexpected project trust menu");
  }
  const current = options.findIndex(option => option.selected);
  const target = trustLabels.indexOf(answer === "yes" ? "Trust" : "Do not trust");
  if (current === target) return "\r";
  return target > current ? "\x1b[B" : "\x1b[A";
}

// Keep the full frame in scratch. Publish only the question, visible
// choices and tool indicators, with no terminal output or paths copied.
function describePrompt(screen, events, stats) {
  const choices = trustOptions(screen).map(option => option.label);
  return [
    'screen="Trust project folder?"', "choices=" + (choices.join(",") || "unknown"),
    "toolOnScreen=" + screen.includes("echo_made_up"),
    "listed=" + events.includes("list"), "calls=" + events.filter(e => e === "call").length,
    "connections=" + stats.connections,
  ].join(" ");
}

function normalizeNotice(text) {
  return stripVTControlCharacters(text).replace(/\s+/g, " ").trim();
}

async function interactive(test, Terminal) {
  const { name, dir, base, project, env, answer, events, log, stats } = test;
  guardHome(base, env, project);
  const command = readFileSync(join(dir, "command"), "utf8");
  const extension = command.includes("--extension");
  if (extension !== (name !== "off")) throw new Error("Unexpected extension");
  if (extension) {
    env.DAINTREE_MCP_TOKEN = bearer;
    env.DAINTREE_MCP_URL = `http://127.0.0.1:${env.TEST_MCP_PORT}/mcp`;
  }

  const afterAnswer = [];
  let before;
  let sent = false;
  let quit = false;
  let screen = "";
  const session = () => readFileSync(env.TEST_SESSION_LOG, "utf8").trim();
  const code = await record(dir, project, env, command, async child => {
    const terminal = new Terminal({ cols: 80, rows: 24, allowProposedApi: true });
    child.stdout.on("data", chunk => terminal.write(chunk));
    child.stdin.on("error", () => {}); // A process can exit between polling and writing.
    try {
      while (child.exitCode === null && child.signalCode === null) {
        await delay(100);
        screen = snapshot(terminal);
        if (answer && !sent) {
          if (!screen.includes("Trust project folder?")) continue;
          await delay(700);
          screen = snapshot(terminal);
          if (!screen.includes("Trust project folder?")) continue;
          guardHome(base, env, project);
          writeFileSync(join(dir, "before.txt"), screen, { flag: "wx" });
          let key = trustKeys(screen, answer);
          for (let moves = 0; key !== "\r" && moves < trustLabels.length - 1; moves++) {
            child.stdin.write(key);
            await delay(300);
            screen = snapshot(terminal);
            guardHome(base, env, project);
            key = trustKeys(screen, answer);
          }
          await delay(100);
          const menu = snapshot(terminal);
          guardHome(base, env, project);
          if (trustKeys(menu, answer) !== "\r") {
            throw new Error("Cannot confirm selected answer");
          }
          before = describePrompt(menu, events, stats);
          log("answer");
          child.stdin.write("\r");
          sent = true;
          // Keep all subsequent PTY output, even if a redraw erases the notice.
          child.stdout.on("data", chunk => afterAnswer.push(chunk));
        }
        if (name === "restart" && !sent && session()) {
          await delay(800);
          child.stdin.write("Find another plum.");
          await delay(200);
          child.stdin.write("\r");
          sent = true;
        }
        if (!quit && events.some(e => e.startsWith("parent-") && !e.startsWith("parent-ask-"))) {
          await delay(800);
          screen = snapshot(terminal);
          child.stdin.write("\x04");
          quit = true;
        }
      }
    } finally {
      terminal.dispose();
    }
  });
  const observed = session();
  const state = ["trusted", "untrusted"].includes(observed) ? observed : "unknown";
  const split = events.indexOf("answer");
  const after = events.slice(split + 1);
  const calls = after.filter(e => e === "call").length;
  const listed = events.includes("list");
  const resumed = after.includes("resumed");
  const terminal = stripVTControlCharacters(readFileSync(join(dir, "terminal.raw"), "utf8"));
  const finished = status => after.includes("parent-" + status)
    && (screen.includes("parent berry " + status) || terminal.includes("parent berry " + status));
  const answered = listed && calls === 1 && events.indexOf("list") < events.indexOf("call") && finished("answered");
  const absent = calls === 0 && finished("absent");
  let notice = "none";
  let ok = code === 0 && quit && !events.includes("unauthorized") && !events.includes("invalid");
  if (answer) {
    const output = normalizeNotice(Buffer.concat(afterAnswer).toString("utf8"));
    const contains = text => output.includes(normalizeNotice(text));
    if (contains("Not used, because you chose not to trust this folder: AGENTS.md")) notice = "chose-not";
    else if (contains("Not used, because nobody trusted this folder yet: AGENTS.md")) notice = "nobody-yet";
    ok &&= sent && split >= 0 && state === (answer === "yes" ? "trusted" : "untrusted")
      && (answer === "no" ? notice === "chose-not" : !contains("Not used, because"))
      && (answered || (answer === "no" && absent));
  } else if (name === "off") {
    ok &&= !extension && absent && stats.connections === 0 && !listed;
  } else {
    ok &&= answered && (name !== "restart" || (sent && resumed));
  }
  const detail = [
    name, `exit=${code}`, `extension=${extension}`,
    ...(answer ? [`before ${before ?? "prompt-not-observed"}`, `after state=${state}`,
      `notice=${notice}`] : []),
    ...(name === "restart" ? [`resumed=${resumed}`] : []),
    `listed=${after.includes("list")}`, `calls=${calls}`, `connections=${stats.connections}`,
    `tool=${answered ? "answered" : absent ? "absent" : "unknown"}`,
  ].join(" ");
  report(ok, detail);
}

async function daintree() {
  const cwd = process.env.DAINTREE_DIR;
  const tests = cases.map(prepareCase);
  let ready = false;
  try {
    const ports = {};
    for (const test of tests) {
      ports[test.name] = await listen(test.server);
      test.env.TEST_MCP_PORT = String(ports[test.name]);
      test.env.TEST_MODEL_PORT = String(await listen(test.model));
    }
    const driver = "electron/services/__tests__/daintree-steps.test.ts";
    const diagnostics = openSync(join(scratch, "vitest.log"), "wx");
    try {
      const result = spawnSync("./node_modules/.bin/vitest", ["run", driver], {
        cwd, timeout: 180_000, stdio: ["ignore", diagnostics, diagnostics],
        env: { ...process.env, LIVE_ROOT: scratch, LIVE_PORTS: JSON.stringify(ports), LIVE_BEARER: bearer },
      });
      ready = result.status === 0 && !result.error;
    } finally {
      closeSync(diagnostics);
    }
    const installed = readdirSync(scratch).includes("installed");
    report(installed, "Daintree install");
    report(ready && installed, "Daintree commands");
    const { Terminal } = createRequire(join(cwd, "package.json"))("@xterm/headless");
    for (const test of tests) {
      if (!ready || !installed) {
        report(false, test.name + " missing Daintree commands");
        continue;
      }
      try {
        await interactive(test, Terminal);
      } catch (error) {
        if (error instanceof UnsafeHome) throw error;
        report(false, test.name + " interactive recording error");
      }
    }
  } finally {
    for (const { server, model } of tests) {
      for (const listener of [server, model]) {
        listener.close();
        listener.closeAllConnections();
      }
    }
  }
}

async function main() {
  if (!isTemporaryTree()) return report(false, "temporary HOME required");
  if (process.env.DAINTREE_DIR) {
    try {
      await daintree();
    } catch (error) {
      if (error instanceof UnsafeHome) return report(false, "unsafe HOME or project");
      report(false, "Daintree harness error");
    }
  }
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
