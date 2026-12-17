---
description: Operate a Daintree Flynn Code pane. Launch a guarded worker empty, verify active control, send work, collect the verified done handback, and close through the ownership-enforcing route.
---

# Operating Flynn Code from Daintree

## Ownership

You own a pane only while all three match. Your launch record, the live
`terminal.getStatus`, and your screen reads must agree on the same terminal id,
`agentIncarnation`, and `spawnedAt`. A pane that never came from your own launch
is not yours, no matter what it displays.

The live owned inventory comes from `terminal.list({ owned: true })`, read just
before a close decision. The pane must appear in that list.

## Launch

A guarded worker launches empty: `agentLaunchFlags` is required, carrying the whole
guard flag set as one argv vector of separate elements — `--no-extensions`, `-e`,
one separate absolute guard path, `--no-mcp`, `--df-flynn-guard-v1` — and only the
startup prompt is omitted. The initial prompt is never combined with
`agentLaunchFlags`, because a prompt would run before the guard is proven active.

Daintree assigns the session id at launch. A fresh exact id uses
`--session-id <id>` and carries neither `--session` nor `--continue`, independent
of whether a newer session exists. `--continue` is a separate explicit resume of
the most recent session for the current directory, never an automatic fallback.

## Send

Before a separate task send, verify active control in the live session. The
`df-flynn-guard-v1` flag is an ordered registration witness, not live proof that
the handler is active, so its presence does not replace that check. Registration
order and a recognized flag alone do not establish integrity, enforcement, tool
identity, absence of other tools, or lack of earlier model traffic. A missing
guard, an absent flag in argv, or any failed check means the worker gets no work.

The worker profile is keyless and isolated only. The guard does not confine the
worker. It filters only the six tool names and the first word of each bash
command segment, fail-closed, and it acts independently of the model. Worker
isolation requires separate process, filesystem, and network confinement that
the guard does not provide. Verify the live session's effective tools and that
it is the sole `flynn/qwen3.8-27b-thinking` session at the high thinking level,
with no secondary model or fallback. No model key travels in prompts, task text,
or flags.

Until a live session shows that state and a refusal proof exists, no claim about
the model, tools, or effective policy. No fallback.

## Collect

Take the saved latest complete done handback only. It must answer the latest
assignment token, with no pending work, no question, no approval, no queued or
typed input, no open decisions, and no driver claim. A truncated, placeholder,
incomplete, or missing handback is not a done. A waiting state without a proven
prompt reason is an unproven wait. An unknown state means preserve the pane
and keep watching, never act on the unknown.

Then take two independent unchanged blank reads, each strictly after the
handback `savedAt`, at least 3000 ms apart, and neither clipped. Only the latest
read must be no more than 5000 ms old, per `tools/close-gate.mjs`. Both must show
the same nonblank screen, empty input, and a blank editor, and the whole
evidence set must stay fresh within the gate window.

## Close

Close only through `terminal.closeOwned`, and only where that route is
available. Otherwise the pane stays open for the human to close. Never retry a
refused close. A refused close ends the attempt. After the call, independently
confirm the process exit and the pane leaving the owned inventory. Neither
confirmation replaces the other.
