# daintree-plugin-flynn-code

Declarative app-level Daintree plugin for Daintree 0.54.0 or later and the Flynn CLI
`@digitalfrontier/flynn-code` 1.9.2-flynn.1. It registers Flynn Code as the first-class
agent `digitalfrontier.flynn` with one operating skill. No panels, no dist, no build
script. Daintree does not build.

## What the manifest declares

`plugin.json` registers the `flynn` agent under the `agent:register` capability and the
`operating-flynn` skill. It contributes no panels and no agent MCP surface.

## Discovery

Daintree discovers the `flynn` binary three ways. It scans PATH for the executable name
`flynn`, checks the npm package name `@digitalfrontier/flynn-code`, and checks the two
native paths declared in the manifest.

## State detection

Only the border indicator is declared. It matches the full border line around the spinner
and the word Working, scanned across the last 10 lines of the pane. No completion pattern
is declared, so nothing else sets the active state.

## Initial prompts

An interactive pane takes the prompt after `--`. A headless one-shot adds `--print` and
exits after the reply.

The `--` separator does not protect an initial `@file`. A positional after `--` that
starts with `@` is parsed as a file argument, so a prompt that begins with an @-file
reference is consumed as a file read, never sent as text.

## Session resume

Daintree assigns the session id. The manifest resumes a pane with `--session <id>` and
assigns a fresh exact id with `--session-id <id>`. A fresh `--session-id` launch carries
neither `--session` nor `--continue`, independent of whether a newer session exists.
`--continue` is a separate explicit resume of the most recent session for the current
directory, never an automatic fallback.

## Guarded workers

The worker gate is documented separately from discovery in `guard/README.md`. A guarded
worker launches empty: `agentLaunchFlags` is required, carrying the whole guard flag
set as one argv vector of separate elements — `--no-extensions`, `-e`, one separate
absolute guard path, `--no-mcp`, `--df-flynn-guard-v1` — and only the startup prompt
is omitted. The initial prompt is never combined with `agentLaunchFlags`. Before any
separate task send, the operator verifies active control in the live session.
Registration order and a recognized flag alone do not establish integrity,
enforcement, tool identity, absence of other tools, or lack of earlier model traffic.
A missing guard, an absent flag in argv, or any failed check means the worker gets
no work. Workers run a keyless, isolated profile only. The guard does not confine
the worker. It filters only the six tool names and the first word of each bash
command segment, fail-closed, and it acts independently of the model. Worker
isolation requires separate process, filesystem, and network confinement that the
guard does not provide. The operator also verifies the live session's effective
tools and that it is the sole `flynn/qwen3.8-27b-thinking` session at the high
thinking level, with no secondary model or fallback.

Until a live session shows that state and a refusal proof exists, no claim about the
model, tools, or effective policy. No fallback.

## Archive boundary

The declarative archive holds the manifest, icon, skill, README, and LICENSE only. The
guard code and the close tool in `tools/close-gate.mjs` are outside it.

## Attribution and provenance

Static extraction from the `integrations/daintree/` folder of Digital Frontier's flynn-code
at commit `c1d6419f7b1d29228611e473b52e76efd1288310`.
License: MIT Copyright (c) 2026 Earendil Inc., preserved verbatim in `LICENSE`. Digital
Frontier is credited for the Flynn Code integration, and no exclusive right is inferred.

This copy is a private, unproven draft, and nothing here claims the plugin is verified or ready.
