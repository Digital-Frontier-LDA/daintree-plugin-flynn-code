"use strict";
//
// Offline conformance tests for the standalone Flynn Code Daintree plugin.
// Run: node --test test/plugin.test.js
//
// Node built-ins only (node:test, node:assert/strict, node:crypto, node:fs,
// node:path). CommonJS; no npm install, no network, no external tools, no
// package.json "type" field, so it runs as-is on an isolated Linux host with
// any modern Node. Nothing here runs Daintree or the flynn CLI, and nothing
// claims a live session or that the plugin is ready for use.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(p, "utf8");
const sha256 = (data) => crypto.createHash("sha256").update(data).digest("hex");

// The pinned immutable source commit. Its root LICENSE has LICENSE_AT_SOURCE;
// ours is that file plus one Digital Frontier copyright line.
const PROVENANCE_COMMIT = "c1d6419f7b1d29228611e473b52e76efd1288310";
// The icon is pinned to its own bytes: the F strokes of OpenMix 000f695f1
// dashboard/src/app/icon.svg, without the tile (see EVIDENCE.md).
const ICON_SHA = "c2097f6b70f887f633f3e1dfdd592fa82f3fb3fcdee3958c642b0669d0df4fb4";
const LICENSE_AT_SOURCE = "4780a6e9d4b2213784027092b8f305d49059728495fab1ddb93f3c6fb8b283c7";
const OUR_COPYRIGHT = "Copyright (c) 2026 Digital Frontier\n";

const manifest = JSON.parse(read(path.join(ROOT, "plugin.json")));
const agent = manifest.contributes.agents[0];
const fixture = JSON.parse(read(path.join(ROOT, "fixtures/detection-v1.json")));
// Reviewed literal copy of this manifest's exact single primary pattern,
// carrying Daintree's "im" flags; the patterns array names it for the
// fixture loops, and the manifest strings themselves are never compiled here.
const primaryPattern = /^── [⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏] Working(?: \([^()\s]+ to interrupt\))? ─+$/im;
const patterns = [primaryPattern];

// Named assertion helper: exact ordered identity between a declared
// primaryPatterns array and the reviewed literal — every declared pattern
// equals the literal's .source, in order, with the literal's flags exactly "im".
const assertPatternsIdentical = (declared, literal) => {
  assert.equal(literal.flags, "im", "literal flags must be exactly im");
  assert.deepEqual(declared, [literal.source], "declared primaryPatterns must equal the literal's source, in order");
};

test("manifest: identity, schema pin, engine floor, capability", () => {
  assert.equal(manifest.name, "digitalfrontier.flynn");
  assert.equal(manifest.displayName, "Flynn Code");
  assert.equal(manifest.category, "ai");
  assert.equal(manifest.tagline, "Run Flynn Code in Daintree.");
  assert.match(manifest.description, /Registers Flynn Code as a Daintree agent/);
  assert.equal(manifest.$schema,
    "https://raw.githubusercontent.com/daintreehq/daintree/19d3394aeca1f4ed764d5ac771f38419fbf88b1f/schemas/plugin.schema.json");
  assert.equal(manifest.engines.daintree, ">=0.55.0");
  assert.deepEqual([manifest.authors, manifest.capabilities], [[{ name: "Digital Frontier" }], ["agent:register"]]);
});

test("command: bare command, metadata, args", () => {
  assert.equal(agent.id, "flynn");
  assert.equal(agent.name, "Flynn Code");
  assert.equal(agent.command, "flynn");
  assert.deepEqual(agent.args, ["--tui-mode", "regular"]);
  assert.equal(agent.color, "#767676");
  assert.equal(agent.supportsContextInjection, true);
  assert.equal(agent.packages.npm, "@digitalfrontier/flynn-code");
  assert.deepEqual(agent.nativePaths, ["~/.local/bin/flynn", "%USERPROFILE%\\.local\\bin\\flynn.exe"]);
  assert.deepEqual(agent.executableNames, ["flynn"]);
});

test("prompt: exact interactive and headless forms", () => {
  assert.deepEqual(agent.initialPromptForm.interactive, { args: ["-msg", "{prompt}"] });
  assert.deepEqual(agent.initialPromptForm.headless, {
    args: ["--print", "-msg", "{prompt}"],
    caveat: "exits-after-reply",
  });
  assert.deepEqual(agent.launchMcp, { format: "pi-mcp-extension" });
});

test("resume: session-id kind, create-if-missing resume, assignment and latest forms", () => {
  assert.equal(agent.resume.kind, "session-id");
  // Same flag as the assignment: --session exits 1 for a pane that never saved a session.
  assert.deepEqual(agent.resume.args, ["--session-id", "{sessionId}"]);
  assert.deepEqual(agent.resume.assignSessionIdArgs, ["--session-id", "{sessionId}"]);
  assert.deepEqual(agent.resume.resumeLatestArgs, ["--continue"]);
});

test("detection: every fixture positive matches its cited pattern and no other", () => {
  assert.deepEqual([fixture.provenance.commit, agent.detection.scanLineCount], [PROVENANCE_COMMIT, 10]);
  assert.ok(fixture.positives.length >= 2, "fixture needs at least two positives");
  assert.ok(fixture.negatives.length >= 6, "fixture needs at least six negatives");
  for (const p of fixture.positives) {
    assert.ok(p.citations.length >= 1, "positive needs a source citation");
    assert.ok(patterns[p.pattern].test(p.line), `no match: ${p.line}`);
    patterns.forEach((re, i) => {
      if (i !== p.pattern) assert.ok(!re.test(p.line), `wrong pattern ${i}: ${p.line}`);
    });
  }
});

test("detection: negatives never match — drafts, bare spinners, idle lines", () => {
  for (const n of fixture.negatives) {
    for (const i of patterns.keys()) assert.ok(!patterns[i].test(n.line), `false positive ${i}: ${n.line}`);
  }
});

test("detection: declared primaryPatterns are exactly the reviewed literal", () => {
  assertPatternsIdentical(agent.detection.primaryPatterns, primaryPattern);
  assert.throws(() => assertPatternsIdentical(["^OtherFixture$"], primaryPattern),
    "a changed anchored string must be rejected");
  assert.throws(() => assertPatternsIdentical([primaryPattern.source, "^OtherFixture$"], primaryPattern),
    "a second unexpected pattern must be rejected");
});

test("detection regression: host multiline last-N-lines mode (ANSI stripped)", () => {
  const WINDOW = agent.detection.scanLineCount;
  assert.ok(Number.isInteger(WINDOW) && WINDOW >= 1, "scanLineCount must be a positive integer");

  // The host does not match line-by-line: it takes the last scanLineCount lines,
  // joins them with newlines, strips ANSI (color, cursor, title) from the whole
  // window, and calls each /im pattern once on that entire string. `detects`
  // models that; `matchesAny`/`countMatches` are the per-line individual checks.
  // This is a conformance model, not a live run.
  const stripAnsi = (s) =>
    s
      .replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, "")
      .replace(/\x1b\][^\x07]*(?:\x07|$)/g, "");
  const matchesAny = (line) => patterns.some((re) => re.test(line));
  const countMatches = (lines) => lines.filter((l) => matchesAny(stripAnsi(l))).length;
  const detects = (lines) => matchesAny(stripAnsi(lines.slice(-WINDOW).join("\n")));

  // A complete status border line, colored as the host would, then stripped.
  const plainStatus = "── ⠴ Working (ctrl+c to interrupt) " + "─".repeat(20);
  const coloredStatus = "\x1b[38;5;208m" + plainStatus + "\x1b[0m";
  assert.equal(stripAnsi(coloredStatus), plainStatus, "ANSI stripping restores the plain line");
  assert.ok(matchesAny(stripAnsi(coloredStatus)), "the stripped full status line matches a pattern");

  // A wrapped partial line must never match: the terminal wraps a status line wider
  // than the viewport into several physical lines; each is a partial line and none
  // of them is the anchored border, so none may match.
  const wrapAt = 16;
  const physical = [];
  for (let i = 0; i < plainStatus.length; i += wrapAt) physical.push(plainStatus.slice(i, i + wrapAt));
  assert.ok(physical.length > 1, "the wide status line wraps into multiple physical lines");
  for (const frag of physical) {
    assert.ok(!matchesAny(frag), `wrapped partial line must never match: ${JSON.stringify(frag)}`);
  }
  assert.equal(countMatches(physical), 0, "no wrapped partial line matches (counted dynamically)");

  // A scrolled-off full line beyond the window must not match: the host inspects only
  // the last scanLineCount lines, so a full status line that has scrolled above that
  // window is not counted even though the same line matches while in the window.
  const buffer = [plainStatus];
  for (let i = 1; i <= WINDOW + 3; i++) buffer.push(`output line ${i}`);
  assert.ok(buffer.length > WINDOW, "the buffer holds more lines than the window");

  const window = buffer.slice(-WINDOW);
  const beyond = buffer.slice(0, buffer.length - WINDOW);
  assert.equal(window.length, WINDOW, "the window holds exactly scanLineCount samples");
  assert.equal(beyond.length, buffer.length - WINDOW, "samples beyond the window are derived, not hard-coded");
  assert.ok(beyond.includes(plainStatus), "the full status line has scrolled above the window");
  assert.equal(countMatches(window), 0, "scrolled-off full line beyond the window does not match");

  const buffer2 = [];
  for (let i = 1; i <= WINDOW + 3; i++) buffer2.push(`output line ${i}`);
  buffer2.push(plainStatus);
  const window2 = buffer2.slice(-WINDOW);
  assert.ok(window2.includes(plainStatus), "the same full status line is now inside the window");
  assert.equal(countMatches(window2), 1, "the full status line within the window matches (counted dynamically)");

  // Whole-window host model: each /im pattern runs once on the joined,
  // ANSI-stripped last-N window, not per line.
  assert.ok(!detects(physical), "no wrapped partial line matches the whole window");
  assert.ok(!detects(buffer), "a full line scrolled off beyond the window does not match");
  assert.ok(detects(buffer2), "the full status line inside the window matches");
  assert.ok(detects(["before", coloredStatus, "after"]), "a colored status line between other lines is detected");
  // A single status line broken by a row break inside its key "ctrl+c" spans two
  // rows; neither row is the anchored border, so the window does not match.
  const splitKey = [plainStatus.slice(0, 16), plainStatus.slice(16)];
  assert.ok(!detects(splitKey), "a status line split inside its key across two rows does not match");
});

test("manifest: ungrounded fields and claims stay absent", () => {
  for (const key of ["inputLine", "bootCompletePatterns", "promptPatterns", "promptConfidence",
    "completionPatterns", "completionConfidence", "sessionIdPattern", "quitCommand"]) {
    assert.equal(agent[key], undefined, `agent.${key}`);
    assert.equal(agent.resume[key], undefined, `resume.${key}`);
  }
  assert.ok(!/(inputLine|sessionIdPattern|quitCommand|bootCompletePatterns|promptPatterns|completionPatterns)/.test(read(path.join(ROOT, "plugin.json"))));
});

test("payload: icon matches its pinned bytes, LICENSE adds only our copyright line to source at " + PROVENANCE_COMMIT, () => {
  assert.equal(agent.iconId, "./icons/flynn.svg");
  assert.match(read(path.join(ROOT, agent.iconId)), /^<svg[\s>]/);
  assert.equal(sha256(fs.readFileSync(path.join(ROOT, agent.iconId))), ICON_SHA, "icon");
  const license = read(path.join(ROOT, "LICENSE"));
  assert.equal(license.split(OUR_COPYRIGHT).length, 2, "one Digital Frontier copyright line");
  assert.ok(license.includes("Copyright (c) 2026 Earendil Inc.\n" + OUR_COPYRIGHT), "Earendil's notice comes first");
  assert.equal(sha256(license.replace(OUR_COPYRIGHT, "")), LICENSE_AT_SOURCE, "LICENSE");
  const skill = manifest.contributes.skills[0];
  assert.equal(skill.id, "operating-flynn");
  assert.equal(skill.path, "./skills/operating-flynn.md");
  assert.deepEqual(skill.triggers, ["flynn", "flynn code", "flynn agent", "run flynn"]);
  const body = read(path.join(ROOT, skill.path));
  assert.match(body, /^---\n.*\n---\n/s, "skill must carry frontmatter");
  assert.match(body, /^description: .+$/m);
});

test("tree: required paths exist", () => {
  for (const f of [
    ".gitignore", "LICENSE", "README.md", "icons/flynn.svg", "package.json",
    "plugin.json", "skills/operating-flynn.md", "fixtures/detection-v1.json",
    "test/plugin.test.js", "test/launch-flags.test.js",
  ]) assert.ok(fs.existsSync(path.join(ROOT, f)), `missing ${f}`);
});

test(".dntrignore: ships nothing by default and allows only the five anchored files", () => {
  const rules = read(path.join(ROOT, ".dntrignore")).split("\n").filter((l) => l && !l.startsWith("#"));
  assert.equal(rules[0], "*", "the default comes first");
  // An unanchored rule matches at any depth and a wildcard matches extra
  // files, so each allow rule is one exact path from the root.
  assert.deepEqual(rules.filter((l) => l.startsWith("!")), [
    "!/plugin.json", "!/LICENSE", "!/README.md",
    "!/icons/", "!/icons/flynn.svg", "!/skills/", "!/skills/operating-flynn.md",
  ]);
});

test("README: the catalog install steps say they apply after the release", () => {
  const install = read(path.join(ROOT, "README.md")).split("## Install\n")[1].split("\n## ")[0];
  assert.match(install.split("\n1. ")[0], new RegExp(`after the v${manifest.version.replaceAll(".", "\\.")} release`));
});
