// Modified excerpts from daintreehq/daintree, Copyright 2025-2026 Greg Priday
// Apache License 2.0 (see LICENSES/Apache-2.0.txt)
//
// v0.55.0 (19d3394aeca1f4ed764d5ac771f38419fbf88b1f)
// Removed TypeScript types, kept POSIX quoting and adapted launch logic to fixtures.
//   electron/schemas/plugin/validation/agents.ts
//   electron/services/launchMcp/renderLaunchMcp.ts
//   electron/services/McpPaneConfigService.ts
//   electron/ipc/handlers/terminal/lifecycle.ts
//   shared/config/launchMcp.ts
//   shared/config/agentRegistry.ts
//   shared/types/agentSettings.ts
//   shared/utils/shellEscape.ts
//   shared/utils/launchPromptArg.ts
//   shared/utils/callerLaunchFlags.ts
//   shared/utils/agentLaunchPlan.ts
//
// v0.54.0 (65dbea3a71e9cf6dc4f312cea5387f400000689e)
// Adapted validation messages into expected strings and prefixes.
//   electron/schemas/plugin/validation/scope.ts
//   electron/schemas/plugin/validation/agents.ts

// P8 offline node:test suite (Linux only). This file's parent of test/ is the
// plugin root. Seals a receipt-provided, read-only, symlink-free daintree-plugin
// 0.2.0 SDK for Daintree 0.54.0 commit 65dbea3a71e9cf6dc4f312cea5387f400000689e,
// then exercises only that SDK's runValidate. No network, no installs,
// no child_process, no alternate import. The seal covers package.json and
// dist/index.js only, so no broader trust in the SDK is claimed. Thrown
// diagnostics are fixed generic labels; no path, externally supplied error
// text, or verdict text is ever rethrown or shown in a thrown label.
import { test } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const MPATH = path.join(ROOT, "plugin.json");
const SDK_PKG_SHA = "a65359071a7c9a1c23d71d7c317f5faf5768a2f9582edfdd5c676580e56dc2e0";
const SCHEMA_URL = "https://raw.githubusercontent.com/daintreehq/daintree/19d3394aeca1f4ed764d5ac771f38419fbf88b1f/schemas/plugin.schema.json";
// The pinned SDK texts the origin checks must produce exactly; validate.ts
// prefixes each message with its joined issue path.
const SCOPE_REQUIRED = "scope: A plugin discovered under a project's .daintree/plugins/ must declare \"scope\": \"project\" — the host will not load a project-local plugin that has not opted in.";
const AGENTS_PROJECT_PREFIX = "contributes.agents: contributes.agents is not available to a \"scope\": \"project\" plugin";
const AGENTS_CAPABILITY_PREFIX = "contributes.agents: contributes.agents requires the \"agent:register\" capability";

const hex64 = (s) => typeof s === "string" && /^[0-9a-f]{64}$/.test(s);
const digest = (buf) => crypto.createHash("sha256").update(buf).digest("hex");
const sha = (p) => digest(fs.readFileSync(p));
const noSymlink = (p) => { try { for (;;) { if (fs.lstatSync(p).isSymbolicLink()) return false; if (p === path.dirname(p)) return true; p = path.dirname(p); } } catch { return false; } };
const shapeProblems = (r) => (!r || typeof r !== "object" || typeof r.ok !== "boolean" || !Array.isArray(r.errors) || !r.errors.every((x) => typeof x === "string") || !Array.isArray(r.warnings) || !r.warnings.every((x) => typeof x === "string") ? 1 : 0);

// Runs before every validation; every throw is a fresh Error with a fixed label.
const sealed = () => {
  if (process.platform !== "linux") throw new Error("seal: platform");
  const dir = process.env.P8_SDK_DIR;
  const idx = process.env.P8_SDK_INDEX_SHA256;
  if (!dir || typeof dir !== "string" || !path.isAbsolute(dir) || path.normalize(dir) !== dir) throw new Error("seal: env dir");
  if (!hex64(idx)) throw new Error("seal: env hash");
  try {
    if (!noSymlink(dir)) throw new Error("seal: symlink");
    if (fs.realpathSync(dir) !== dir) throw new Error("seal: canonical");
    const dist = path.join(dir, "dist");
    const pkg = path.join(dir, "package.json");
    const entry = path.join(dir, "dist", "index.js");
    for (const p of [pkg, entry, MPATH]) if (!noSymlink(p)) throw new Error("seal: path");
    const stDir = fs.lstatSync(dir);
    if (!stDir.isDirectory() || (stDir.mode & 0o222) !== 0) throw new Error("seal: root mode");
    const stDist = fs.lstatSync(dist);
    if (!stDist.isDirectory() || (stDist.mode & 0o222) !== 0) throw new Error("seal: dist mode");
    for (const p of [pkg, entry]) {
      const st = fs.lstatSync(p);
      if (!st.isFile() || st.size === 0 || (st.mode & 0o222) !== 0) throw new Error("seal: file mode");
    }
    if (sha(pkg) !== SDK_PKG_SHA) throw new Error("seal: pkg digest");
    if (JSON.parse(fs.readFileSync(pkg, "utf8")).version !== "0.2.0") throw new Error("seal: sdk version");
    if (sha(entry) !== idx) throw new Error("seal: index digest");
    return dir;
  } catch (e) {
    throw new Error("seal: state");
  }
};

const loadSdk = async (dir) => {
  try {
    return await import(pathToFileURL(path.join(dir, "dist", "index.js")).href);
  } catch (e) {
    throw new Error("seal: sdk load");
  }
};

// dir defaults to ROOT, so every real runValidate call keeps the complete seal.
const validate = async (origin, dir = ROOT) => {
  const mod = await loadSdk(sealed());
  try {
    return await mod.runValidate({ dir, origin, env: false });
  } catch (e) {
    throw new Error("seal: sdk validation");
  }
};

// Sole-error verdict check: one boolean assertion only, so the actual error
// text never appears in a thrown label; textMatch pins the content — exact
// for the forced scope, startsWith for a single semantic edit.
const expectSoleError = (r, label, textMatch) =>
  assert.equal(shapeProblems(r) === 0 && r.ok === false && r.warnings.length === 0 && r.errors.length === 1 && typeof r.errors[0] === "string" && textMatch(r.errors[0]), true, `${label}: rejection verdict`);

// Self-check: the verdict helper rejects a wrong text, extra error,
// non-string entry, warnings, non-false ok, malformed and null verdicts, and
// accepts good ones; a refusal failure is a fresh generic label.
const helpersRefuse = () => {
  let bad = 0;
  const refuses = (fn, label) => {
    try { fn(); throw new Error(`verify: ${label}`); }
    catch (e) { if (e instanceof Error && e.message === `verify: ${label}`) throw e; bad += 1; }
  };
  const eq = (t) => t === SCOPE_REQUIRED;
  const prefixGood = { ok: false, errors: [AGENTS_PROJECT_PREFIX + " — one agent would outlive the project binding."], warnings: [] };
  const prefixMatch = (t) => t.startsWith(AGENTS_PROJECT_PREFIX);
  refuses(() => expectSoleError({ ok: false, errors: ["some other message"], warnings: [] }, "wrong text", eq), "wrong text");
  refuses(() => expectSoleError({ ok: false, errors: [SCOPE_REQUIRED, "second"], warnings: [] }, "extra error", eq), "extra error");
  refuses(() => expectSoleError({ ok: false, errors: [42], warnings: [] }, "non-string", eq), "non-string");
  refuses(() => expectSoleError({ ok: false, errors: [SCOPE_REQUIRED], warnings: ["w"] }, "warnings", eq), "warnings");
  refuses(() => expectSoleError({ ok: true, errors: [SCOPE_REQUIRED], warnings: [] }, "ok true", eq), "ok true");
  refuses(() => expectSoleError({ errors: ["e"] }, "malformed", eq), "malformed");
  refuses(() => expectSoleError(null, "null", eq), "null");
  refuses(() => expectSoleError(prefixGood, "wrong prefix", (t) => t.startsWith(AGENTS_PROJECT_PREFIX + " — something else.")), "wrong prefix");
  refuses(() => expectSoleError({ ok: false, errors: ["unrelated"], warnings: [] }, "prefix miss", prefixMatch), "prefix miss");
  expectSoleError({ ok: false, errors: [SCOPE_REQUIRED], warnings: [] }, "good", eq);
  expectSoleError(prefixGood, "good prefix", prefixMatch);
  assert.equal(bad, 9, "all adverse cases refused");
};

// One scratch-dir case for a single semantic edit of ROOT/plugin.json. TMPDIR
// must be canonical, absolute, symlink-free and outside ROOT; a unique
// mkdtempSync child holds a sole 0600 plugin.json written once with wx.
// Finally removes only that file and this new dir; setup, write or cleanup
// failure is a fresh, bounded, generic label.
const runEditCase = async (kind, origin, textMatch, label) => {
  const t = process.env.TMPDIR;
  if (typeof t !== "string" || !path.isAbsolute(t) || path.normalize(t) !== t || path.relative(ROOT, t).split(path.sep)[0] !== "..") throw new Error("edit: tmp location");
  try { if (!noSymlink(t)) throw new Error(); } catch { throw new Error("edit: tmp symlink"); }
  try { if (fs.realpathSync(t) !== t) throw new Error(); } catch { throw new Error("edit: tmp canonical"); }
  let d = null;
  let fileCreated = false;
  try {
    try {
      d = fs.mkdtempSync(path.join(t, "p8-4ct-scope-"));
      const m = JSON.parse(fs.readFileSync(MPATH, "utf8"));
      if (kind === "scope") {
        assert.ok(!("scope" in m), "edit: original scope");
        m.scope = "project";
      } else {
        assert.deepEqual(m.capabilities, ["agent:register"], "edit: original capability");
        m.capabilities = [];
      }
      fs.writeFileSync(path.join(d, "plugin.json"), JSON.stringify(m, null, 2) + "\n", { mode: 0o600, flag: "wx" });
      fileCreated = true;
    } catch {
      throw new Error("edit: setup");
    }
    expectSoleError(await validate(origin, d), label, textMatch);
  } finally {
    try {
      if (fileCreated) fs.unlinkSync(path.join(d, "plugin.json"));
      if (d) fs.rmdirSync(d);
    } catch {
      throw new Error("edit: cleanup");
    }
  }
};

const SDK_SKIP_REASON = "needs a published SDK for Daintree 0.55";

test("seal: receipt env and sealed SDK, checked before any import", { skip: SDK_SKIP_REASON }, sealed);

test("runValidate accepts the manifest under user origin", { skip: SDK_SKIP_REASON }, async () => {
  const r = await validate("user");
  assert.equal(shapeProblems(r), 0, "result shape");
  assert.equal(r.ok, true);
  assert.equal(r.errors.length, 0);
  assert.equal(r.warnings.length, 0);
});

test("runValidate rejects the same manifest under forced project origin", { skip: SDK_SKIP_REASON }, async () => {
  const r = await validate("project");
  assert.equal(shapeProblems(r), 0, "result shape");
  expectSoleError(r, "forced project origin", (t) => t === SCOPE_REQUIRED);
});

test("single scope edit in scratch dir: sole project-scope refusal, zero warnings", { skip: SDK_SKIP_REASON },
  () => runEditCase("scope", "project", (t) => t.startsWith(AGENTS_PROJECT_PREFIX), "scope edit"));
test("single capabilities edit in scratch dir: sole agent:register refusal, zero warnings", { skip: SDK_SKIP_REASON },
  () => runEditCase("capabilities", "user", (t) => t.startsWith(AGENTS_CAPABILITY_PREFIX), "capabilities edit"));

test("packet identity: pinned schema, one agent, no main", () => {
  assert.ok(noSymlink(MPATH), "symlink-free manifest path");
  let m;
  try {
    m = JSON.parse(fs.readFileSync(MPATH, "utf8"));
  } catch (e) {
    throw new Error("seal: manifest");
  }
  assert.equal(m.$schema, SCHEMA_URL, "exactly the pinned schema URL");
  assert.deepEqual(m.capabilities, ["agent:register"], "capabilities exactly agent:register");
  assert.ok(m.contributes && typeof m.contributes === "object", "contributes object");
  assert.ok(Array.isArray(m.contributes.agents), "agents array");
  assert.equal(m.contributes.agents.length, 1, "one agent");
  const a = m.contributes.agents[0];
  assert.equal(m.name, "digitalfrontier." + a.id, "name is digitalfrontier.<id>");
  assert.match(a.command, /^[a-zA-Z0-9._-]+$/, "bare command");
  assert.equal(a.command, a.id, "command equals id");
  assert.ok(!("inputLine" in a), "no own agent.inputLine");
  assert.ok(!("main" in m), "no m.main");
  assert.deepEqual(Object.keys(m.contributes).sort(), ["agents", "skills"], "only agents and skills in contributes");
});

test("pure helpers reject adverse digests and malformed result shapes", () => {
  assert.equal(hex64(SDK_PKG_SHA), true);
  assert.equal(hex64(SDK_PKG_SHA.toUpperCase()), false);
  assert.equal(hex64(SDK_PKG_SHA.slice(0, 63)), false);
  assert.equal(hex64("g".repeat(64)), false);
  assert.equal(digest(Buffer.from("abc")), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  assert.equal(shapeProblems({ ok: true, errors: [], warnings: [] }), 0);
  assert.equal(shapeProblems({ ok: false, errors: ["e"], warnings: [] }), 0);
  assert.equal(shapeProblems({ ok: true }), 1);
  assert.equal(shapeProblems({ ok: "yes", errors: [], warnings: [] }), 1);
  assert.equal(shapeProblems({ ok: true, errors: [1], warnings: [] }), 1);
  assert.equal(shapeProblems(null), 1);
});

test("error-verdict helper rejects wrong, extra and malformed verdicts", helpersRefuse);

// Standalone launchMcp cases use only the manifest and Node built-ins.
// The following Daintree v0.55.0 excerpts omit TypeScript types and use
// the literal Zod custom issue code. No SDK, shell or CLI is invoked.

// Daintree v0.55.0 shared/config/launchMcp.ts:64-68
const LAUNCH_MCP_ENV_ONLY_FORMATS = new Set([
  "gemini-system-defaults",
  "opencode-config-content",
  "vibe-mcp-servers-env",
]);

// Daintree v0.55.0 electron/schemas/plugin/validation/agents.ts:291-317
function validateAgentPromptFormTerminator(manifest, ctx) {
  manifest.contributes.agents.forEach((agent, index) => {
    const { initialPromptForm: form, launchMcp } = agent;
    if (!form || !launchMcp || LAUNCH_MCP_ENV_ONLY_FORMATS.has(launchMcp.format)) return;
    for (const mode of ["interactive", "headless"]) {
      if (!promptFormArgs(agent, mode)?.includes("--")) continue;
      ctx.addIssue({
        code: "custom",
        path: ["contributes", "agents", index, "initialPromptForm", mode, "args"],
        message: `Agent "${agent.id}" has "--" in its ${mode} prompt form, but launchMcp format "${launchMcp.format}" adds flags after the form, where the CLI would read them as positional arguments.`,
        params: { errorCode: "agent_prompt_form_terminator" },
      });
    }
  });
}

function promptFormArgs(agent, mode) {
  const form = agent.initialPromptForm?.[mode];
  return form && "args" in form ? form.args : undefined;
}

// Daintree v0.55.0 shared/utils/shellEscape.ts:191-210
function escapePosixArg(arg) {
  const escaped = arg.replace(/'/g, "'\\''");
  return `'${escaped}'`;
}

function isSafeShellOption(arg) {
  return /^-[A-Za-z0-9_\-/.=:+]+$/.test(arg);
}

function isSafeUnescaped(arg) {
  return /^[a-zA-Z0-9_\-/]+$/.test(arg);
}

// Daintree v0.55.0 shared/utils/launchPromptArg.ts:19-30,72-79, POSIX branch
const POSIX_PROMPT_ESCAPES = {
  "\\": "\\0134",
  "'": "\\0047",
  '"': "\\0042",
  $: "\\0044",
  "\n": "\\n",
  "\t": "\\t",
};

function encodePosixPrompt(text) {
  return text.replace(/[\\'"$\n\t]/g, (char) => POSIX_PROMPT_ESCAPES[char] ?? char);
}

function quoteLaunchPrompt(prompt) {
  const text = prompt.trim().replace(/\r\n/g, "\n");
  if (!/[\n\t]/.test(text)) return escapePosixArg(text);
  return `"$(printf '%b' '${encodePosixPrompt(text)}')"`;
}

// Daintree v0.55.0 shared/config/agentRegistry.ts:740 and
// shared/types/agentSettings.ts:36-45,1195-1220, POSIX branch
const PROMPT_FORM_PLACEHOLDER = "{prompt}";
const quoteAgentArg = escapePosixArg;

function quoteAgentArgOptional(arg) {
  return arg !== "" && isSafeUnescaped(arg) ? arg : quoteAgentArg(arg);
}

function appendPromptForm(parts, registryArgsEnd, form, quotedPrompt) {
  const word = (arg) => (isSafeShellOption(arg) ? arg : quoteAgentArgOptional(arg));
  if (form.subcommand) {
    const { name, replaces } = form.subcommand;
    const quoted = quoteAgentArg(replaces);
    const at = parts.findIndex(
      (part, index) =>
        index > 0 && index < registryArgsEnd && (part === replaces || part === quoted)
    );
    if (at !== -1) {
      parts[at] = word(name);
    } else {
      parts.splice(1, 0, word(name));
    }
  }
  for (const arg of form.args) {
    parts.push(arg === PROMPT_FORM_PLACEHOLDER ? quotedPrompt : word(arg));
  }
}

const launchManifest = JSON.parse(fs.readFileSync(MPATH, "utf8"));
const flynn = launchManifest.contributes.agents[0];

function terminatorIssues(manifest) {
  const issues = [];
  validateAgentPromptFormTerminator(manifest, { addIssue: (issue) => issues.push(issue) });
  return issues;
}

test("launchMcp accepts the Flynn Code manifest and rejects both old prompt forms", () => {
  assert.deepEqual(flynn.launchMcp, { format: "pi-mcp-extension" });
  assert.deepEqual(terminatorIssues(launchManifest), []);
  const old = structuredClone(launchManifest);
  old.contributes.agents[0].initialPromptForm = {
    interactive: { args: ["--", "{prompt}"] },
    headless: { args: ["--print", "--", "{prompt}"], caveat: "exits-after-reply" },
  };
  const issues = terminatorIssues(old);
  assert.deepEqual(issues.map((issue) => issue.path), ["interactive", "headless"].map(
    (mode) => ["contributes", "agents", 0, "initialPromptForm", mode, "args"]
  ));
  for (const issue of issues) assert.equal(issue.params.errorCode, "agent_prompt_form_terminator");
});

// Daintree v0.55.0 shared/utils/shellEscape.ts:113-118 and
// shared/utils/callerLaunchFlags.ts:57-66, POSIX branch
function quoteLaunchArgOptional(arg) {
  if (isSafeUnescaped(arg) || isSafeShellOption(arg)) return arg;
  return escapePosixArg(arg);
}

function appendCallerLaunchFlagsToCommand(command, callerFlags) {
  const tokens = (callerFlags ?? []).filter(Boolean).map(quoteLaunchArgOptional);
  return tokens.length > 0 ? `${command} ${tokens.join(" ")}` : command;
}

// Keep raw fixture words alongside the POSIX command so the tests can inspect
// both without executing a shell. Daintree v0.55.0 shared/types/agentSettings.ts:
// 1094-1106,1170-1187 and shared/utils/agentLaunchPlan.ts:388-396.
function launch(mode, initialPrompt) {
  const argv = [flynn.command, ...flynn.args];
  const parts = [flynn.command];
  for (const arg of flynn.args) parts.push(isSafeShellOption(arg) ? arg : quoteAgentArg(arg));
  const registryArgsEnd = parts.length;
  const prompt = initialPrompt?.trim();
  if (prompt) {
    const form = flynn.initialPromptForm[mode];
    appendPromptForm(argv, registryArgsEnd, form, prompt);
    appendPromptForm(parts, registryArgsEnd, form, quoteLaunchPrompt(prompt));
  }
  const callerFlags = ["--model", "example"];
  argv.push(...callerFlags);
  let command = appendCallerLaunchFlagsToCommand(parts.join(" "), callerFlags);
  // Daintree v0.55.0 electron/services/launchMcp/renderLaunchMcp.ts:328-348
  // and electron/services/McpPaneConfigService.ts:360-362, with a fixture path.
  if (flynn.launchMcp?.format === "pi-mcp-extension") {
    const args = ["--extension", "{file}"];
    const substitute = (value) => value.split("{file}").join("pane extension.ts");
    const prepared = { args: args.map(substitute) };
    // Daintree v0.55.0 electron/ipc/handlers/terminal/lifecycle.ts:1455-1459
    // and shared/utils/shellEscape.ts:169-179, POSIX branch
    argv.push(...prepared.args);
    command = `${command} ${prepared.args.map(escapePosixArg).join(" ")}`;
  }
  return { argv, command };
}

for (const mode of ["interactive", "headless"]) {
  const defaults = ["flynn", "--tui-mode", "regular"];
  const trailing = ["--model", "example", "--extension", "pane extension.ts"];
  test(`launchMcp ${mode} leaves caller and extension flags after one literal prompt`, () => {
    const promptFlags = mode === "headless" ? ["--print", "-msg"] : ["-msg"];
    assert.deepEqual(flynn.initialPromptForm[mode].args, [...promptFlags, "{prompt}"]);
    if (mode === "headless") {
      assert.equal(flynn.initialPromptForm.headless.caveat, "exits-after-reply");
    }
    for (const [prompt, quoted] of [
      ["-x", "'-x'"],
      ["@file", "'@file'"],
      ["a\nb", `"$(printf '%b' 'a\\nb')"`],
      ["--approve", "'--approve'"],
      ["-msg", "'-msg'"],
      ["--", "'--'"],
    ]) {
      const { argv, command } = launch(mode, prompt);
      assert.deepEqual(argv, [...defaults, ...promptFlags, prompt, ...trailing]);
      assert.equal(command, `flynn --tui-mode 'regular' ${promptFlags.join(" ")} ${quoted} --model example '--extension' 'pane extension.ts'`);
    }
  });

  test(`launchMcp ${mode} omits the entire form for a missing or blank prompt`, () => {
    for (const prompt of [undefined, "", "   ", " \t\n "]) {
      const { argv, command } = launch(mode, prompt);
      assert.deepEqual(argv, [...defaults, ...trailing]);
      assert.equal(command, "flynn --tui-mode 'regular' --model example '--extension' 'pane extension.ts'");
    }
  });
}
