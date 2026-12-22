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
pass. The policy checks the first word of each segment.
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

The policy refuses a command containing a backtick or a dollar sign followed by an opening parenthesis, including quoted or unfinished forms. It also refuses any segment whose first word contains `=`.

The policy refuses all recognized wrapper basenames by default, both bare and path-qualified. These include `env`, `command` and `eval`, and the environment modifiers `export`, `unset`, `set`, `declare`, `typeset`, `local` and `readonly`.

One form is allowed, and it must be the whole command: `bash` or `sh`, one syntax option (`-n`, `-nx` or `-xn`) and one static filename, which may include a path. It is matched before quotes are flattened. Quotes, shell metacharacters, additional flags, a second file, another command before or after it, or another shell or wrapper cause refusal.

Call `cat`, `grep`, `head`, `ls`, `rg` and `wc` directly without a wrapper.

Require independent confinement. Indirect calls, fragmented quoting and script contents can pass the first-word check.
