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
pass. The policy checks the first word of each segment after leading assignments.
Aliases, script contents, quoting and command substitutions require independent confinement.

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

## Syntax checks

After leading assignments, the policy refuses recognized wrappers by default. These include the five shells below and `env`, `exec`, `xargs`, `nohup`, `time`, `command`, `builtin`, `source`, `.` (dot), `eval`, `sudo`, `nice` and `timeout`. A wrapper with a path is always refused.

Bare `bash`, `sh`, `zsh`, `dash` or `ksh` may use exactly one syntax option (`-n`, `-nx` or `-xn`) followed by one static filename. The filename may include a path. Additional flags, a second file or another wrapper in front of the shell cause refusal.

Bare `command` or `env` with no options may stand directly in front of one of `cat`, `grep`, `head`, `ls`, `rg` or `wc`. Only `env` may carry ordinary assignments between it and that word. A missing, flag-like, dynamic or ambiguous target behind the wrapper is refused.

The 58 parity fixtures in `cases.tsv` are separate from the 166 rows in [`test/option-scope.test.mjs`](../test/option-scope.test.mjs).
