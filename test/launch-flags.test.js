"use strict";
//
// Static regression checks for the standalone Flynn Code Daintree plugin.
//
// Regression: Daintree #18469 (at 1cb0d359) appended caller flags AFTER the
// `-- {prompt}` tail of the real manifest prompt forms, leaking options into
// the prompt message.
//
// Run:  node test/launch-flags.test.js
//
// CommonJS, Node 18 built-ins only (node:assert/strict, node:fs, node:path).
// Inert by construction: the real manifest is read in-memory from
// ../plugin.json; every "launch" is an in-process argv build recorded in
// memory; all prompt and flag values are dummies treated as data. No
// subprocess, no shell, no network, no fixtures on disk, no real CLI.
// Nothing here runs Daintree, and nothing here claims Daintree runs or that
// #18469 is fixed: the negative control below detects the unsafe ordering
// and rejects it before delivery.
//
// The --no-tools token is a fixture value in the dummy flag set only: it is
// not an active tool guard, and no session, host run or real CLI exists in
// these checks.
//
// Checked against the pinned Daintree v0.54 source (shared/types/agentSettings.ts,
// shared/utils/launchPromptArg.ts): a fresh launch emits the registry args,
// then the pre-assigned --session-id value, then the user flags, then the
// prompt form for a trimmed nonblank prompt; a resume replays the persisted
// base args + flags and appends the --session-id <id> pair with no inline
// prompt. The manifest intentionally has no sessionIdPattern, so the session
// checks verify the flag's position and value in the assembled argv instead
// of matching a pattern.
//
// The caller flag set is the exact `--thinking high` pair (no synthetic
// `--high`): --provider, --model, --thinking high, --no-tools.
//
// Output is numeric only: a fixed ordinal per test and counts, plus the
// fixed numeric violation codes below. No labels and no error messages are
// ever logged.
//
// Fixed numeric codes:
//   1 missing --no-tools
//   2 wrong or missing --provider value
//   3 wrong or missing --model value
//   4 downgraded or missing effort (--thinking not "high")
//   5 duplicate option occurrence (conflicting or exact; no silent collapse)
//   6 unsupported or malformed option token
//   7 unsafe option token after `--` (rejected before delivery)
//   8 options verification failed (one of 1..6); nothing sent

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "plugin.json"), "utf8"));
const agent = manifest.contributes.agents[0];

let passed = 0;
let failed = 0;
let ordinal = 0;
function t(fn) {
  ordinal += 1;
  try {
    fn();
    passed += 1;
    console.log(`ok ${ordinal}`);
  } catch {
    failed += 1;
    console.log(`FAIL ${ordinal}`);
  }
}

// ---- inert argv machinery (no subprocess, no real CLI) ----------------------

// Splits argv at the first "--": earlier tokens are the options section,
// later tokens are message text (option-looking tokens included -- that is
// exactly the leak #18469 describes).
function parseArgv(argv) {
  const sep = argv.indexOf("--");
  if (sep === -1) return { options: argv.slice(), messageTokens: [] };
  return { options: argv.slice(0, sep), messageTokens: argv.slice(sep + 1) };
}

// Negative control: option-looking tokens after the "--" separator. The
// message itself is the first token after the separator and may legally be
// dash-leading (a literal prompt); any extra option-looking tokens are the
// unsafe suffix.
function detectUnsafeSuffix(argv) {
  const sep = argv.indexOf("--");
  if (sep === -1) return [];
  return argv.slice(sep + 2).filter((tok) => typeof tok === "string" && tok.startsWith("--"));
}

// In-memory delivery log. record() copies the argv; recordInput() stores a
// separate input verbatim; nothing is executed.
function makeRecorder() {
  const argvs = [];
  const inputs = [];
  return {
    argvs,
    inputs,
    record: (argv) => {
      argvs.push(argv.slice());
      return argvs.length;
    },
    recordInput: (s) => {
      inputs.push(s);
      return inputs.length;
    },
  };
}

// Count exact token occurrences (duplicate checks and session-flag checks).
const count = (argv, tok) => argv.filter((x) => x === tok).length;

// Inert registry of the caller flags exercised here. provider, model and
// thinking take a value; no-tools is boolean.
const FLAG_SPEC = {
  "--provider": true,
  "--model": true,
  "--thinking": true,
  "--no-tools": false,
};

const INTENDED = { provider: "dummy-provider", model: "dummy-model", thinking: "high" };
const DUMMY_FLAGS = [
  "--provider", INTENDED.provider,
  "--model", INTENDED.model,
  "--thinking", INTENDED.thinking,
  "--no-tools",
];
const PROMPT = "refactor the argv handling";
const SESSION_ID = "s-dummy-123";
const fillSession = (args, id = SESSION_ID) => args.map((a) => a.replace("{sessionId}", id));

// Verifies caller option tokens against the intended effective options and
// reports violations as fixed numeric codes only. No collapse: any flag
// occurring more than once is a violation (5), conflicting or exact. When a
// value-taking flag is followed by a flag-looking token it is treated as an
// invalid value and both tokens are consumed, so a swallowed following flag
// is also reported as missing/wrong.
function verifyCallerFlags(tokens, intended) {
  const codes = new Set();
  const occ = new Map();
  const push = (flag, value) => {
    if (!occ.has(flag)) occ.set(flag, []);
    occ.get(flag).push(value);
  };
  let i = 0;
  while (i < tokens.length) {
    const tok = tokens[i];
    if (typeof tok !== "string" || tok.length === 0 || !Object.hasOwn(FLAG_SPEC, tok)) {
      codes.add(6);
      i += 1;
      continue;
    }
    if (!FLAG_SPEC[tok]) {
      push(tok, null);
      i += 1;
      continue;
    }
    const value = tokens[i + 1];
    if (typeof value !== "string" || value.length === 0 || value.startsWith("--")) {
      codes.add(6);
      i += 2;
      continue;
    }
    push(tok, value);
    i += 2;
  }
  for (const values of occ.values()) {
    if (values.length > 1) codes.add(5);
  }
  const first = (f) => (occ.has(f) ? occ.get(f)[0] : undefined);
  if (!occ.has("--no-tools")) codes.add(1);
  if (first("--provider") !== intended.provider) codes.add(2);
  if (first("--model") !== intended.model) codes.add(3);
  if (first("--thinking") !== intended.thinking) codes.add(4);
  return { ok: codes.size === 0, violations: [...codes].sort((a, b) => a - b) };
}

// Delivery gate: the negative control fires BEFORE the argv is recorded.
function gate(recorder, argv) {
  const leaked = detectUnsafeSuffix(argv);
  if (leaked.length > 0) return { ok: false, code: 7, leakedCount: leaked.length };
  recorder.record(argv);
  return { ok: true, code: 0 };
}

// Safe inline placement (fresh launch): verify effective options first; only
// then assemble base args + assigned session args + options + the real
// prompt form (ending `-- {prompt}`), and record it. The assigned session
// args sit right after the base args, ahead of the options, so the id can
// never be parsed as the prompt itself. The prompt is trimmed and filled in
// exactly once; an absent, empty or whitespace-only prompt omits the whole
// prompt segment -- no "--", no "--print", no "" (no phantom tokens).
function safeInline(recorder, form, flags, prompt, sessionArgs = []) {
  const v = verifyCallerFlags(flags, INTENDED);
  if (!v.ok) return { ok: false, code: 8, violations: v.violations };
  const argv = [...agent.args, ...sessionArgs, ...flags];
  const trimmed = typeof prompt === "string" ? prompt.trim() : "";
  if (trimmed.length > 0) {
    argv.push(...form.args.map((a) => (a === "{prompt}" ? trimmed : a)));
  }
  const g = gate(recorder, argv);
  return { ...g, violations: [] };
}

// Two-step workaround, distinct from safe inline placement: start with
// flags only -- no prompt, no "--" terminator -- verify the intended
// provider, model, thinking high and no-tools from the PARSED assembled
// argv, and only then record the delivery and the separate input once.
function twoStep(recorder, flags, prompt) {
  const argv = [...agent.args, ...flags];
  const caller = parseArgv(argv).options.slice(agent.args.length);
  const v = verifyCallerFlags(caller, INTENDED);
  if (!v.ok) {
    return { ok: false, code: 8, violations: v.violations, deliveries: 0, inputs: 0 };
  }
  const g = gate(recorder, argv);
  if (!g.ok) return { ok: false, code: g.code, violations: [], deliveries: 1, inputs: 0 };
  recorder.recordInput(prompt);
  return { ok: true, code: 0, violations: [], deliveries: 1, inputs: 1 };
}

// Real resume of the saved session: the persisted base args + flags, then
// the manifest's --session-id {sessionId} pair at the tail of the options,
// exactly once. No inline prompt, no --session, no stale --continue. The
// separate plain input is recorded only after the delivery passes
// verification.
function resumeLaunch(recorder, flags, sessionId, input) {
  const sessionArgs = fillSession(agent.resume.args, sessionId);
  const argv = [...agent.args, ...flags, ...sessionArgs];
  const caller = parseArgv(argv).options.slice(agent.args.length, argv.length - sessionArgs.length);
  const v = verifyCallerFlags(caller, INTENDED);
  if (!v.ok) {
    return { ok: false, code: 8, violations: v.violations, deliveries: 0, inputs: 0 };
  }
  const g = gate(recorder, argv);
  if (!g.ok) return { ok: false, code: g.code, violations: [], deliveries: 1, inputs: 0 };
  recorder.recordInput(input);
  return { ok: true, code: 0, violations: [], deliveries: 1, inputs: 1 };
}

// The --session-id slot of a real resume: the flag must sit at the tail of the
// options, right after the persisted base args and flags, with the id as its
// attached value. A missing, misplaced or unattached slot is reported with
// its actual position (-1 when absent).
function sessionSlot(argv, flagCount) {
  const index = argv.indexOf("--session-id");
  if (index === -1) return { ok: false, index: -1, value: undefined };
  if (index !== agent.args.length + flagCount) return { ok: false, index, value: undefined };
  const value = argv[index + 1];
  if (typeof value !== "string" || value.length === 0 || value.startsWith("--")) {
    return { ok: false, index, value: undefined };
  }
  return { ok: true, index, value };
}

// The id attached to a given session flag (assignment or resume), or
// undefined when the flag is absent or carries no plain value.
function extractId(argv, flag) {
  const i = argv.indexOf(flag);
  if (i === -1 || i + 1 >= argv.length) return undefined;
  const v = argv[i + 1];
  return typeof v === "string" && v.length > 0 && !v.startsWith("--") ? v : undefined;
}

// ---- real manifest arrays ------------------------------------------------------

t(() => {
  assert.deepEqual(agent.initialPromptForm.interactive.args, ["--", "{prompt}"]);
  assert.deepEqual(agent.initialPromptForm.headless.args, ["--print", "--", "{prompt}"]);
  for (const form of [agent.initialPromptForm.interactive, agent.initialPromptForm.headless]) {
    const a = form.args;
    assert.equal(a[a.length - 1], "{prompt}");
    assert.equal(a[a.length - 2], "--");
    assert.equal(a.filter((x) => x === "{prompt}").length, 1);
  }
  assert.equal(agent.initialPromptForm.headless.caveat, "exits-after-reply");
});

// ---- the regression ordering is detected and rejected --------------------------

t(() => {
  // Inert reconstruction of the regression input, per form: the real form is
  // filled in, then caller flags are appended AFTER the prompt. Models the
  // unsafe ordering for the control; does not claim Daintree runs or is fixed.
  for (const form of [agent.initialPromptForm.interactive, agent.initialPromptForm.headless]) {
    const unsafe = [
      ...agent.args,
      ...form.args.map((a) => (a === "{prompt}" ? PROMPT : a)),
      ...DUMMY_FLAGS,
    ];
    // the leak itself: the prompt plus 7 flag tokens become message text
    assert.equal(parseArgv(unsafe).messageTokens.length, 8);
    assert.equal(detectUnsafeSuffix(unsafe).length, 4);
    const rec = makeRecorder();
    const res = gate(rec, unsafe);
    assert.equal(res.ok, false);
    assert.equal(res.code, 7);
    assert.equal(res.leakedCount, 4);
    assert.equal(rec.argvs.length, 0);
    assert.equal(rec.inputs.length, 0);
  }
});

// ---- safe inline placement ------------------------------------------------------

t(() => {
  const expectInteractive = [
    "--tui-mode", "regular",
    "--provider", INTENDED.provider,
    "--model", INTENDED.model,
    "--thinking", INTENDED.thinking,
    "--no-tools",
    "--",
    PROMPT,
  ];
  const expectHeadless = [
    "--tui-mode", "regular",
    "--provider", INTENDED.provider,
    "--model", INTENDED.model,
    "--thinking", INTENDED.thinking,
    "--no-tools",
    "--print",
    "--",
    PROMPT,
  ];
  for (const [form, expect] of [
    [agent.initialPromptForm.interactive, expectInteractive],
    [agent.initialPromptForm.headless, expectHeadless],
  ]) {
    const rec = makeRecorder();
    const res = safeInline(rec, form, DUMMY_FLAGS, PROMPT);
    assert.equal(res.ok, true);
    assert.equal(res.code, 0);
    assert.equal(rec.argvs.length, 1);
    assert.deepEqual(rec.argvs[0], expect);
    const { options, messageTokens } = parseArgv(rec.argvs[0]);
    assert.deepEqual(messageTokens, [PROMPT]);
    assert.deepEqual(options, [...agent.args, ...DUMMY_FLAGS, ...form.args.slice(0, -2)]);
    assert.equal(rec.argvs[0].filter((a) => a === PROMPT).length, 1);
    assert.equal(detectUnsafeSuffix(rec.argvs[0]).length, 0);
    assert.equal(rec.inputs.length, 0);
  }
});

// ---- two-step workaround ------------------------------------------------------------

t(() => {
  const rec = makeRecorder();
  const res = twoStep(rec, DUMMY_FLAGS, PROMPT);
  assert.equal(res.ok, true);
  assert.equal(res.code, 0);
  assert.equal(res.deliveries, 1);
  assert.equal(res.inputs, 1);
  assert.equal(rec.argvs.length, 1);
  // the separate input is recorded exactly once, after verification
  assert.equal(rec.inputs.length, 1);
  assert.deepEqual(rec.inputs, [PROMPT]);
  // the first delivery is flags only: no prompt, no terminator
  assert.deepEqual(rec.argvs[0], [...agent.args, ...DUMMY_FLAGS]);
  assert.equal(rec.argvs[0].includes("--"), false);
  assert.equal(rec.argvs[0].includes(PROMPT), false);
  const { options, messageTokens } = parseArgv(rec.argvs[0]);
  assert.deepEqual(messageTokens, []);
  // intended provider, model, thinking high and no-tools from parsed options
  const caller = options.slice(agent.args.length);
  const v = verifyCallerFlags(caller, INTENDED);
  assert.equal(v.ok, true);
  assert.equal(v.violations.length, 0);
  assert.equal(options.indexOf(INTENDED.provider), options.indexOf("--provider") + 1);
  assert.equal(options.indexOf(INTENDED.model), options.indexOf("--model") + 1);
  assert.equal(options.indexOf(INTENDED.thinking), options.indexOf("--thinking") + 1);
  assert.equal(options.includes("--no-tools"), true);
});

t(() => {
  // Rejected before sending: missing no-tools, wrong provider/model,
  // downgraded or missing effort, duplicate options (no silent collapse),
  // and malformed/missing/unsupported flag tokens.
  const P = ["--provider", INTENDED.provider];
  const M = ["--model", INTENDED.model];
  const T = ["--thinking", INTENDED.thinking];
  const N = ["--no-tools"];
  const cases = [
    [[...P, ...M, ...T], [1]],
    [["--provider", "other-provider", ...M, ...T, ...N], [2]],
    [[...P, "--model", "other-model", ...T, ...N], [3]],
    [[...P, ...M, "--thinking", "low", ...N], [4]],
    [[...P, ...M, ...N], [4]],
    [[...P, ...M, ...T, ...N, "--model", "other-model"], [5]],
    [[...P, ...M, ...T, ...N, ...N], [5]],
    [[...P, ...M, ...T, ...N, "--frobnicate"], [6]],
    // --provider consumes --model as an invalid value, so model is lost too
    [["--provider", ...M, ...T, ...N], [2, 3, 6]],
    [["--provider", 42, ...T, ...N], [2, 3, 6]],
    // --provider consumes --no-tools; the stray value and missing no-tools
    // are reported (thinking kept so the effort code stays out of the set)
    [["--provider", "--no-tools", "dummy-provider", ...M, ...T], [1, 2, 6]],
  ];
  for (const [flags, expected] of cases) {
    const rec = makeRecorder();
    const res = twoStep(rec, flags, PROMPT);
    assert.equal(res.ok, false);
    assert.equal(res.code, 8);
    assert.deepEqual(res.violations, expected);
    assert.equal(res.deliveries, 0);
    assert.equal(res.inputs, 0);
    assert.equal(rec.argvs.length, 0);
    assert.equal(rec.inputs.length, 0);
  }
});

// ---- prompt shape: no caller flags ---------------------------------------------------

t(() => {
  // Literal dash-leading and spaced prompts with NO caller flags: the prompt
  // is the first token after the separator, so it is never an unsafe suffix.
  const rec = makeRecorder();
  const prompts = ["-single dash", "--double dash", "spaced --middle prompt"];
  for (const p of prompts) {
    const argv = [
      ...agent.args,
      ...agent.initialPromptForm.interactive.args.map((a) => (a === "{prompt}" ? p : a)),
    ];
    assert.equal(detectUnsafeSuffix(argv).length, 0);
    const res = gate(rec, argv);
    assert.equal(res.ok, true);
    assert.deepEqual(parseArgv(argv).messageTokens, [p]);
  }
  assert.equal(rec.argvs.length, 3);
});

t(() => {
  // Empty, absent or whitespace-only prompt: safeInline trims the initial
  // prompt and adds no phantom tokens when the trimmed result is empty.
  for (const prompt of ["", undefined, "   ", " \t\n "]) {
    const rec = makeRecorder();
    const res = safeInline(rec, agent.initialPromptForm.headless, DUMMY_FLAGS, prompt);
    assert.equal(res.ok, true);
    assert.equal(res.code, 0);
    assert.equal(rec.argvs.length, 1);
    assert.deepEqual(rec.argvs[0], [...agent.args, ...DUMMY_FLAGS]);
    assert.equal(rec.argvs[0].includes("--"), false);
    assert.equal(rec.argvs[0].includes("--print"), false);
    assert.equal(rec.argvs[0].includes(""), false);
    assert.deepEqual(parseArgv(rec.argvs[0]).messageTokens, []);
    assert.equal(rec.inputs.length, 0);
  }
});

t(() => {
  // Trimmed prompt: a padded initial prompt delivers the trimmed value in
  // the form slot, exactly once -- never the padded raw string.
  const padded = `  ${PROMPT}  `;
  const rec = makeRecorder();
  const res = safeInline(rec, agent.initialPromptForm.interactive, DUMMY_FLAGS, padded);
  assert.equal(res.ok, true);
  assert.equal(res.code, 0);
  assert.equal(rec.argvs.length, 1);
  const argv = rec.argvs[0];
  assert.equal(argv.filter((a) => a === PROMPT).length, 1);
  assert.equal(argv.filter((a) => a === padded).length, 0);
  assert.equal(argv[argv.length - 2], "--");
  assert.equal(argv[argv.length - 1], PROMPT);
  assert.deepEqual(parseArgv(argv).messageTokens, [PROMPT]);
  assert.equal(detectUnsafeSuffix(argv).length, 0);
  assert.equal(rec.inputs.length, 0);
});

t(() => {
  // Safely positioned variant: --print before the caller flags changes
  // nothing about the effective option set.
  const argv = [
    "--tui-mode", "regular",
    "--print",
    "--provider", INTENDED.provider,
    "--model", INTENDED.model,
    "--thinking", INTENDED.thinking,
    "--no-tools",
    "--",
    PROMPT,
  ];
  assert.equal(verifyCallerFlags(DUMMY_FLAGS, INTENDED).ok, true);
  const rec = makeRecorder();
  const res = gate(rec, argv);
  assert.equal(res.ok, true);
  assert.equal(detectUnsafeSuffix(argv).length, 0);
  const { options, messageTokens } = parseArgv(argv);
  assert.deepEqual(messageTokens, [PROMPT]);
  const rec2 = makeRecorder();
  const res2 = safeInline(rec2, agent.initialPromptForm.headless, DUMMY_FLAGS, PROMPT);
  assert.equal(res2.ok, true);
  const canonOptions = parseArgv(rec2.argvs[0]).options;
  assert.deepEqual([...options].sort(), [...canonOptions].sort());
});

// ---- fresh launch and session resume ------------------------------------------------

t(() => {
  // Fresh launch with an assigned id: base args, then the assigned
  // --session-id value, then the dummy flags, then the real prompt form.
  const rec = makeRecorder();
  const res = safeInline(
    rec,
    agent.initialPromptForm.interactive,
    DUMMY_FLAGS,
    "first task",
    fillSession(agent.resume.assignSessionIdArgs)
  );
  assert.equal(res.ok, true);
  assert.equal(res.code, 0);
  assert.equal(rec.argvs.length, 1);
  assert.deepEqual(rec.argvs[0], [
    "--tui-mode", "regular",
    "--session-id", SESSION_ID,
    "--provider", INTENDED.provider,
    "--model", INTENDED.model,
    "--thinking", INTENDED.thinking,
    "--no-tools",
    "--",
    "first task",
  ]);
  const argv = rec.argvs[0];
  // the assigned id sits right after the base args, ahead of the options
  assert.equal(argv.indexOf("--session-id"), agent.args.length);
  assert.equal(argv[agent.args.length + 1], SESSION_ID);
  assert.equal(count(argv, "--session-id"), 1);
  // the CLI refuses --session-id next to --session or --continue
  assert.equal(count(argv, "--session"), 0);
  assert.equal(count(argv, "--continue"), 0);
  // the prompt form is the tail, filled exactly once
  const { messageTokens } = parseArgv(argv);
  assert.deepEqual(messageTokens, ["first task"]);
  assert.equal(argv[argv.length - 2], "--");
  assert.equal(argv[argv.length - 1], "first task");
  assert.equal(detectUnsafeSuffix(argv).length, 0);
  assert.equal(rec.inputs.length, 0);
});

t(() => {
  // Real resume of the saved session. The manifest has no sessionIdPattern,
  // so there is no pattern to match: the persisted base args + flags are
  // replayed and the id is supplied as the --session-id value at the tail.
  assert.equal("sessionIdPattern" in agent.resume, false);
  assert.equal(agent.resume.kind, "session-id");
  assert.deepEqual(fillSession(agent.resume.args), ["--session-id", SESSION_ID]);
  const rec = makeRecorder();
  const res = resumeLaunch(rec, DUMMY_FLAGS, SESSION_ID, "resume task");
  assert.equal(res.ok, true);
  assert.equal(res.code, 0);
  assert.equal(res.deliveries, 1);
  assert.equal(res.inputs, 1);
  assert.equal(rec.argvs.length, 1);
  assert.deepEqual(rec.argvs[0], [...agent.args, ...DUMMY_FLAGS, "--session-id", SESSION_ID]);
  // the actual --session-id position and value (in place of the removed pattern)
  const slot = sessionSlot(rec.argvs[0], DUMMY_FLAGS.length);
  assert.equal(slot.ok, true);
  assert.equal(slot.index, agent.args.length + DUMMY_FLAGS.length);
  assert.equal(slot.value, SESSION_ID);
  // no inline prompt, no --session, no stale --continue
  assert.equal(rec.argvs[0].includes("--"), false);
  assert.deepEqual(parseArgv(rec.argvs[0]).messageTokens, []);
  assert.equal(count(rec.argvs[0], "--session-id"), 1);
  assert.equal(count(rec.argvs[0], "--session"), 0);
  assert.equal(count(rec.argvs[0], "--continue"), 0);
  assert.equal(detectUnsafeSuffix(rec.argvs[0]).length, 0);
  // the resumed id is the assigned id, under the same create-if-missing flag
  assert.equal(extractId(rec.argvs[0], "--session-id"), SESSION_ID);
  assert.equal(extractId(rec.argvs[0], "--session"), undefined);
  assert.deepEqual(agent.resume.args, agent.resume.assignSessionIdArgs);
  // the separate plain input is recorded exactly once, after verification
  assert.deepEqual(rec.inputs, ["resume task"]);
  assert.equal(rec.inputs.length, 1);
});

t(() => {
  // Wrong id and wrong order, synthetic: the slot check catches a stale id,
  // a misplaced flag, a reversed pair, a stale --continue and a resume whose
  // persisted flags fail verification.
  const stale = [...agent.args, ...DUMMY_FLAGS, "--session-id", "s-stale-000"];
  const sStale = sessionSlot(stale, DUMMY_FLAGS.length);
  assert.equal(sStale.ok, true); // well-formed slot...
  assert.equal(sStale.value, "s-stale-000"); // ...but not the assigned id
  assert.notEqual(sStale.value, SESSION_ID);
  assert.equal(extractId(stale, "--session-id"), "s-stale-000");
  const early = [...agent.args, "--session-id", SESSION_ID, ...DUMMY_FLAGS];
  assert.equal(sessionSlot(early, DUMMY_FLAGS.length).ok, false);
  assert.equal(sessionSlot(early, DUMMY_FLAGS.length).index, agent.args.length);
  const reversed = [...agent.args, ...DUMMY_FLAGS, SESSION_ID, "--session-id"];
  assert.equal(sessionSlot(reversed, DUMMY_FLAGS.length).ok, false);
  const missing = [...agent.args, ...DUMMY_FLAGS];
  assert.equal(sessionSlot(missing, DUMMY_FLAGS.length).ok, false);
  assert.equal(sessionSlot(missing, DUMMY_FLAGS.length).index, -1);
  const staleCont = [...agent.args, ...DUMMY_FLAGS, "--continue", "--session-id", SESSION_ID];
  assert.equal(count(staleCont, "--continue"), 1);
  assert.equal(sessionSlot(staleCont, DUMMY_FLAGS.length).ok, false);
  // a resume whose persisted flags fail verification records no delivery
  // and no input
  const rec = makeRecorder();
  const res = resumeLaunch(
    rec,
    ["--provider", INTENDED.provider, "--model", INTENDED.model, "--thinking", INTENDED.thinking],
    SESSION_ID,
    "resume task"
  );
  assert.equal(res.ok, false);
  assert.equal(res.code, 8);
  assert.deepEqual(res.violations, [1]);
  assert.equal(res.deliveries, 0);
  assert.equal(res.inputs, 0);
  assert.equal(rec.argvs.length, 0);
  assert.equal(rec.inputs.length, 0);
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
