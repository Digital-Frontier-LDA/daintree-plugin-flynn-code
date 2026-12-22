// Worker guard policy — plain ES module, no dependencies.
//
// Parity contract: every row of guard/cases.tsv, digest-pinned in the
// test suite. The fixture is inert data: it pins the verdicts of this
// prefilter and nothing more.
//
// It is a prefilter, not a sandbox: it judges which command each segment
// starts, never what that command then does with its arguments.
//
// Every command is judged twice, and one refusal is enough:
//   1. judgeWords on the text with its quotes flattened to spaces and cut
//      at every separator. This also sees commands written inside quotes.
//   2. commandWords, a small reader of bash syntax that finds the word the
//      shell would run in each segment: past shell keywords (if, then, do,
//      !, ...) and past leading redirections. That word must be plain text.
//      A quote, a backslash, a variable, a glob or a brace in it is
//      refused, because the shell would run something other than what is
//      written. A ${...@P} in it is refused too: from bash 4.4 on, @P
//      expands the value as a prompt string and runs command substitution.
//      Text the reader cannot follow is refused, never guessed at.
//
// A command word is refused when it contains = (a leading environment
// assignment changes the execution context), or is an interpreter, a
// package or test runner, heavy, or a *-tests.sh / *_test.sh / *.py script.
// The list also covers the worker settings' deny words (python, python3,
// pytest, uv run, uv, pip, pip3, heavy, heavy-pool, shellcheck).
//
// It is also refused when it is flynn, with any subcommand, another agent CLI
// (AGENT_CLIS), or a name that starts with harness2: flynn can print the
// user's API key, harness2 shims can load it from the Keychain, and an agent
// CLI can start an agent that this guard does not see.
//
// Names are compared in lower case: macOS file systems usually ignore case,
// so FLYNN starts flynn there.
//
// Addition beyond the fixture: curl and wget are refused, always — no
// host allowlist exists yet.
//
// Wrapper words are unsupported by default. A segment whose first word
// is a recognized wrapper — the bare name, or a path-qualified one such
// as /usr/bin/env, including source, dot and eval — is refused with the
// execute reason; a path-qualified wrapper takes no exception. The one
// exception is SYNTAX_CHECK below, matched on the whole raw command before
// quotes are flattened: bash or sh, exactly one of -n, -nx or -xn, and one
// ordinary, non-option, static filename. Such a call asks the shell to
// parse that one file. Quotes, metacharacters, a second segment, a nested
// or other shell, any other or extra option and more than one file word
// all miss the exception and are refused by default.
//
// Tools: judged by name; only ALLOWED_TOOLS below are allowed, every
// other tool name (MCP, custom, extension tools) is refused.
// Fail-closed: a missing or non-string tool name, an input that is
// null, an array, or not an object, and an inherited, non-string or
// blank bash command are refused; judgeToolCall turns any thrown error
// into a refusal.
//
// Refusal reasons are the four FIXED, bounded strings in REASONS: they
// never embed the command, the input, a tool name, or an error message.

export const ALLOWED_TOOLS = Object.freeze(["bash", "read", "edit", "write", "grep", "find"]);

export const REASONS = Object.freeze({
  // An execution rule (interpreter, test runner, heavy, a network fetch:
  // curl/wget, or an agent CLI) or an unsupported wrapper blocked this command.
  execute:
    "REFUSED by the Flynn worker guard: an execution rule or unsupported wrapper blocked this command. Workers do static checks only; the PA runs suites on heavy.",
  // The tool call is malformed: a missing or non-string name, an input
  // that is null, an array, or not an object, or an inherited,
  // non-string or blank bash command.
  badInput: "REFUSED by the Flynn worker guard: missing or malformed input",
  // The tool name is not in ALLOWED_TOOLS.
  tool: "REFUSED by the Flynn worker guard: this tool is not allowed for workers",
  // Judging or handling threw; fail closed. Never carries the error text.
  error: "REFUSED by the Flynn worker guard (error; fail-closed)",
});

// Recognized wrapper basenames: an unrecognized first word is not a
// wrapper — it stays for the ordinary first-word judge below.
const WRAPPERS = new Set([
  "bash", "sh", "zsh", "dash", "ksh", "env", "exec", "xargs", "nohup",
  "time", "command", "builtin", "source", ".", "eval", "sudo", "nice", "timeout",
  "export", "unset", "set", "declare", "typeset", "local", "readonly",
  "coproc",
  // These builtins run the command or string they are given: trap CMD, and
  // compgen, complete, mapfile and readarray each with their -C form.
  "trap", "compgen", "complete", "mapfile", "readarray",
  // These change what a later command word runs: hash -p FILE p, then p.
  "hash", "alias", "unalias", "shopt", "enable",
  // More shells.
  "csh", "tcsh", "fish", "busybox",
  // Programs that run the command, script or app they are given.
  "stdbuf", "setsid", "ionice", "taskset", "chrt", "script", "watch",
  "proxychains", "proxychains4", "strace", "ltrace", "dtruss", "gdb", "lldb",
  "valgrind", "parallel", "flock", "unbuffer", "expect", "sshpass", "su", "doas",
  "runuser", "chroot", "unshare", "nsenter", "firejail", "systemd-run",
  "launchctl", "osascript", "open", "at", "batch", "crontab", "tmux", "screen",
  "caffeinate", "arch", "xcrun",
  // GNU tools under the names Homebrew gives them.
  "genv", "gnice", "gnohup", "gstdbuf", "gtimeout", "gchroot",
]);
// The syntax-check exemption (above): three literal tokens and nothing
// else. The filename is one word of plain path characters, not starting
// with a dash — nothing the shell would unquote, expand or glob, so these
// are the exact words the shell receives.
const SYNTAX_CHECK = /^(?:bash|sh)[ \t]+-(?:n|nx|xn)[ \t]+[A-Za-z0-9._\/][A-Za-z0-9._\/-]*$/;

// First-word refusal list; curl and wget are the guard-only addition.
// python[0-9]* and pip[0-9]* are glob shapes: the base word, a digit,
// then anything.
const BAD_EXACT = new Set([
  "python", "pytest", "py.test", "pip", "uv", "uvx",
  "heavy", "heavy-pool", "shellcheck", "unittest",
  "node", "nodejs", "npm", "npx", "php", "ruby", "perl", "deno", "bun",
  // Runners of a package, script or REPL, the same way npx and uvx are
  // handled: bunx, the dlx and exec forms of the managers, tsx and
  // ipython the script or REPL form, and pypy3 a Python.
  "bunx", "pnpm", "yarn", "pipx", "pipenv", "poetry", "tsx", "ipython", "pypy3",
  "curl", "wget",
  "lua", "luajit", "tclsh", "wish",
  // awk runs commands with system(), pipes and getline. GNU sed does with its
  // e command; plain sed stays allowed (see guard/README.md).
  "awk", "gawk", "mawk", "nawk", "gsed",
]);
// Versioned names, such as perl5.34, lua-5.5, node20, and the name@version
// form, such as node@20 and python@3.12.
const VERSIONED = /^(?:perl|ruby|lua|luajit|tclsh|wish|php|node|nodejs|bun|deno|python|pip)[-@]?\d/;

// Agent CLIs, by the names their packages install. "continue" is also a shell
// builtin; it is refused too, so a loop in a worker command cannot use it.
// Cursor installs one launcher as cursor, code and grok-build. i and wtf are
// Open Interpreter, agent-host is the file behind grok, and ccr starts claude.
const AGENT_CLIS = new Set([
  "flynn", "claude", "codex", "opencode", "opencode-v1", "opencode-v2",
  "cline", "kilo", "kilocode", "cn", "continue", "droid",
  "hermes", "hermes-agent", "hermes-acp", "pi", "omp", "openclaw", "letta",
  "mastracode", "mcode", "minimax", "mimo", "qodercli", "qoder", "auggie",
  "acli", "rovodev", "gemini", "aider", "cursor-agent", "goose", "amp",
  "crush", "qwen", "kimi", "kimi-cli", "kimi-legacy", "kiro-cli", "copilot",
  "grok", "agent-host", "agy", "antigravity", "vibe", "vibe-acp",
  "vibe-app-server", "mistral-vibe", "interpreter", "interpreter-classic",
  "i", "wtf", "cursor", "code", "grok-build", "mcode-tools", "ccr",
  "agent37",
]);

// base is in lower case.
function badFirst(base) {
  if (BAD_EXACT.has(base)) return true;
  if (VERSIONED.test(base)) return true;
  if (AGENT_CLIS.has(base)) return true;
  // flynn-bridge, flynn-cli and any other flynn-* name.
  if (base.startsWith("flynn-")) return true;
  // harness2 and its harness2-* shims can load the Flynn key from the Keychain.
  if (base.startsWith("harness2")) return true;
  if (base.startsWith("python") && base.length > 6 && /^\d/.test(base.charAt(6))) return true;
  if (base.startsWith("pip") && base.length > 3 && /^\d/.test(base.charAt(3))) return true;
  if (base.endsWith("-tests.sh") || base.endsWith("_test.sh") || base.endsWith(".py")) return true;
  return false;
}

// Judges one segment by its first word: true means refuse.
function judgeWords(words) {
  // A first word containing = is refused outright — a leading environment
  // assignment changes the execution context, so none is ever skipped.
  if (words[0].includes("=")) {
    return true;
  }
  const first = words[0];
  const w = first.slice(first.lastIndexOf("/") + 1).toLowerCase(); // basename
  if (WRAPPERS.has(w)) {
    return true; // wrapper: unsupported, bare or path-qualified
  }
  return badFirst(w);
}

// Shell words that are followed by another command word. time and coproc
// are not here: they are wrappers, refused whatever follows.
const KEYWORDS = new Set([
  "if", "then", "elif", "else", "fi", "while", "until", "do", "done", "esac", "!", "{", "}",
]);
// Words that put a command next even in the middle of a segment, as in
// `function f { cmd`, `if [[ x ]] then cmd` and `for f do cmd`.
const REOPENS = new Set(["{", "}", "]]"]);
const LOOP_HEADS = new Set(["for", "select", "case"]);
// Text the shell runs exactly as written. = is let through to judgeWords.
const PLAIN = /^(?:\[\[?|[A-Za-z0-9_.\/+:@%,~=-]+)$/;
const REDIRECT = /&>>|&>|<<<|<>|<&|>>|>&|>\||<|>/y;

// Returns the words of one segment that the shell would look up as commands.
function commandWordsOf(words) {
  const found = [];
  let atCommand = true;
  let head = "";
  for (const word of words) {
    if (atCommand) {
      if (KEYWORDS.has(word)) continue;
      found.push(word);
      head = word;
      atCommand = false;
    } else if (REOPENS.has(word) || (LOOP_HEADS.has(head) && (word === "do" || word === "esac"))) {
      atCommand = true;
    }
  }
  return found;
}

// Reads the raw command as bash would split it. Returns every command word,
// as written, or null when the text is not something this reader follows.
// The caller has already refused backticks and $( in any form.
function commandWords(text) {
  const found = [];
  let words = [];
  let word = "";
  let isTarget = false; // the next word is a redirection target
  let i = 0;

  const endWord = () => {
    if (word === "") return;
    if (isTarget) isTarget = false;
    else words.push(word);
    word = "";
  };
  const endSegment = () => {
    endWord();
    isTarget = false;
    found.push(...commandWordsOf(words));
    words = [];
  };
  // Takes a $ at i, and a whole ${...}; false when it cannot be followed.
  // $$ is one parameter, so the second $ never starts a $'...'.
  const takeDollar = () => {
    const next = text[i + 1];
    if (next === "[" || next === "\\") return false; // old arithmetic; a joined line
    if (next !== "{") {
      const n = next === "$" ? 2 : 1;
      word += text.slice(i, i + n);
      i += n;
      return true;
    }
    // A plain ${...} only: no quote, nesting, parenthesis or newline inside,
    // and not the command forms ${ cmd; } and ${|cmd; }. The ${...@P} form
    // is refused too: from bash 4.4 on, it expands the value as a prompt
    // string, which runs command substitution.
    const m = /^\$\{[A-Za-z0-9_#!@*?$-][^}"'\\\n{(]*\}/.exec(text.slice(i));
    if (m === null) return false;
    if (m[0].includes("@P")) return false;
    word += m[0];
    i += m[0].length;
    return true;
  };

  while (i < text.length) {
    const c = text[i];
    if (c === "\\") {
      if (i + 1 >= text.length) return null;
      if (text[i + 1] !== "\n") word += text.slice(i, i + 2); // else: joined lines
      i += 2;
    } else if (c === "'" || (c === "$" && text[i + 1] === "'")) {
      // In $'...' a backslash escapes the next character, a quote included.
      const ansi = c === "$";
      let end = i + (ansi ? 2 : 1);
      while (end < text.length && text[end] !== "'") end += ansi && text[end] === "\\" ? 2 : 1;
      if (end >= text.length) return null;
      word += text.slice(i, end + 1);
      i = end + 1;
    } else if (c === '"') {
      word += c;
      i += 1;
      while (i < text.length && text[i] !== '"') {
        if (text[i] === "$") {
          if (!takeDollar()) return null;
        } else {
          const n = text[i] === "\\" ? 2 : 1;
          word += text.slice(i, i + n);
          i += n;
        }
      }
      if (i >= text.length) return null;
      word += '"';
      i += 1;
    } else if (c === "$") {
      if (!takeDollar()) return null;
    } else if (c === " " || c === "\t") {
      endWord();
      i += 1;
    } else if (c === "#" && word === "") {
      if (words.includes("=~")) return null; // may be a pattern, not a comment
      while (i < text.length && text[i] !== "\n") i += 1;
    } else if (c === "<" || c === ">" || (c === "&" && text[i + 1] === ">")) {
      const rest = text.slice(i, i + 3);
      if (rest[1] === "\\") return null; // an operator split over two lines
      if (rest.startsWith("<<") && rest !== "<<<") return null; // here-document
      if (rest[1] === "(") {
        // <(cmd) or >(cmd): a command of its own.
        if (rest[2] === "(" || rest[2] === "#") return null;
        endSegment();
        i += 2;
        continue;
      }
      if (/^[0-9]+$/.test(word)) word = ""; // a file descriptor, as in 2>
      endWord();
      REDIRECT.lastIndex = i;
      i += REDIRECT.exec(text)[0].length;
      isTarget = true;
    } else if (c === "(") {
      // Arithmetic, extended globs and regex groups have quoting and comment
      // rules of their own.
      if (/[(#\\]/.test(text[i + 1] ?? "") || /[?*+@!]$/.test(word)) return null;
      if (words.includes("=~")) return null;
      endSegment();
      i += 1;
    } else if (c === "\n" || c === ";" || c === "|" || c === "&" || c === ")") {
      endSegment();
      i += 1;
    } else {
      word += c;
      i += 1;
    }
  }
  endSegment();
  return found;
}

// The string-level judge. judgeBash("") allows: an empty string executes
// nothing. The TOOL level (judgeToolCall) is stricter for bash: the
// command must be an own, non-blank (after trim) string.
export function judgeBash(command) {
  if (typeof command !== "string") return { allow: false, reason: REASONS.badInput };
  if (command === "") return { allow: true };

  // Command substitution is refused outright, before any rewrite. A backtick
  // or a $( opener in the raw command is refused in any form — complete or
  // incomplete, quoted or not — because a prefilter never hands a shell its
  // own substitution, so no such sequence is ever judged at all.
  if (command.includes("`") || command.includes("$(")) {
    return { allow: false, reason: REASONS.execute };
  }

  // Judged on the raw command: once quotes are flattened, the quoted
  // filename in `bash ' -n x'` would read as an option and a file.
  if (SYNTAX_CHECK.test(command)) return { allow: true };

  // Quotes become spaces (so `bash -c "python3 x"` exposes python3); then
  // every separator / subshell opener becomes a newline: one segment per line.
  // (&& and || must match before single & and |.)
  const flat = command
    .replace(/["']/g, " ")
    .replace(/&&|\|\||[;|(){}&]/g, "\n");

  for (const seg of flat.split("\n")) {
    // Like bash `set -f; set -- $seg`: split on spaces/tabs, drop empty words.
    const words = seg.split(/[ \t]+/).filter((w) => w.length > 0);
    if (words.length === 0) continue;

    if (judgeWords(words)) return { allow: false, reason: REASONS.execute };
  }

  // Now the words the shell itself would run.
  const commands = commandWords(command);
  if (commands === null) return { allow: false, reason: REASONS.execute };
  for (const word of commands) {
    if (!PLAIN.test(word) || judgeWords([word])) return { allow: false, reason: REASONS.execute };
  }
  return { allow: true };
}

export function judgeToolCall(toolName, input) {
  try {
    // Never coerce: String(["read"]) === "read" would turn a non-primitive
    // name into an allowlisted one. Non-string and missing names are
    // malformed, full stop.
    if (typeof toolName !== "string") return { allow: false, reason: REASONS.badInput };
    // input must be a plain object: null is malformed, every array is
    // malformed, and every other value (string, number, boolean, function,
    // symbol, undefined) is malformed — for every tool.
    if (input === null || Array.isArray(input) || typeof input !== "object") return { allow: false, reason: REASONS.badInput };
    if (toolName === "bash") {
      // The command must be an OWN string and non-blank: an inherited
      // (prototype) command and a blank command are rejected, not judged.
      if (input === null || !Object.hasOwn(input, "command")) {
        return { allow: false, reason: REASONS.badInput };
      }
      const command = input.command;
      if (typeof command !== "string" || command.trim() === "") {
        return { allow: false, reason: REASONS.badInput };
      }
      return judgeBash(command);
    }
    if (ALLOWED_TOOLS.includes(toolName)) return { allow: true };
    return { allow: false, reason: REASONS.tool };
  } catch {
    // Fail closed: any thrown error becomes a refusal, with the fixed reason.
    return { allow: false, reason: REASONS.error };
  }
}
