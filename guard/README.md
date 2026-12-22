# Flynn worker guard

The gate at `guard/flynn-worker-guard.ts` is a fail-closed `tool_call` gate for Flynn
Code workers on the `@digitalfrontier/flynn-code` 1.9.2-flynn.1 extension API. The policy
is `guard/policy.mjs`. Both sit outside the declarative archive.

## Launch

`agentLaunchFlags` is required on the guarded launch. The guard flag set travels as one
argv vector of separate elements, never a joined string, and the launcher resolves the
`-e` entry to the absolute install path of the guard file at launch time, so that
element is a single absolute path.

```
[ "--no-extensions", "-e", "/absolute/path/flynn-worker-guard.ts", "--no-mcp", "--df-flynn-guard-v1" ]
```

The first launch stays empty of prompt: only the startup prompt is omitted, and the
full flag set still travels. No initial prompt is combined with `agentLaunchFlags`,
because a prompt would run before the guard is proven active.

## Main and policy limitations

Only the six tool names `bash`, `read`, `edit`, `write`, `grep`, `find` in the policy
allowlist pass, matched by name only, and every other name is refused. The gate sees
only the name, so an MCP, custom, or extension tool carrying an allowlisted name would
pass. For `bash`, the policy judges the command word of each segment, as described
under [Shell commands](#shell-commands). What an allowed command does with its arguments,
aliases and script contents require independent confinement.

Preregistration failures kill the launch. A failed `-e` load, an unknown flag, and a
throwing factory all become runtime errors, and the fatal check exits 1 after input
preparation. The flag registers last. The remaining risk is the opposite one, a
session whose flag is present while the handler is inactive. A live refusal of a
disallowed call is the required evidence for that risk, and one refusal does not
prove full enforcement.

The flag is a witness under a pinned loader and file hash. It is not live proof that the
handler is active in a running session, and it does not prove the identity of the loaded
file. Registration order and a recognized flag alone do not establish integrity,
enforcement, the identity of the session's tools, the absence of other tools, or the
absence of earlier model traffic. A missing guard, an absent flag in argv, or any
failed check means the worker gets no work.

## What is still required

Until a live session shows the sole `flynn/qwen3.8-27b-thinking` at the high thinking
level, with no secondary model, and a refusal proof exists, no claim about the model,
tools, or effective policy. No fallback.

- The loader ordering, that the `tool_call` registration lands before the flag registration
  and the event can block a call, needs proof in the running 1.9.2-flynn.1 build.
- A live refusal of a disallowed call is still required.
- The close gate at `tools/close-gate.mjs` decides eligibility for `terminal.closeOwned`
  only, and a positive verdict is never proof of exit.

## Shell commands

A command is cut into segments at newlines, `;`, `&`, `|` and parentheses. In each segment the policy judges the command word: the word the shell would run, after any shell keywords (`if`, `then`, `elif`, `else`, `do`, `while`, `until`, `!`, `{`) and after any leading redirections. It refuses the whole command if any command word:

- contains a quote, a backslash, a variable, a glob or a brace, such as `b''ash`, `p\ython3`, `"python3"` or `$SHELL`, even when the result would be harmless
- contains `=`, as a leading assignment does
- is an interpreter, a package or test runner, or a network fetch: `python`, `pip`, `pytest`, `uv`, `uvx`, `node`, `nodejs`, `npm`, `npx`, `php`, `ruby`, `perl`, `lua`, `tclsh`, `wish`, `awk`, `deno`, `bun`, `heavy`, `shellcheck`, `curl`, `wget` and the variants listed in `policy.mjs`, including versioned names such as `node20`, `perl5.34` and `lua-5.5` and the name@version form such as `node@20` and `python@3.12`. The package and script runners `bunx`, `pnpm`, `yarn`, `pipx`, `pipenv`, `poetry`, `tsx`, `ipython` and `pypy3` are refused too, the same way `npx` and `uvx` are: they install, fetch or run whatever the worker names.
- is `flynn` or a name starting with `flynn-`, with any subcommand or none, or another agent CLI, as described under [Agent CLIs](#agent-clis)
- is a `*.py`, `*-tests.sh` or `*_test.sh` script
- is a wrapper, as described below

It also refuses a command containing a backtick or a dollar sign followed by an opening parenthesis, including quoted or unfinished forms, a `${...@P}` form, and shell text it does not follow: an unclosed quote, a here-document, `((` arithmetic, an extended glob, a regex group, or a `${...}` with quotes, parentheses or nesting inside. The `@P` operator is refused because from bash 4.4 on it expands a parameter's value as a prompt string, running the command substitution in it, so `${x@P}` reaches a `python3` that the raw command no longer spells.

Names are compared by the last part of the path and without regard to case, because macOS usually starts `flynn` for `FLYNN` too.

The same words are also refused when they start a segment inside quotes, so `grep "a;node" file` and `grep -E "claude|codex" file` are refused. Quotes, variables and separators in arguments are otherwise allowed. Some agent names are short (`i`, `cn`, `pi`, `omp`, `amp`, `code`), so a regex alternation such as `grep -E 'a|i' file` is refused too: the policy fails closed.

The policy refuses all recognized wrapper basenames by default, both bare and path-qualified. The full list is `WRAPPERS` in `policy.mjs`. It covers:

- shells: `bash`, `sh`, `zsh`, `dash`, `ksh`, `csh`, `tcsh`, `fish` and `busybox`
- shell words that run a command: `time`, `coproc`, `exec`, `command`, `builtin`, `eval`, `source` and `.`
- the environment modifiers `export`, `unset`, `set`, `declare`, `typeset`, `local` and `readonly`
- builtins that change what a later word runs: `hash`, `alias`, `unalias`, `shopt` and `enable`. After `hash -p /usr/bin/python3 p`, the word `p` runs Python
- builtins that run the command or string they are given: `trap` in every form, and `compgen`, `complete`, `mapfile` and `readarray` in every form (their `-C` option takes a command to run). `trap 'python3 x' EXIT` is now refused; it used to be named under [What can still pass](#what-can-still-pass) as a disclosed limit
- programs that run the command, script or app they are given: `env`, `xargs`, `nohup`, `nice`, `timeout`, `sudo`, `su`, `stdbuf`, `setsid`, `script`, `watch`, `strace`, `parallel`, `expect`, `tmux`, `crontab`, `open`, `osascript`, `launchctl` and others like them

Three decisions on common tools:

- `awk`, `gawk`, `mawk` and `nawk` are refused in every form. An awk program can run commands with `system()`, a pipe or `getline`, and the policy does not read awk programs. Use `cut`, `grep`, `sed` or `sort`.
- `sed` is allowed, because workers read files with `sed -n`. The sed that macOS ships cannot run commands. GNU sed can, with its `e` command, so on Linux an allowed `sed` can start a program. `gsed`, the Homebrew name for GNU sed, is refused.
- `xargs` is refused in every form, even in front of a harmless command. Use `grep -r`, or pass the files as arguments.

`type` and `which` are allowed: they only print what a name refers to.

One form is allowed, and it must be the whole command: `bash` or `sh`, one syntax option (`-n`, `-nx` or `-xn`) and one static filename, which may include a path. It is matched on the raw command. With quotes, shell metacharacters, additional flags, a second file, another command before or after it, or another shell or wrapper, the exception does not apply and the `bash` or `sh` command word is refused.

Call `cat`, `grep`, `head`, `ls`, `rg` and `wc` directly without a wrapper.

### Agent CLIs

A worker must not start `flynn` or any other agent. `flynn auth print-api-key` prints the user's Flynn API key, and an agent started by `flynn launch`, `codex exec` or `claude -p` runs without this guard. The policy does not judge subcommands, so `flynn --version` is refused as well. The refused names are:

`flynn`, `claude`, `codex`, `opencode`, `opencode-v1`, `opencode-v2`, `cline`, `kilo`, `kilocode`, `cn`, `continue`, `droid`, `hermes`, `hermes-agent`, `hermes-acp`, `pi`, `omp`, `openclaw`, `letta`, `mastracode`, `mcode`, `minimax`, `mimo`, `qodercli`, `qoder`, `auggie`, `acli`, `rovodev`, `gemini`, `aider`, `cursor-agent`, `goose`, `amp`, `crush`, `qwen`, `kimi`, `kimi-cli`, `kimi-legacy`, `kiro-cli`, `copilot`, `grok`, `agent-host`, `agy`, `antigravity`, `vibe`, `vibe-acp`, `vibe-app-server`, `mistral-vibe`, `interpreter`, `interpreter-classic`, `i`, `wtf`, `cursor`, `code`, `grok-build`, `mcode-tools`, `ccr` and `agent37`.

Any name that starts with `flynn-`, such as `flynn-bridge` or `flynn-cli`, is refused too. Any name that starts with `harness2` is refused as well, such as `harness2-factory`: these shims can load the Flynn API key from the macOS Keychain and pass it to the program they start.

Some of these are less obvious. Cursor installs one launcher as `cursor`, `code` and `grok-build`, so VS Code's `code` is refused too. `i` and `wtf` belong to Open Interpreter, `agent-host` is the file behind `grok`, and `ccr` starts Claude Code.

`continue` is also a shell builtin, so a loop that uses it is refused. These names are allowed in arguments, as in `grep -rn flynn docs`.

The lists hold names. An agent that is not on it, or one started through a renamed copy, a link or its script file, can still pass, and so can a key read from a file.

### What can still pass

Require independent confinement. The policy does not look at what an allowed command runs. Indirect calls such as `find -exec`, `make`, GNU `sed` with `e` or a script run by its path, any interpreter or launcher not on the lists, and script contents can all pass.
