// hook-parity.test.mjs — parity of the fleet no-interpreter hook against
// guard/policy.mjs. Isolated Linux, heavy only: the hook path arrives solely
// as P8_HOOK (absolute, regular file, digest-pinned); the cases file is
// digest-pinned. Only the verified hook source is executed, with its fixed
// interpreter and environment; no fixture or case row is ever executed,
// interpolated, or printed as a command, and the only environment value used
// is the jq directory described below; failure messages are fixed strings.
// No skip: anything that cannot pass fails.
// The hook needs jq and sets its own PATH, so a jq outside that PATH is never
// found. P8_JQ (absolute path of an executable file named jq) names the jq to
// use; without it the first jq on PATH is used. After the digest check, that
// jq's directory goes first in the PATH line of the in-memory hook text and in
// the hook's environment. Nothing else in the hook changes. No jq is a failure.
//   P8_HOOK=/abs/path/no-interpreter-hook.sh P8_JQ=/abs/path/jq \
//     node --test test/hook-parity.test.mjs

import test from 'node:test';
import assert from 'node:assert/strict';
import { accessSync, constants, lstatSync, realpathSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { judgeBash } from '../guard/policy.mjs';

const HOOK_SHA = '1da32ec5c893559aff1fd3f675bc6f20ec3684c24d5ac9a362a503c3e943e099';
const CASES_SHA = 'ddbc49c9fb66e7a9931e35ca93002b37a235fb4092a51d6491e51ac7bcf1e4de';
const CASES = fileURLToPath(new URL('../guard/cases.tsv', import.meta.url));
const MAX = 128 * 1024;
const BAD = () => new Error('cases: malformed row');

const sha = (b) => createHash('sha256').update(b).digest('hex');

// Regular file (not a symlink, not via symlinked path components),
// under 128 KiB, digest-pinned; fs errors are caught and yield null.
function loadPinned(p, expected) {
  try {
    if (typeof p !== 'string' || !p.startsWith('/')) return null;
    const st = lstatSync(p);
    if (!st.isFile() || st.size >= MAX || realpathSync(p) !== p) return null;
    const b = readFileSync(p);
    return b.length < MAX && sha(b) === expected ? b.toString('utf8') : null;
  } catch {
    return null;
  }
}

// The jq the hook will run: P8_JQ if set, else the first jq on PATH.
function findJq(env) {
  const usable = (p) => {
    try {
      accessSync(p, constants.X_OK);
      return statSync(p).isFile();
    } catch {
      return false;
    }
  };
  if (env.P8_JQ !== undefined) {
    assert.ok(path.isAbsolute(env.P8_JQ) && path.basename(env.P8_JQ) === 'jq' && usable(env.P8_JQ),
      'P8_JQ must be the absolute path of an executable file named jq');
    return env.P8_JQ;
  }
  const found = (env.PATH ?? '').split(path.delimiter).filter((d) => path.isAbsolute(d))
    .map((d) => path.join(d, 'jq')).find(usable);
  assert.ok(found, 'no jq found: set P8_JQ to its absolute path or put jq on PATH');
  return found;
}

// Puts jqDir first in the hook's single PATH line. The directory becomes shell
// text, so only plain path characters are accepted.
function withJqFirst(hookText, jqDir) {
  assert.match(jqDir, /^\/[A-Za-z0-9._+/-]*$/, 'jq directory has characters that are unsafe in the hook PATH');
  const line = /^PATH=(\/.*)$/gm;
  assert.equal([...hookText.matchAll(line)].length, 1, 'hook must set PATH on exactly one line');
  return hookText.replace(line, (_, dirs) => `PATH=${jqDir}:${dirs}`);
}

// expect \t source \t command; '#' and blank lines are format; every other
// line must be a complete row, else a fixed error is thrown — never skipped.
// The two-character sequence backslash-n decodes to a newline, nothing else.
function parseCases(text) {
  const rows = [];
  for (const line of text.split('\n')) {
    if (line === '' || line.startsWith('#')) continue;
    const f = line.split('\t');
    const ok = f.length === 3 && (f[0] === 'allow' || f[0] === 'refuse')
      && (f[1] === 'hook' || f[1] === 'both' || f[1] === 'guard') && f[2] !== '';
    if (!ok) throw BAD();
    rows.push({ want: f[0] === 'allow', src: f[1], cmd: f[2].split('\\n').join('\n') });
  }
  return rows;
}

// Production-shaped hook call: fixed interpreter and environment, the JSON
// envelope on stdin only; a row's command enters only as JSON, never shell.
function runHook(hookText, jqDir, command) {
  const res = spawnSync('/bin/bash', ['--noprofile', '--norc', '-c', hookText], {
    input: JSON.stringify({ tool_name: 'Bash', tool_input: { command } }),
    env: { PATH: `${jqDir}:/usr/bin:/bin`, LC_ALL: 'C' },
    timeout: 3000, maxBuffer: 16384, shell: false,
  });
  assert.ok(res.error == null, 'hook spawn failed');
  assert.ok(res.signal === null, 'hook exited by signal');
  return res.status;
}

test('judgeBash parser negatives', () => {
  assert.equal(judgeBash(undefined).allow, false, 'non-string refused');
  assert.equal(judgeBash(null).allow, false, 'null refused');
  assert.equal(judgeBash(1).allow, false, 'number refused');
  assert.equal(judgeBash('').allow, true, 'empty allowed');
});

test('parseCases rejects malformed rows', () => {
  const bad = (s) => assert.throws(() => parseCases(s), { message: 'cases: malformed row' });
  bad('allow\thook');      // wrong column count
  bad('maybe\thook\tls');  // unknown verdict tag
  bad('allow\tfoo\tls');   // unknown source tag
  bad('allow\thook\t');    // empty command
});

test('hook and guard agree on every row', () => {
  assert.equal(process.platform, 'linux', 'isolated linux only');
  const pinnedHook = loadPinned(process.env.P8_HOOK, HOOK_SHA);
  assert.ok(pinnedHook, 'hook missing, not regular, or digest mismatch');
  const jqDir = path.dirname(findJq(process.env));
  const hookText = withJqFirst(pinnedHook, jqDir);
  const casesText = loadPinned(CASES, CASES_SHA);
  assert.ok(casesText, 'cases digest mismatch');
  const rows = parseCases(casesText);
  assert.equal(rows.length, 120, 'row count');
  assert.deepEqual(
    [rows.filter((r) => r.src === 'hook').length, rows.filter((r) => r.src === 'both').length,
     rows.filter((r) => r.src === 'guard').length],
    [28, 23, 69], 'row split');
  assert.equal(rows.filter((r) => r.cmd.includes('\n')).length, 2, 'newline decode');
  let allow = 0;
  let refuse = 0;
  for (const r of rows) {
    const hookAllow = r.src === 'guard' ? true : r.want; // guard rows: the hook allows them
    assert.equal(judgeBash(r.cmd).allow, r.want, 'guard verdict');
    const rc = runHook(hookText, jqDir, r.cmd);
    const got = rc === 0 ? true : rc === 2 ? false : null;
    assert.ok(got !== null, 'hook exit must be 0 or 2');
    assert.equal(got, hookAllow, 'hook verdict');
    if (got) allow += 1; else refuse += 1;
  }
  assert.ok(allow > 0 && refuse > 0, 'verdicts non-trivial');
});
