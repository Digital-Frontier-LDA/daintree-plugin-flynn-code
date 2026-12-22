// Tests for the Flynn worker guard: the policy (guard/policy.mjs) and the
// real extension callback (guard/flynn-worker-guard.ts) through a fake
// Flynn extension API.
//
// Run with: node --test test/worker-guard.test.mjs
//
// The native import of the .ts extension file (no transpile step, no
// dependency on Flynn itself — its only non-policy import is `import type`,
// which the type-stripping loader erases) requires a compatible runtime:
// Node 22.18+ or Node 26. On any other Node the import below fails at load
// time — by design, so the suite cannot pass against an unstripped .ts file.
//
// Pure in-process suite: no shell, no model, no network.

import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";

import {
  judgeBash,
  judgeToolCall,
  ALLOWED_TOOLS,
  REASONS,
} from "../guard/policy.mjs";
import guard from "../guard/flynn-worker-guard.ts";

const ALL_REASONS = Object.values(REASONS);

// ---- guard/cases.tsv is inert: digest-pinned and count-pinned. ----

const casesBuffer = readFileSync(new URL("../guard/cases.tsv", import.meta.url));
assert.equal(
  createHash("sha256").update(casesBuffer).digest("hex"),
  "ddbc49c9fb66e7a9931e35ca93002b37a235fb4092a51d6491e51ac7bcf1e4de",
  "cases.tsv digest changed: re-derive the expectations before trusting this suite"
);

// Lines starting with # are comments; columns are
// expect<TAB>source<TAB>command; the two characters backslash-n in a command
// mean a newline.
const rows = casesBuffer
  .toString("utf8")
  .split("\n")
  .filter((l) => l.length > 0 && !l.startsWith("#"))
  .map((l) => {
    const parts = l.split("\t");
    const expect = parts[0];
    const source = parts[1];
    const command = parts.slice(2).join("\t").replace(/\\n/g, "\n");
    return { expect, source, command };
  });

assert.equal(rows.length, 120, "cases.tsv row count changed");
assert.equal(rows.filter((r) => r.source === "hook").length, 28);
assert.equal(rows.filter((r) => r.source === "both").length, 23);
assert.equal(rows.filter((r) => r.source === "guard").length, 69);

// One test per row: the verdict of judgeBash must match the row, and a
// refusal must carry exactly the one fixed reason.
for (const { expect, source, command } of rows) {
  test(`cases.tsv (${source}): ${command.replace(/\n/g, "\\n")}`, () => {
    const v = judgeBash(command);
    assert.equal(v.allow, expect === "allow");
    if (expect === "refuse") assert.equal(v.reason, REASONS.execute);
    else assert.equal(v.reason, undefined);
  });
}

test("parity rows cover both verdicts from the hook selftest, plus guard-only rows", () => {
  const hookRows = rows.filter((r) => r.source === "hook" || r.source === "both");
  assert.ok(hookRows.some((r) => r.expect === "allow"));
  assert.ok(hookRows.some((r) => r.expect === "refuse"));
  assert.ok(rows.some((r) => r.source === "guard"));
});

// ---- policy unit behaviour. ----

test("judgeBash refuses non-string commands with the fixed reason", () => {
  for (const bad of [undefined, null, 42, {}, []]) {
    const v = judgeBash(bad);
    assert.equal(v.allow, false);
    assert.equal(v.reason, REASONS.badInput);
  }
});

test("judgeBash allows the empty string at the judge level", () => {
  assert.equal(judgeBash("").allow, true);
  // The strictness lives at the tool level: bash's command must be an own,
  // non-blank string (below).
});

test("judgeToolCall refuses an inherited, blank or non-string bash command", () => {
  const inherited = Object.create({ command: "node -v" }); // own check only
  const bad = [
    {},                       // missing command
    { command: undefined },
    { command: null },
    { command: 42 },
    { command: ["node", "-v"] },
    { command: "" },          // empty
    { command: "   " },       // blank
    inherited,                // inherited from the prototype
  ];
  for (const input of bad) {
    const v = judgeToolCall("bash", input);
    assert.equal(v.allow, false, `bash input ${JSON.stringify(input) ?? "inherited"} must be refused`);
    assert.equal(v.reason, REASONS.badInput);
  }
  // and the inherited case would have been refused by the policy anyway —
  // malformed input is rejected before the verdict could be reached.
  assert.equal(judgeBash("node -v").allow, false);
});

test("judgeToolCall refuses non-primitive tool names (no coercion)", () => {
  for (const name of [["read"], ["bash"], [1, 2], {}, { toolName: "read" }, function f() {}, 42, null, undefined, Symbol("read")]) {
    const v = judgeToolCall(name, {});
    assert.equal(v.allow, false, `name ${String(name)} must be refused`);
    assert.equal(v.reason, REASONS.badInput);
  }
  // The coercion trap, made explicit: String(["read"]) === "read" would
  // allow this; the policy must not coerce.
  assert.equal(String(["read"]), "read");
  assert.equal(judgeToolCall(["read"], {}).allow, false);
});

test("judgeToolCall refuses missing or malformed input for every tool", () => {
  const badInputs = [undefined, null, [], "a string", 42, true, false, function f() {}, Symbol("x")];
  for (const toolName of ALLOWED_TOOLS) {
    for (const input of badInputs) {
      const v = judgeToolCall(toolName, input);
      assert.equal(v.allow, false, `${toolName} with input ${typeof input} must be refused`);
      assert.equal(v.reason, REASONS.badInput);
    }
    // a plain object input is well-formed at the envelope level
    assert.equal(judgeToolCall(toolName, { command: "ls -la" }).allow, true);
  }
});

test("judgeToolCall allows the allowlisted tools", () => {
  for (const t of ALLOWED_TOOLS) {
    assert.equal(judgeToolCall(t, { command: "ls -la" }).allow, true);
  }
});

test("the allowlist and the reasons are frozen", () => {
  assert.ok(Object.isFrozen(ALLOWED_TOOLS));
  assert.deepEqual(ALLOWED_TOOLS, ["bash", "read", "edit", "write", "grep", "find"]);
  assert.ok(Object.isFrozen(REASONS));
});

test("judgeToolCall refuses unknown tools, including mcp tools", () => {
  for (const t of ["task", "eval", "web_search", "mcp__daintree__query"]) {
    const v = judgeToolCall(t, { prompt: "x" });
    assert.equal(v.allow, false);
    assert.equal(v.reason, REASONS.tool);
  }
});

test("judgeToolCall fails closed when judging throws", () => {
  const v = judgeToolCall("bash", { get command() { throw new Error("boom") } });
  assert.equal(v.allow, false);
  assert.equal(v.reason, REASONS.error);
});

test("the refusal reasons are fixed, bounded strings", () => {
  for (const r of ALL_REASONS) {
    assert.equal(typeof r, "string");
    assert.ok(r.startsWith("REFUSED by the Flynn worker guard"), r);
    assert.ok(r.length >= 20 && r.length <= 400, `reason must stay bounded, got ${r.length} chars`);
  }
});

// ---- the command word is judged on what the shell would run. ----
// Inert synthetic strings: none is ever executed. One test per string.

const J = JSON.stringify;
const refuses = (label, commands) => {
  for (const command of commands) {
    test(`refused, ${label}: ${J(command)}`, () => {
      const v = judgeToolCall("bash", { command });
      assert.equal(v.allow, false);
      assert.equal(v.reason, REASONS.execute);
    });
  }
};
const allows = (label, commands) => {
  for (const command of commands) {
    test(`allowed, ${label}: ${J(command)}`, () => {
      assert.deepEqual(judgeToolCall("bash", { command }), { allow: true });
    });
  }
};

// Quotes and backslashes vanish before the shell looks the command up.
const DISGUISED = [
  "b''ash x.sh",
  "p''ython3 s.py",
  'p""ython3 s.py',
  "p\\ython3 s.py",
  '"python3" s.py',
  "'curl' u",
  "c''url u",
  "py'thon3' s.py",
];
refuses("disguised command word", DISGUISED);
for (const sep of ["; ", " && ", " | ", " || ", " & ", "\n"]) {
  refuses("disguised in a later segment", DISGUISED.map((c) => "ls" + sep + c));
}
refuses("disguised command word", [
  "(b''ash x.sh)",
  "{ b''ash x.sh; }",
  "pyth\\\non3 s.py",               // backslash-newline joins the two lines
  "/usr/bin/p''ython3 s.py",
  "$'python3' s.py",
  "{bash,x.sh}",                    // brace expansion
  "/usr/bin/pyth?n3 s.py",          // glob
  "/bin/[b]ash x.sh",
]);

refuses("after a shell keyword", [
  "if true; then python3 x; fi",
  "if python3 x; then ls; fi",
  "if false; then ls; elif python3 x; then ls; fi",
  "if false; then ls; else python3 x; fi",
  "while python3 x; do ls; done",
  "until python3 x; do ls; done",
  "for f in a b; do python3 x; done",
  "for f do python3 x; done",
  "if [[ -f x ]] then python3 x; fi",
  "! python3 x",
  "! p''ython3 x",
  "if true; then b''ash x.sh; fi",
  "if ! python3 x; then ls; fi",
  "if true; then FOO=1 ls; fi",
  "time python3 x",
  "coproc python3 x",
  "coproc ls",                      // coproc is refused whatever follows
  "coproc N { p''ython3 x; }",
  "function f { p''ython3 x; }; f",
  "f() { p''ython3 x; }; f",
]);

refuses("after a leading redirection", [
  ">o python3 x",
  "> o python3 x",
  "2>/dev/null python3 x",
  "2>&1 python3 x",
  "&>o python3 x",
  ">>o python3 x",
  "<i python3 x",
  "<<<word python3 x",
  '>"a b" python3 x',
  ">o 2>&1 b''ash x.sh",
  "if true; then >o python3 x; fi",
]);

refuses("variable command word", [
  "$SHELL x.sh",
  "$X",
  "\${X} x",
  '"$X" x',
  "pyth\${X}on3 x",
  "ls; $X x",
  "if true; then $X x; fi",
  "! $X x",
]);

refuses("interpreter or package runner", [
  "npm test", "npx foo", "nodejs x.js", "php x.php",
  "/usr/bin/npm test", "ls; npx foo",
]);

// Text the reader cannot follow is refused, never guessed at. In each of
// these a naive quote or comment scan would lose the second command.
refuses("unreadable text", [
  "ls 'x",
  'ls "x',
  "ls \\",
  "cat <<E\n'\nE\np''ython3 x\ncat <<E\n'\nE",
  "ls $'a\\''; p''ython3 x; ls ''",
  "ls \"\${x:-\"'\"}\"; p''ython3 x; ls \"'\"",
  "(( 1 # )); p''ython3 x",
  "[[ x =~ (#) ]]; p''ython3 x",
  "[[ x =~ # ]]; p''ython3 x",
  "[[ x == @(a #) ]]; p''ython3 x",
  "ls $\\\n(python3 x)",
  "ls \${ p''ython3 x; }",
  "ls \${x:-<(pyth?n3 x)}",
]);
refuses("after an escaped or doubled dollar", [
  "ls \\$'a\\'; p''ython3 x; ls ''",
  "ls $$'a\\'; p''ython3 x; ls ''",
]);
refuses("after a comment", ["ls # it's\np''ython3 x # it's"]);

// Another agent would run outside this guard, and flynn can print the user's
// API key. Every name is listed here, not imported, so that dropping one from
// the policy fails.
const AGENT_NAMES = [
  "flynn", "claude", "codex", "opencode", "cline", "kilo", "kilocode", "cn", "continue",
  "droid", "hermes", "pi", "omp", "openclaw", "letta", "mastracode", "mcode", "minimax",
  "mimo", "qodercli", "qoder", "auggie", "acli", "rovodev", "gemini", "aider",
  "cursor-agent", "goose", "amp", "crush", "qwen", "kimi", "kiro-cli", "copilot", "grok",
  // other installed names of the same CLIs
  "opencode-v1", "opencode-v2", "hermes-agent", "hermes-acp", "kimi-cli", "kimi-legacy",
  "agy", "antigravity", "vibe", "vibe-acp", "vibe-app-server", "mistral-vibe",
  "interpreter", "interpreter-classic", "i", "wtf", "cursor", "code", "grok-build",
  "agent-host", "mcode-tools", "ccr", "agent37",
];
// Refused by prefix: these shims can load the Flynn key from the Keychain. The
// last name does not exist; it stands for a shim added later.
const HARNESS2_NAMES = [
  "harness2", "harness2-bridge", "harness2-check", "harness2-demo", "harness2-factory",
  "harness2-judge", "harness2-maintainer", "harness2-report", "harness2-setup",
  "harness2-later",
];
for (const name of [...AGENT_NAMES, ...HARNESS2_NAMES]) {
  refuses("agent CLI", [
    name,
    `/opt/x/bin/${name} hi`,
    `ls; ${name} hi`,
    `if true; then ${name} hi; fi`,
  ]);
}
refuses("agent CLI subcommand or position", [
  "flynn --version",
  "flynn auth",
  "flynn auth print-api-key | cat",
  "flynn launch claude",
  "~/.local/bin/flynn auth print-api-key",
  "./flynn auth print-api-key",
  "acli rovodev run hi",
  "ls && claude -p hi",
  "ls | codex exec hi",
  "ls\nflynn auth print-api-key",
  "! codex exec hi",
  ">o flynn auth print-api-key",
  "(claude -p hi)",
  "function f { flynn auth print-api-key; }; f",
  "cat <(flynn auth print-api-key)",
]);
// macOS file systems usually ignore case, so FLYNN starts flynn there.
refuses("command word in another case", [
  "FLYNN auth print-api-key",
  "/usr/local/bin/Claude -p hi",
  "Env flynn auth print-api-key",
  "Harness2-Factory hi",
  "BASH x.sh",
  "Python3 x",
]);
// Builtins that change what a later command word runs, programs that run the
// command they are given, and interpreters. exec, command, builtin, xargs,
// nohup and the other older names are covered in option-scope.test.mjs.
const LAUNCHER_NAMES = [
  "hash", "alias", "unalias", "shopt", "enable",
  "stdbuf", "setsid", "ionice", "taskset", "chrt", "script", "watch",
  "proxychains", "proxychains4", "strace", "ltrace", "dtruss", "gdb", "lldb",
  "valgrind", "parallel", "flock", "unbuffer", "expect", "sshpass", "su", "doas",
  "runuser", "chroot", "unshare", "nsenter", "firejail", "systemd-run",
  "launchctl", "osascript", "open", "at", "batch", "crontab", "tmux", "screen",
  "busybox", "caffeinate", "arch", "xcrun", "csh", "tcsh", "fish",
  "genv", "gnice", "gnohup", "gstdbuf", "gtimeout", "gchroot", "gsed",
  "lua", "luajit", "tclsh", "wish", "awk", "gawk", "mawk", "nawk",
];
for (const name of LAUNCHER_NAMES) {
  refuses("rebinds or launches", [`${name} x`, `/opt/x/bin/${name} x`, `ls; ${name} x`]);
}
refuses("rebinds or launches, in use", [
  "hash -p /opt/homebrew/bin/python3 p\np x",
  "shopt -s expand_aliases\nalias p=python3\np x",
  "enable -f ./x.so x",
  "stdbuf python3 x",
  "taskset 0 python3 x",
  "watch -n1 python3 x",
  "strace -f python3 x",
  "if true; then setsid python3 x; fi",
  "Open -a Terminal",
  "awk '{ print $1 }' notes.txt",
  "awk '{ \"date\" | getline d }' notes.txt",
  "ls | awk -f x.awk",
]);
refuses("versioned interpreter", [
  "perl5.34 x", "perl5.42.2 x", "ruby3.4 x", "lua5.5 x", "lua-5.5 x", "tclsh8.5 x",
  "wish8.5 x", "php8.4 x", "/usr/bin/perl5.34 x",
]);
// node, nodejs, bun and deno with a version, and the name@version form that
// version managers install, such as node@20 and python@3.12.
refuses("versioned or name@version interpreter", [
  "node20 x", "nodejs20 x", "bun1 x", "deno2 x", "node@20 x", "python@3.12 x",
  "pip@3.10 x", "perl@5.34 x", "ruby@3.4 x", "node-20 x", "python-3 x", "lua@5.4 x",
  "deno@2 x", "/usr/local/bin/node20 x", "ls; bun1 x", "Node@20 x",
]);
// The ${...@P} form: from bash 4.4 on, @P expands the value as a prompt
// string, running the command substitution in it. ${@P} is the same. The
// reader must refuse the form, not just the bare $( it no longer sees.
refuses("prompt-expansion operator @P in a parameter expansion", [
  'echo "${y@P}"',
  'echo "${@P}"',
  'read -r y <<< \'\\044\\050python3 x\\051\'; echo "${y@P}"',
  'printf %s "${x@P}\\n"',
  'cat "${y@P}"',
  'ls; echo "${y@P}"',
  'if true; then echo "${y@P}"; fi',
]);
// trap runs the command or string it is given on its signals; compgen,
// complete, mapfile and readarray each run their -C argument.
refuses("builtins that run their argument", [
  "trap 'python3 x' EXIT",
  "trap python3 EXIT",
  "trap 'python3 x' INT TERM",
  "trap -- 'python3 x' EXIT",
  "ls; trap 'python3 x' EXIT",
  "if true; then trap 'python3 x' EXIT; fi",
  "compgen -C 'python3 x'",
  "complete -C 'python3 x'",
  "compgen -C python3",
  "mapfile -C 'python3 x' -c 1 a",
  "mapfile -c 1 -C 'python3 x' a",
  "readarray -C 'python3 x' -c 1 a",
  "/opt/homebrew/bin/compgen -C 'python3 x'",
  "ls; mapfile -C 'python3 x' -c 1 a",
]);
// Runners of a package, script or REPL, the same way npx and uvx are
// refused: bunx; pnpm (dlx, exec); yarn (dlx); pipx (run); pipenv (run);
// poetry (run); tsx; ipython; and pypy3, a Python.
refuses("package runner", [
  "bunx foo", "/usr/local/bin/bunx foo", "BUNX foo", "ls; bunx foo",
  "pnpm dlx foo", "pnpm exec foo", "/opt/homebrew/bin/pnpm dlx foo", "ls; pnpm dlx foo",
  "yarn dlx foo", "yarn run foo",
  "pipx run foo", "pipx list",
  "pipenv run pytest", "PIPENV run pytest",
  "poetry run python3 x", "Poetry run python3 x",
  "tsx x.ts", "TsX x.ts",
  "ipython -c 'print(1)'",
  "pypy3 -c 'print(1)'", "/usr/bin/pypy3 x.py",
]);
// Any name that starts with flynn- is refused: Flynn's own helpers can reach the key.
// The last name does not exist; it stands for one added later.
const FLYNN_PREFIX_NAMES = ["flynn-bridge", "flynn-factory", "flynn-cli", "flynn-later"];
for (const name of FLYNN_PREFIX_NAMES) {
  refuses("flynn- prefix", [
    name,
    `/opt/x/bin/${name} hi`,
    `ls; ${name} hi`,
    `if true; then ${name} hi; fi`,
  ]);
}
refuses("flynn- prefix, other forms", ["FLYNN-CLI auth print-api-key", "./flynn-notes"]);
allows("lookups, text tools and launcher names as arguments", [
  "type python3",
  "type -p python3",
  "which python3",
  "sed -n 1,5p notes.txt",
  "sed 's/open/closed/' notes.txt",
  "cut -d: -f1 notes.txt",
  "sort notes.txt | uniq -c",
  "grep -rn open docs",
  "ls script screen",
  "cat at/batch.txt",
]);

allows("agent names that are not the command word", [
  "grep -rn flynn docs",
  "cat .claude/notes.md",
  "ls codex pi goose",
  "ls code i vibe",
  "ls harness2",
  "cat harness2/README.md",
  "git log --oneline --grep=claude",
  "find . -name 'flynn*'",
  "cat flynn-notes",
  "ls flynn-cli node20 bun1",
  "grep -rn python@3.12 docs",
]);
allows("runner names, builtin names and the @P text as arguments", [
  "grep -n bunx docs",
  "grep -rn pnpm docs",
  "cat yarn.md",
  "ls pnpm bunx tsx",
  "grep -n 'y@P' docs",
  "cat notes@p.txt",
  "echo y@P",
]);

allows("quotes, variables and separators in arguments", [
  'grep -rn "a b" docs',
  "grep -E 'foo|bar' notes.txt",
  'grep -E "a;b" notes.txt',
  "grep -n '\"key\"' notes.txt",
  "echo 'it'\\''s'",
  'echo "say \\"hi\\""',
  'cat "$F"',
  "cat \${F}",
  "ls a\\ b",
  "find . -name '*.md' -exec wc -l {} \\;",
  "git log \\\n  --oneline",
]);
allows("keywords, tests and redirections around plain commands", [
  "if [ -f x ]; then cat x; fi",
  "if [[ -f x && -f y ]]; then cat x; else ls; fi",
  "for f in *.md; do wc -l \"$f\"; done",
  "while read -r l; do echo \"$l\"; done < notes.txt",
  "! grep -q x notes.txt",
  "{ ls; cat x; } > out.txt",
  "ls > out.txt 2>&1",
  ">out.txt ls",
  "ls 2>/dev/null | head -5",
  "ls &>out.txt",
  "diff <(ls a) <(ls b)",
  "grep x <<< word",
  "ls # it's a comment",
]);

// ---- the extension: real callback through a fake Flynn extension API. ----

// A fake of the Flynn 1.9.2-flynn.1 extension API: it records registration
// order and rejects malformed registrations per the API contract —
// registerFlag takes a bare name (no leading --; the CLI stores -- flags
// prefix-stripped, cli/args.ts:293-306) and a boolean/string type
// (core/extensions/types.ts:1751-1764, 1.9.2-flynn.1).
function makeFakePi(fail = {}) {
  const calls = [];
  const handlers = new Map();
  const flags = new Map();
  const pi = {
    on(type, handler) {
      if (typeof type !== "string" || typeof handler !== "function") {
        throw new TypeError("on: expected (string, function)");
      }
      calls.push(`on:${type}`);
      if (fail.on) throw new Error("fake on() failure");
      handlers.set(type, handler);
    },
    registerFlag(name, options) {
      if (typeof name !== "string" || name === "" || name.startsWith("--")) {
        throw new TypeError("registerFlag: name must be a non-empty bare name (no leading --)");
      }
      if (!options || (options.type !== "boolean" && options.type !== "string")) {
        throw new TypeError("registerFlag: options.type must be boolean or string");
      }
      calls.push(`registerFlag:${name}`);
      if (fail.registerFlag) throw new Error("fake registerFlag() failure");
      flags.set(name, options);
    },
  };
  return { pi, calls, handlers, flags };
}

function activate() {
  const fake = makeFakePi();
  guard(fake.pi);
  return fake;
}

async function fireToolCall(fake, event) {
  const handler = fake.handlers.get("tool_call");
  assert.equal(typeof handler, "function", "the guard must register a tool_call handler");
  return handler(event);
}

test("registers the tool_call handler first and the boolean df-flynn-guard-v1 flag last", () => {
  const fake = activate();
  // Exactly two registrations, in this order: the flag (the load witness)
  // is registered last, only after the handler registration succeeded.
  assert.deepEqual(fake.calls, ["on:tool_call", "registerFlag:df-flynn-guard-v1"]);
  assert.equal(fake.handlers.size, 1);
  assert.equal(fake.flags.size, 1);
  const flag = fake.flags.get("df-flynn-guard-v1");
  assert.ok(flag, "the launcher-required flag must be registered");
  assert.equal(flag.type, "boolean");
});

test("a throwing tool_call registration propagates and registers no flag", () => {
  const fake = makeFakePi({ on: true });
  // The factory throwing is the fail-closed contract: the extension load
  // records a "Failed to load extension" runtime error and Flynn exits 1
  // before input (main.ts:912-915, 1038-42); and even if it did not, the
  // missing registration would leave the flag absent.
  assert.throws(() => guard(fake.pi), /fake on\(\) failure/);
  assert.deepEqual(fake.calls, ["on:tool_call"]);
  assert.equal(fake.handlers.size, 0);
  assert.equal(fake.flags.size, 0);
});

test("a throwing registerFlag propagates and leaves the flag unregistered", () => {
  const fake = makeFakePi({ registerFlag: true });
  assert.throws(() => guard(fake.pi), /fake registerFlag\(\) failure/);
  assert.equal(fake.handlers.size, 1);
  assert.equal(fake.flags.size, 0);
});

test("the real tool_call callback blocks refused commands with the fixed reason", async () => {
  const fake = activate();
  for (const command of ["node -v", "python3 -c 1", "curl https://example.com", "env A=1 wget http://x"]) {
    const v = await fireToolCall(fake, { type: "tool_call", toolName: "bash", input: { command } });
    assert.equal(v.block, true);
    assert.equal(v.reason, REASONS.execute);
  }
});

test("the real tool_call callback allows permitted calls", async () => {
  const fake = activate();
  assert.equal(
    await fireToolCall(fake, { type: "tool_call", toolName: "bash", input: { command: "ls -la" } }),
    undefined
  );
  for (const toolName of ALLOWED_TOOLS) {
    assert.equal(
      await fireToolCall(fake, { type: "tool_call", toolName, input: { command: "ls -la" } }),
      undefined
    );
  }
});

test("the real tool_call callback refuses unknown tools, including mcp tools", async () => {
  const fake = activate();
  for (const toolName of ["task", "eval", "web_search", "mcp__daintree__query"]) {
    const v = await fireToolCall(fake, { type: "tool_call", toolName, input: { prompt: "x" } });
    assert.equal(v.block, true);
    assert.equal(v.reason, REASONS.tool);
  }
});

test("the real tool_call callback rejects malformed or absent input (fail-closed)", async () => {
  const fake = activate();
  const refuse = async (label, event, expected) => {
    const v = await fireToolCall(fake, event);
    assert.ok(v && v.block === true, `expected a block for: ${label}`);
    assert.ok(ALL_REASONS.includes(v.reason), `reason must be one of the fixed reasons, got: ${v.reason}`);
    assert.equal(v.reason, expected);
  };
  // wrong / missing event type
  await refuse("wrong event type", { type: "tool_result", toolName: "bash", input: { command: "ls" } }, REASONS.badInput);
  await refuse("missing event type", { toolName: "bash", input: { command: "ls" } }, REASONS.badInput);
  await refuse("unrelated event", { type: "session_start" }, REASONS.badInput);
  await refuse("non-object event (string)", "tool_call", REASONS.badInput);
  await refuse("non-object event (null)", null, REASONS.badInput);
  await refuse("non-object event (undefined)", undefined, REASONS.badInput);
  // missing tool name
  await refuse("missing toolName", { type: "tool_call", input: { command: "ls" } }, REASONS.badInput);
  // non-primitive tool names (the coercion trap: String(["read"]) === "read")
  await refuse("array toolName", { type: "tool_call", toolName: ["read"], input: {} }, REASONS.badInput);
  await refuse("array toolName (bash)", { type: "tool_call", toolName: ["bash"], input: {} }, REASONS.badInput);
  await refuse("object toolName", { type: "tool_call", toolName: { toolName: "read" }, input: {} }, REASONS.badInput);
  await refuse("function toolName", { type: "tool_call", toolName: function f() {}, input: {} }, REASONS.badInput);
  // missing or malformed input for the other allowlisted tools
  for (const toolName of ALLOWED_TOOLS.filter((t) => t !== "bash")) {
    await refuse(`${toolName} missing input`, { type: "tool_call", toolName }, REASONS.badInput);
    await refuse(`${toolName} null input`, { type: "tool_call", toolName, input: null }, REASONS.badInput);
    await refuse(`${toolName} array input`, { type: "tool_call", toolName, input: [] }, REASONS.badInput);
    await refuse(`${toolName} string input`, { type: "tool_call", toolName, input: "nope" }, REASONS.badInput);
    await refuse(`${toolName} number input`, { type: "tool_call", toolName, input: 42 }, REASONS.badInput);
  }
  // bash: missing, non-object, inherited or blank command
  await refuse("bash missing input", { type: "tool_call", toolName: "bash" }, REASONS.badInput);
  await refuse("bash null input", { type: "tool_call", toolName: "bash", input: null }, REASONS.badInput);
  await refuse("bash no command", { type: "tool_call", toolName: "bash", input: {} }, REASONS.badInput);
  await refuse("bash empty array input", { type: "tool_call", toolName: "bash", input: [] }, REASONS.badInput);
  await refuse("bash array input", { type: "tool_call", toolName: "bash", input: [1, 2, 3] }, REASONS.badInput);
  await refuse("bash non-string command", { type: "tool_call", toolName: "bash", input: { command: 42 } }, REASONS.badInput);
  await refuse("bash empty command", { type: "tool_call", toolName: "bash", input: { command: "" } }, REASONS.badInput);
  await refuse("bash blank command", { type: "tool_call", toolName: "bash", input: { command: "   " } }, REASONS.badInput);
  await refuse("bash inherited command", { type: "tool_call", toolName: "bash", input: Object.create({ command: "node -v" }) }, REASONS.badInput);
});

test("event accessors that throw are refused fail-closed with the fixed reason", async () => {
  const fake = activate();
  const a = await fireToolCall(fake, {
    type: "tool_call",
    get toolName() { throw new Error("boom"); },
    input: {},
  });
  assert.equal(a.block, true);
  assert.equal(a.reason, REASONS.error);
  const b = await fireToolCall(fake, {
    type: "tool_call",
    toolName: "bash",
    get input() { throw new Error("boom"); },
  });
  assert.equal(b.block, true);
  assert.equal(b.reason, REASONS.error);
});

test("refusal reasons never echo the input", async () => {
  const fake = activate();
  const canary = "canary-do-not-echo-7f3a9c";
  const v = await fireToolCall(fake, {
    type: "tool_call",
    toolName: "bash",
    input: { command: `node -v --${canary}` },
  });
  assert.equal(v.block, true);
  assert.equal(v.reason, REASONS.execute);
  assert.ok(!v.reason.includes(canary), "the reason must not contain the command text");
});

// ---- mutation controls: deliberately weakened guards must be caught. ----
// Each mutant is a one-line weakening of the real policy source, loaded
// from a data: URL. A mutant is caught when the suite's own cases disagree
// with it: at least one refuse row flips to allow (fail-open), and the
// specific behaviour the mutation targets is wrong against the mutant.
// (The unmutated policy already agrees with every row: per-row tests above.)

const policySource = () => readFileSync(new URL("../guard/policy.mjs", import.meta.url), "utf8");

async function loadMutant(mutate, name) {
  const src = policySource();
  const next = mutate(src);
  assert.notEqual(next, src, `${name}: the mutation did not change the policy source`);
  return import("data:text/javascript;base64," + Buffer.from(next, "utf8").toString("base64"));
}

function assertMutantCaught(name, mutate, probeCommand, describe) {
  test(`mutation ${name} is caught by the suite`, async () => {
    const m = await loadMutant(mutate, name);
    const flips = rows.filter((r) => r.expect === "refuse" && m.judgeBash(r.command).allow);
    assert.ok(
      flips.length > 0,
      `${name}: every refuse row still agrees — the suite would not catch this mutant (${describe})`
    );
    assert.equal(judgeBash(probeCommand).allow, false, `${name}: the real policy must refuse the probe (${describe})`);
    assert.equal(m.judgeBash(probeCommand).allow, true, `${name}: the mutant must (wrongly) allow the probe (${describe})`);
  });
}

// M1 — the exact-word deny list is disabled.
assertMutantCaught(
  "M1: deny list disabled",
  (src) => src.replace("if (BAD_EXACT.has(base)) return true;", "if (false) return true;"),
  "node --version",
  "badFirst no longer sees the exact deny words"
);

// M7 — the agent CLI list is disabled.
assertMutantCaught(
  "M7: agent CLI list disabled",
  (src) => src.replace("if (AGENT_CLIS.has(base)) return true;", "if (false) return true;"),
  "flynn auth print-api-key",
  "a worker could print the key or start an unguarded agent"
);

// M8 — the harness2 prefix is disabled.
assertMutantCaught(
  "M8: harness2 prefix disabled",
  (src) => src.replace('if (base.startsWith("harness2")) return true;', "if (false) return true;"),
  "harness2-factory hi",
  "a worker could start a shim that loads the Flynn key"
);

// M2 — fail-closed removed: a judging error becomes an ALLOW.
test("mutation M2 (fail-closed removed) is caught by the suite", async () => {
  const m = await loadMutant(
    (src) => src.replace("return { allow: false, reason: REASONS.error };", "return { allow: true };"),
    "M2"
  );
  const thrower = { get command() { throw new Error("boom"); } };
  const real = judgeToolCall("bash", thrower);
  assert.equal(real.allow, false, "the real policy is fail-closed");
  assert.equal(real.reason, REASONS.error);
  const wrong = m.judgeToolCall("bash", thrower);
  assert.equal(wrong.allow, true, "M2 must make a judging error allow the call");
});

// M3 — the strict tool allowlist is removed (everything allowed).
test("mutation M3 (allowlist removed) is caught by the suite", async () => {
  const m = await loadMutant(
    (src) =>
      src.replace("if (ALLOWED_TOOLS.includes(toolName)) return { allow: true };", "return { allow: true };"),
    "M3"
  );
  const real = judgeToolCall("mcp__daintree__query", {});
  assert.equal(real.allow, false, "the real policy refuses unknown tools");
  assert.equal(real.reason, REASONS.tool);
  const wrong = m.judgeToolCall("mcp__daintree__query", {});
  assert.equal(wrong.allow, true, "M3 must (wrongly) allow unknown tools");
});

// M4 — disable wrapper handling.
assertMutantCaught(
  "M4: wrapper handling disabled",
  (src) => src.replace("if (WRAPPERS.has(w)) {", "if (false && WRAPPERS.has(w)) {"),
  "sudo pip install x",
  "unsupported wrapper goes unrecognized"
);

// M6 — disable the leading-environment-assignment check.
assertMutantCaught(
  "M6: leading-assignment check disabled",
  (src) => src.replace('if (words[0].includes("=")) {', 'if (false && words[0].includes("=")) {'),
  "DEMO=ok ls",
  "a leading environment assignment goes unchecked"
);
