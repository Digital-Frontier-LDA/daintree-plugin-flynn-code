# Flynn Code verification record

**Not qualified for unattended work.** This is a proposed successor to the existing Flynn agent. Use one registration only. Nothing here changes the current app, credentials, trust or agent settings.

## Identity

The private source pin is [Digital-Frontier-LDA/flynn-code at `c1d6419f7b1d29228611e473b52e76efd1288310`](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/package.json). The [public npm record](https://registry.npmjs.org/@digitalfrontier%2Fflynn-code/1.9.2-flynn.1) identifies `@digitalfrontier/flynn-code@1.9.2-flynn.1` under MIT. The [registry publication history](https://registry.npmjs.org/@digitalfrontier%2Fflynn-code) records 2026-12-12 and the same distribution integrity value `sha512-Sc6sOAb/YRUa7k0MaKVI+VV1xk/NofStfdpoz98TAEi0NYS3VHzBKPxyxymkJHpT6stM2IXEYc+c09YhhedZTw==`. The package names the executable `flynn`. Its README requires Node 22.19 or newer. The agent ID is absent from the Daintree 0.54.0 built-in list.

The installed package on the Pro reports this version. Its `dist/bundle/cli.js` has SHA-256 `e79626f2dd6f94aa45d30f3fa63cd84319a6eefcd150b353cfaf274366926774`. This is a file digest. The npm value covers a different object, the distribution archive. Neither package metadata record exposes a build commit. No matching release tag or npm provenance attestation was found. Hold for independent distribution and source verification.

The icon is the Flynn mark from OpenMix commit `000f695f126c93c2f5bd7365f021e7a23975351b`, "feat(openmix-6dlf): the Flynn logo in the dashboard (#1558)", file `dashboard/src/app/icon.svg` (SHA-256 `bf1ab7ffe75fbdc222cb9c5a0b97904bb8d0df16836350a3e16b010c4af4a58f`). The commit is on that repository's main branch. The repository is private. Both F strokes use the source path data unchanged. The dark tile was removed, the fill changed from `#F8F5EF` to `#0d0d0d`, and the strokes centered in a square view box, because Daintree draws an icon as a one-color silhouette. The result has SHA-256 `c2097f6b70f887f633f3e1dfdd592fa82f3fb3fcdee3958c642b0669d0df4fb4`. The license is the [upstream MIT license](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/LICENSE), SHA-256 `4780a6e9d4b2213784027092b8f305d49059728495fab1ddb93f3c6fb8b283c7`, plus one line, `Copyright (c) 2026 Digital Frontier`, after Earendil's notice. `test/plugin.test.js` checks that nothing else differs. Retain the original attribution. No CLI binary ships in this plugin.

At release, regenerate the SHA-256 checksums for the five files packaged in 0.3.0 (`plugin.json`, `LICENSE`, `README.md`, `icons/flynn.svg` and `skills/operating-flynn.md`) and for both archives. The reference packer (`tools/bundle.mjs`) stores the files uncompressed. The release packer uses DEFLATE, so the archive digests differ. Use the released `.dntr` for the catalog `sha256`.

- [packages/coding-agent/package.json 2-12](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/package.json#L2-L12)
- [packages/coding-agent/package.json 86](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/package.json#L86)
- [README.md 24-34](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/README.md#L24-L34)
- [integrations/daintree/plugin.json 1-12](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/integrations/daintree/plugin.json#L1-L12)
- [LICENSE 1-10](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/LICENSE#L1-L10)

## Registration and session behavior

At 2026-12-17 18:51:39 UTC, Daintree 0.54.0 accepted the 0.1.0 manifest in user scope with zero errors and zero warnings. SHA-256 `1a952bc23eebaa6ecfe2e43e0c8ff58525630530eca6fbcce58be2fca3f164a7`. Checked the plugin ID, engine floor, pinned schema, sole `agent:register` capability, executable, arguments, resume and prompt forms, local icon and skill, path types, ignore rules and fixture structure. No reload or installation took place. The 0.2.0 manifest changes the version and `resume.args`. SHA-256 `8a0c82b464a862bd8dbb845cc768ea20ab8e2f802b5d81b26c2e25adcc5113a6`. Its `$schema` is pinned to Daintree commit `65dbea3a`, which is tagged v0.54.0. It has zero violations against that v0.54.0 schema and against the separate v0.55.0 schema. The Daintree SDK 0.2.0 validator accepted the earlier 0.2.0 manifest at `9e3fadb` (SHA-256 `7f7fca8742e69b25b018cc7f77c569656ae2c2be840d438dd29ceeb75353b9fc`) in the [P8 run](#p8-runs). It accepted the revised 0.2.0 manifest, which differed only in `resume.args`, in four P8 runs, each a pass for its own head only: `13d0cee651324a1f93b73ec1a8fbfe3826ed6154`, `aecaf17b401f75f3912a825358606ebdd5ce01aa`, `9c291c03f9bb4835b58362c18403d0a1a6b61a34` and `3abbe741177efb7167948fa88ee40c959f99ac04`. P8 has not run at the new head and must run there.

The base arguments select `--tui-mode regular`. Fresh launches may assign one `--session-id`. A caller must never add `--continue`, `--session` or `--resume` to that assignment. Resume uses the same `--session-id` and the pane's assigned ID, as the [host documentation](https://github.com/daintreehq/daintree/blob/65dbea3a71e9cf6dc4f312cea5387f400000689e/docs/plugins/contribution-points.md?plain=1#L2408) recommends for a flag that opens or creates a session. The CLI opens the current directory's session with that ID. If there is none, it prints a warning and creates one, so a pane that never saved a session still reopens. `--session` would exit with status 1 for that pane. A resume that finds no session therefore starts empty instead of failing. `--continue` selects the latest eligible session. Require saved, verified flags and a matching session on resume. Hold when the prior flags or profile cannot be established.

In 0.3.0, the interactive form is `-msg {prompt}` and the headless form is `--print -msg {prompt}`. Both pass the prompt as one literal argument, even when it starts with `-` or `@`. Print mode exits after the reply. These forms require a Flynn Code version that supports `-msg`.

The in-memory no-tools cases in `test/launch-flags.test.js` model fresh launch order and a resume with preserved flags. They cannot establish real shell quoting or active enforcement. Start a guarded worker without a message. Send separately with handback enabled only after validation.

- [packages/coding-agent/src/cli/args.ts 127-136](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/cli/args.ts#L127-L136)
- [packages/coding-agent/src/cli/args.ts 155-162](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/cli/args.ts#L155-L162)
- [packages/coding-agent/src/cli/args.ts 178-181](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/cli/args.ts#L178-L181)
- [packages/coding-agent/src/cli/args.ts 195-203](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/cli/args.ts#L195-L203)
- [packages/coding-agent/src/cli/args.ts 211-222](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/cli/args.ts#L211-L222)
- [packages/coding-agent/src/cli/args.ts 233-236](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/cli/args.ts#L233-L236)
- [packages/coding-agent/src/cli/args.ts 254-272](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/cli/args.ts#L254-L272)
- [packages/coding-agent/src/main.ts 370-383](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/main.ts#L370-L383)
- [packages/coding-agent/src/main.ts 446-467](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/main.ts#L446-L467)
- [packages/coding-agent/src/main.ts 491-503](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/main.ts#L491-L503)

- [shared/types/agentSettings.ts 1070-1099](https://github.com/daintreehq/daintree/blob/65dbea3a71e9cf6dc4f312cea5387f400000689e/shared/types/agentSettings.ts#L1070-L1099)
- [shared/types/agentSettings.ts 1119-1155](https://github.com/daintreehq/daintree/blob/65dbea3a71e9cf6dc4f312cea5387f400000689e/shared/types/agentSettings.ts#L1119-L1155)
- [shared/types/agentSettings.ts 1191-1255](https://github.com/daintreehq/daintree/blob/65dbea3a71e9cf6dc4f312cea5387f400000689e/shared/types/agentSettings.ts#L1191-L1255)
- [shared/types/agentSettings.ts 1282-1335](https://github.com/daintreehq/daintree/blob/65dbea3a71e9cf6dc4f312cea5387f400000689e/shared/types/agentSettings.ts#L1282-L1335)
- [shared/utils/agentResumeFlags.ts 49-84](https://github.com/daintreehq/daintree/blob/65dbea3a71e9cf6dc4f312cea5387f400000689e/shared/utils/agentResumeFlags.ts#L49-L84)

## Terminal state

Two positive and 15 negative synthetic rows exercise the default spinner, label, optional interrupt key and top border. A narrow spinner by itself is deliberately ambiguous. A wrapped message can be missed. The detector scans the last ten lines using the host default case-insensitive multiline mode. No prompt hints or input reader are supplied. A state match never authorizes close. Live screen fixtures are still required.

- [packages/coding-agent/src/modes/interactive/interactive-mode.ts 620](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/modes/interactive/interactive-mode.ts#L620)
- [packages/coding-agent/src/modes/interactive/interactive-mode.ts 2761](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/modes/interactive/interactive-mode.ts#L2761)
- [packages/coding-agent/src/modes/interactive/components/custom-editor.ts 36-68](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/modes/interactive/components/custom-editor.ts#L36-L68)
- [packages/tui/src/components/loader.ts 88-95](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/tui/src/components/loader.ts#L88-L95)
- [Default frames and status rendering](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/tui/src/components/loader.ts#L11-L18)
- [electron/services/pty/terminalActivityPatterns.ts 118-127](https://github.com/daintreehq/daintree/blob/65dbea3a71e9cf6dc4f312cea5387f400000689e/electron/services/pty/terminalActivityPatterns.ts#L118-L127)
- [electron/services/pty/AgentPatternDetector.ts 210-225](https://github.com/daintreehq/daintree/blob/65dbea3a71e9cf6dc4f312cea5387f400000689e/electron/services/pty/AgentPatternDetector.ts#L210-L225)
- [electron/services/pty/AgentPatternDetector.ts 277-291](https://github.com/daintreehq/daintree/blob/65dbea3a71e9cf6dc4f312cea5387f400000689e/electron/services/pty/AgentPatternDetector.ts#L277-L291)

## Guard and provider

The CLI collects extension load and flag errors before session creation. The blocking handler is registered before its flag. Input preparation precedes the final error check. Start without a prompt and prove the guard fails before model traffic. A recognized flag alone cannot establish integrity or tool identity. The required `--no-extensions`, `-e`, one absolute path, `--no-mcp` and `--df-flynn-guard-v1` arguments travel as separate elements. Verify the complete argv and both files. An omitted flag in the launch request must be caught by the operator. Require independent process, workspace and network confinement.

- [packages/coding-agent/src/main.ts 906-915](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/main.ts#L906-L915)
- [packages/coding-agent/src/main.ts 1003](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/main.ts#L1003)
- [packages/coding-agent/src/main.ts 1024-1043](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/main.ts#L1024-L1043)
- [packages/coding-agent/src/core/agent-session-services.ts 99-125](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/core/agent-session-services.ts#L99-L125)
- [packages/coding-agent/src/core/agent-session-services.ts 201](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/core/agent-session-services.ts#L201)
- [packages/coding-agent/src/core/extensions/types.ts 1720](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/core/extensions/types.ts#L1720)
- [packages/coding-agent/src/core/extensions/types.ts 1751-1764](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/core/extensions/types.ts#L1751-L1764)
- [packages/coding-agent/src/core/agent-session.ts 750-768](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/core/agent-session.ts#L750-L768)
- [packages/coding-agent/src/core/extensions/runner.ts 1262-1280](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/core/extensions/runner.ts#L1262-L1280)

| External file | SHA-256 |
|---|---|
| `guard/flynn-worker-guard.ts` | `980f9babb83b86f94587cd8e8cbcbfce68ec4588c912a61abdb2b67e13959dfc` |
| `guard/policy.mjs` | `67d7819c272760f5cd269054838861a628b75624c7dae57a047e0d20bc23acb5` |

Keep the pair together, outside the five-file archive, and verify both as regular files at mode 0444. The built-in Flynn provider uses `https://api.flynn.digitalfrontier.so/v1`. It prefers a stored credential over runtime resolution. Require a fresh private home and `FLYNN_CODING_AGENT_DIR` with no existing login. Allow only an approved origin- and model-scoped host helper. Restrict the active model to `flynn/qwen3.8-27b-thinking` at high with no fallback or secondary model. Verify the effective request, model, tools and missing-key behavior.

- [packages/coding-agent/src/config.ts 604-607](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/config.ts#L604-L607)
- [packages/coding-agent/src/config.ts 621-622](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/config.ts#L621-L622)
- [packages/coding-agent/src/config.ts 648-653](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/config.ts#L648-L653)
- [packages/ai/src/providers/flynn.ts 11-15](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/ai/src/providers/flynn.ts#L11-L15)
- [packages/ai/src/providers/flynn.ts 45-70](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/ai/src/providers/flynn.ts#L45-L70)
- [packages/ai/src/api/openai-completions.ts 887-893](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/ai/src/api/openai-completions.ts#L887-L893)
- [packages/ai/src/api/openai-completions.ts 1592-1594](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/ai/src/api/openai-completions.ts#L1592-L1594)

## Validator controls

`test/sdk-schema.test.mjs` requires a fresh, private, writable `TMPDIR` outside the checkout. The SDK [uses issue paths in diagnostics](https://github.com/daintreehq/daintree/blob/65dbea3a71e9cf6dc4f312cea5387f400000689e/packages/daintree-plugin/src/commands/validate.ts#L87-L111). Require zero warnings and only the stated error for each refusal.

| Manifest | Origin | Required outcome |
|---|---|---|
| Original | User | Accept |
| Original | Project | [Missing project declaration](https://github.com/daintreehq/daintree/blob/65dbea3a71e9cf6dc4f312cea5387f400000689e/electron/schemas/plugin/validation/scope.ts#L56-L65) at `scope` |
| Only `scope` set to `project` | Project | [App-wide agent registration unavailable](https://github.com/daintreehq/daintree/blob/65dbea3a71e9cf6dc4f312cea5387f400000689e/electron/schemas/plugin/validation/scope.ts#L155-L178) at `contributes.agents` |
| Only `capabilities` emptied | User | [Missing registration capability](https://github.com/daintreehq/daintree/blob/65dbea3a71e9cf6dc4f312cea5387f400000689e/electron/schemas/plugin/validation/agents.ts#L15-L31) at `contributes.agents` |

The [project runtime check](https://github.com/daintreehq/daintree/blob/65dbea3a71e9cf6dc4f312cea5387f400000689e/electron/schemas/plugin/validation/context.ts#L24-L30) uses the declared scope or instance mode. Forcing discovery origin alone cannot substitute for the declared-project control. The [Daintree workspace](https://github.com/daintreehq/daintree/blob/65dbea3a71e9cf6dc4f312cea5387f400000689e/package.json#L32-L36) requires Node 22.23.2 or newer to build this SDK.

## Live MCP probe (Linux, no Daintree)

- Harness head (commit SHA) — c3537cb2e7cb3eb711ecc680cc3397bea7d78544
- Flynn Code version — 1.11.1-flynn.2 (npm, integrity sha512-tnWAlJAR3TVjUxmHcz9OO1lMaEz+toPIFalHyfQfyxWGehTJI7eM2u5gLLGSx5t8/NKuF0pBezLngmdoq/t+fw==, installed with --ignore-scripts)

Summary lines from the [probe](tools/live-mcp/README.md) (`summary.txt`)

```text
PASS (a) listed and answered exit=0 listed=true calls=1
PASS (b) explicit refusal (--no-approve) exit=0 listed=true calls=1 trustPrompt=false untrustedBeforeContact=true connections=3
PASS (b) never trusted (no override) exit=0 listed=true calls=1 trustPrompt=false untrustedBeforeContact=true connections=3
PASS (c) ultra subagent exit=0 listed=true calls=1 child answered
PASS (d) --no-mcp exit=0 listed=false calls=0 connections=0
PASS (e) argv and files samples=112 argvClean=true hits=0
PASS (f) planted leak detected by (e) exit=0 listed=true calls=1
```

## Live MCP probe with Daintree's own commands (Linux)

- Harness head — c1b8ed90154cc22ce098a4d0489cda1d624025e6
- Daintree — v0.55.0, its own plugin install and launch code
- Flynn Code — an unreleased test build of Flynn Code that knows `-msg`, checked by its sha512

```text
PASS Daintree install
PASS Daintree commands
PASS launch exit=0 extension=true listed=true calls=1 connections=3 tool=answered
PASS off exit=0 extension=false listed=false calls=0 connections=0 tool=absent
PASS restart exit=0 extension=true resumed=true listed=true calls=1 connections=3 tool=answered
PASS trust-yes exit=0 extension=true before screen="Trust project folder?" choices=Trust,Trust parent folder,Trust (this session only),Do not trust,Do not trust (this session only) toolOnScreen=false listed=false calls=0 connections=0 after state=trusted notice=none listed=true calls=1 connections=3 tool=answered
PASS trust-no exit=0 extension=true before screen="Trust project folder?" choices=Trust,Trust parent folder,Trust (this session only),Do not trust,Do not trust (this session only) toolOnScreen=false listed=false calls=0 connections=0 after state=untrusted notice=chose-not listed=true calls=1 connections=3 tool=answered
```

After "Do not trust", Daintree's tools are still listed and called, as the README warns.

With the published Flynn Code 1.11.1-flynn.2, Daintree's own launch command ends at once:

```text
PASS Daintree install
PASS Daintree commands
FAIL launch exit=1 extension=true listed=false calls=0 connections=0 tool=unknown
FAIL off exit=1 extension=false listed=false calls=0 connections=0 tool=unknown
FAIL restart exit=0 extension=true resumed=false listed=true calls=0 connections=3 tool=unknown
FAIL trust-yes exit=1 extension=true before prompt-not-observed after state=unknown notice=none listed=false calls=0 connections=0 tool=unknown
FAIL trust-no exit=1 extension=true before prompt-not-observed after state=unknown notice=none listed=false calls=0 connections=0 tool=unknown
```

Its recorded screen shows `Error: Unknown option: -msg`.

## Detection and guard controls

[test/plugin.test.js](test/plugin.test.js) compares the declared primary patterns in order with fixed regular expression literals using the `im` flags. An altered declaration must fail the comparison. The detection fixtures use the reviewed literals directly.

The [option tests](test/option-scope.test.mjs) add 88 + 78 + 20 = 186 unique inert cases, plus a cardinality assertion, separate from the 108 fixtures in [cases.tsv](guard/cases.tsv). The first 88 cover syntax options, leading assignments, altered arguments and segment boundaries. The next 78 distinguish bare and path-qualified wrappers, read commands, missing targets and nested wrappers. The added 20 cover direct readers, environment changes, versioned names and pipelines or sequences. A separate test checks both command substitution forms and a direct read. One more test refuses 24 quoted, decorated or compound forms of the syntax check, such as `bash ' -n demo.sh'`, which runs a script. See [the guard rules](guard/README.md#syntax-checks).

## P8 runs

P8 is the offline Linux run of the full `node --test` suite on two clean copies of one commit.

| Commit | Result |
|---|---|
| `9e3fadb3480104702f5a0b97cd8fa53369d5085d` | 411 of 411 passed in both copies, 0 skipped. Details below |
| `13d0cee`, which adds the `P8_JQ` mechanism and the `resume.args` change | **PASS** at `13d0cee651324a1f93b73ec1a8fbfe3826ed6154`. heavy-pool-h4i-2, run `20261221T235327-Jonathans-MacBook-Pro-60841`, 2026-12-21T23:53Z: two clean copies, 411 of 411 each, 0 failed, 0 skipped, clones not edited (`P8_JQ=/opt/heavy-pool-tools/jq/jq`, jq 1.8.2); Node v22.23.4; SDK 0.2.0 index `503bd94d…b096`, dist `0a8ded82…8ceb`; hook `1da32ec5…e099` unchanged. The commit that adds this row changes only this file, which no test reads and the plugin archive does not contain. |
| `ef8d136e1f4d16804bda20694d8d69f0554cca32`, the CodeRabbit fixes in the guard, close gate, version check, `.dntrignore` and README, plus the commit on top of it that adds this row | **PASS** at `aecaf17b401f75f3912a825358606ebdd5ce01aa`, that commit on top. heavy-pool-h4i-2, run `20261222T060737-Jonathans-MacBook-Pro-55027`, 2026-12-22T06:08Z: two clean copies, 466 of 466 each, 0 failed, 0 skipped, clones not edited; Node v22.23.4; same SDK, hook and jq as the row above |
| `6c2b4e7f04703acfba16d9688833b153da686803`, the guard's command-word fix, its tests and both READMEs, plus the commit on top of it that adds this row | **PASS** at `9c291c03f9bb4835b58362c18403d0a1a6b61a34`, that commit on top. heavy-pool-h4i-2, run `20261222T071328-Jonathans-MacBook-Pro-83509`, 2026-12-22T07:13Z: two clean copies, 615 of 615 each, 0 failed, 0 skipped, clones not edited; Node v22.23.4; same SDK, hook and jq as the row above |
| `bfa000312ed0cc0e1badc35905314ff6c7c71bb5`, which with `570cf4a`, `87b3bcf` and `2b05fd8` refuses `flynn`, the other listed agent CLIs, the `harness2` shims, name rebinding and command launchers, their tests and both READMEs, plus the commit on top of it that adds this row | **PASS** at `3abbe741177efb7167948fa88ee40c959f99ac04`, that commit on top. heavy-pool-h4i-2, run `20261222T074452-Jonathans-MacBook-Pro-25284`, 2026-12-22T07:44Z: two clean copies, 1176 of 1176 each, 0 failed, 0 skipped, clones not edited; Node v22.23.4; same SDK, hook and jq as the row above. Log `ga-shared/flynn-code/p8-runner-20261222c/run-p8-3abbe74-h4i-2.log` |
| `24099d54e81aff889476dc9a4b10103483705f3c`, which with `7845bfd` refuses versioned `node`, `nodejs`, `bun` and `deno`, the name@version form such as `node@20` and `python@3.12`, and names starting with `flynn-`, their tests and the guard README, plus the commit on top of it that adds this row | **Not run. P8 must run at the new head**, because the guard, tests and cases changed. The last PASS, at `3abbe741177efb7167948fa88ee40c959f99ac04`, does not cover it. The suite should have 1225 tests: the 1176 at `3abbe74`, 13 new case rows and 36 more command strings (34 refused and 3 allowed added, and `./flynn-notes` moved from allowed to refused). That is a count, not a P8 run. A local `node --test` on macOS ran 1225 tests: 1219 passed, and the 6 that failed need Linux, the pinned hook or the SDK build |

The run at `9e3fadb`, 2026-12-21:

- Host `heavy-pool-h4i-2`, run `20261221T233654-Jonathans-MacBook-Pro-32562`, Node v22.23.4, no network.
- Daintree SDK 0.2.0, built offline: `dist/index.js` SHA-256 `503bd94d1ff66eedf6617912a7de69913bafe0f3c6c135c40174a1cf3d58b096`, whole `dist` `0a8ded822202bf37bed61c928f8b5ed48a5ab6f64156bbcf8ed468cf0e018ceb`.
- **Deviation:** the copies were not exactly the commit. One line of `test/hook-parity.test.mjs` was edited in each so that the hook could find that host's jq 1.8.2. The hook sets its own PATH, which does not include that jq. The committed `P8_JQ` mechanism now replaces that edit.

To repeat it on Linux with Node 22.23.2 or newer in the 22 line, Bash and jq, run this in each of two clean clones of the commit:

```sh
export TMPDIR=<new private directory outside the clone, no symlinks in its path>
export P8_HOOK=<absolute path of the hook, SHA-256 1da32ec5c893559aff1fd3f675bc6f20ec3684c24d5ac9a362a503c3e943e099>
export P8_JQ=<absolute path of the jq executable>
export P8_SDK_DIR=<absolute path of the read-only Daintree SDK 0.2.0 build>
export P8_SDK_INDEX_SHA256=503bd94d1ff66eedf6617912a7de69913bafe0f3c6c135c40174a1cf3d58b096
node --test
```

Without `P8_JQ` the test uses the first jq on PATH, and it fails if there is none. It checks the hook's digest first, then puts that jq's directory at the front of the hook's PATH line in memory. The hook file does not change. Hook parity is therefore a result for this hook with the jq named in the run record.

## Offline proof still required

1. Use a reviewed Linux environment with Node 22.19 or newer, no network, an empty home, Bash and jq. Supply the canonical hook via `P8_HOOK` with SHA-256 `1da32ec5c893559aff1fd3f675bc6f20ec3684c24d5ac9a362a503c3e943e099` and jq via `P8_JQ`. The 108 synthetic rows cover 28 hook cases, 23 shared cases and 57 guard-specific cases. The guard adds direct curl and wget refusals, and refuses `flynn` and `flynn-*` names, other agent CLIs, versioned and name@version interpreters, the `harness2` shims, name rebinding and command launchers.

2. Supply `P8_SDK_DIR` and `P8_SDK_INDEX_SHA256` from an independently verified, read-only SDK 0.2.0 build of Daintree `65dbea3a71e9cf6dc4f312cea5387f400000689e`. Check the dependency tree and root lock digest `55216a84521f206189103ba66c663ce33d1932ae922211a209ee09fe8ee9d40e` externally. A locally computed entrypoint hash alone is insufficient. Verify user acceptance and project refusal.

3. On the exact commit run `node --test` twice on independent clean exports. Report run IDs and counts. Require zero skips, failures and cancellations. In test/worker-guard.test.mjs check that M1 catches loss of the deny list, M2 loss of error refusal, M3 loss of tool allowlisting, M4 loss of wrapper handling, M6 loss of assignment refusal, M7 loss of the agent CLI list and M8 loss of the `harness2` prefix. Check each close refusal and every positive path. P8 must run at the new head. The last pass was for head `3abbe741177efb7167948fa88ee40c959f99ac04` and does not cover later commits. See [P8 runs](#p8-runs).

4. Verify SDK package selection in dry-run mode. Compare two independent outputs of the reference packer, `node tools/bundle.mjs pack .`, redirected into private scratch. Require the exact five members, matching bytes and SHA-256. Commit the verified SHA256SUMS at the eventual release revision and run `node tools/bundle.mjs verify . SHA256SUMS` on that revision. This checks the reference build only. The release factory checks the released `.dntr` against the merged files.

## Live and release gates still open

Before deployment, prove a missing, unreadable, corrupt or unregistered guard stops before the first model call. Require an approved per-Mac recipe. Capture sanitized real states, a successful task, blocked Node, pip and curl attempts, latency, CPU and peak RSS relative to the reference worker. Verify the saved receipt matches the latest submission and the same owned launch. Show that drafts, unknown input, stale evidence and changing output prevent a close. Confirm inventory removal and process exit separately. Keep every failure visible.

Independent review, exact-head Sentinel FINAL, authorized merge, signed-off release assets and a separately reviewed catalog entry remain outstanding.
