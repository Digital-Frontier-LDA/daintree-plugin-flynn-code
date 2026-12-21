# Flynn Code verification record

**Not qualified for unattended work.** This is a proposed successor to the existing Flynn agent. Use one registration only. Nothing here changes the current app, credentials, trust or agent settings.

## Identity

The private source pin is [Digital-Frontier-LDA/flynn-code at `c1d6419f7b1d29228611e473b52e76efd1288310`](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/package.json). The [public npm record](https://registry.npmjs.org/@digitalfrontier%2Fflynn-code/1.9.2-flynn.1) identifies `@digitalfrontier/flynn-code@1.9.2-flynn.1` under MIT. The [registry publication history](https://registry.npmjs.org/@digitalfrontier%2Fflynn-code) records 2026-12-12 and the same distribution integrity value `sha512-Sc6sOAb/YRUa7k0MaKVI+VV1xk/NofStfdpoz98TAEi0NYS3VHzBKPxyxymkJHpT6stM2IXEYc+c09YhhedZTw==`. The package names the executable `flynn`. Its README requires Node 22.19 or newer. The agent ID is absent from the Daintree 0.54.0 built-in list.

The installed package on the Pro reports this version. Its `dist/bundle/cli.js` has SHA-256 `e79626f2dd6f94aa45d30f3fa63cd84319a6eefcd150b353cfaf274366926774`. This is a file digest. The npm value covers a different object, the distribution archive. Neither package metadata record exposes a build commit. No matching release tag or npm provenance attestation was found. Hold for independent distribution and source verification.

The icon is the Flynn mark from OpenMix commit `000f695f126c93c2f5bd7365f021e7a23975351b`, "feat(openmix-6dlf): the Flynn logo in the dashboard (#1558)", file `dashboard/src/app/icon.svg` (SHA-256 `bf1ab7ffe75fbdc222cb9c5a0b97904bb8d0df16836350a3e16b010c4af4a58f`). The commit is on that repository's main branch. The repository is private. Both F strokes use the source path data unchanged. The dark tile was removed, the fill changed from `#F8F5EF` to `#0d0d0d`, and the strokes centered in a square view box, because Daintree draws an icon as a one-color silhouette. The result has SHA-256 `c2097f6b70f887f633f3e1dfdd592fa82f3fb3fcdee3958c642b0669d0df4fb4`. The [MIT license](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/LICENSE) matches the pinned Git blob byte for byte, SHA-256 `4780a6e9d4b2213784027092b8f305d49059728495fab1ddb93f3c6fb8b283c7`. Retain the original attribution. No CLI binary ships in this plugin.

The five packaged files of version 0.2.0:

| File | SHA-256 |
|---|---|
| `plugin.json` | `7f7fca8742e69b25b018cc7f77c569656ae2c2be840d438dd29ceeb75353b9fc` |
| `LICENSE` | `4780a6e9d4b2213784027092b8f305d49059728495fab1ddb93f3c6fb8b283c7` |
| `README.md` | `2159f5b95739c2d0c9d824a3bef26bbd0aae8f39e5d0007d8c54762a0a867dd0` |
| `icons/flynn.svg` | `c2097f6b70f887f633f3e1dfdd592fa82f3fb3fcdee3958c642b0669d0df4fb4` |
| `skills/operating-flynn.md` | `828e2aabe3ae4997e8803f7c98617347a082252a5c08ff45b99ef89fee6ce95e` |

`node tools/bundle.mjs pack .` builds them into an archive with SHA-256 `6c9dc48b63e756b972ab3569b2e64dec1b4b4ad81702d0705042c00e7b6ba7dc`.

- [packages/coding-agent/package.json 2-12](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/package.json#L2-L12)
- [packages/coding-agent/package.json 86](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/package.json#L86)
- [README.md 24-34](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/README.md#L24-L34)
- [integrations/daintree/plugin.json 1-12](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/integrations/daintree/plugin.json#L1-L12)
- [LICENSE 1-10](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/LICENSE#L1-L10)

## Registration and session behavior

At 2026-12-17 18:51:39 UTC, Daintree 0.54.0 accepted the 0.1.0 manifest in user scope with zero errors and zero warnings. SHA-256 `1a952bc23eebaa6ecfe2e43e0c8ff58525630530eca6fbcce58be2fca3f164a7`. Checked the plugin ID, engine floor, pinned schema, sole `agent:register` capability, executable, arguments, resume and prompt forms, local icon and skill, path types, ignore rules and fixture structure. No reload or installation took place. The 0.2.0 manifest changes only the version. SHA-256 `7f7fca8742e69b25b018cc7f77c569656ae2c2be840d438dd29ceeb75353b9fc`. It has zero violations against the Daintree 0.55.0 JSON schema. The Daintree SDK validator has not run on it.

The base arguments select `--tui-mode regular`. Fresh launches may assign one `--session-id`. A caller must never add `--continue`, `--session` or `--resume` to that assignment. Exact resume uses `--session` and an existing ID. `--continue` selects the latest eligible session. Require saved, verified flags and a matching session on resume. Hold when the prior flags or profile cannot be established.

The interactive form uses `--` and one prompt argument. Print adds `--print` and exits after a reply. Even after `--`, a leading `@` is a file argument. Reject ambiguous input. The in-memory no-tools cases in `test/launch-flags.test.js` model fresh launch order and a resume with preserved flags. They cannot establish real shell quoting or active enforcement. Start a guarded worker without a message. Send separately with handback enabled only after validation.

- [packages/coding-agent/src/cli/args.ts 127-136](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/cli/args.ts#L127-L136)
- [packages/coding-agent/src/cli/args.ts 155-162](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/cli/args.ts#L155-L162)
- [packages/coding-agent/src/cli/args.ts 178-181](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/cli/args.ts#L178-L181)
- [packages/coding-agent/src/cli/args.ts 195-203](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/cli/args.ts#L195-L203)
- [packages/coding-agent/src/cli/args.ts 211-222](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/cli/args.ts#L211-L222)
- [packages/coding-agent/src/cli/args.ts 233-236](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/cli/args.ts#L233-L236)
- [packages/coding-agent/src/cli/args.ts 254-272](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/cli/args.ts#L254-L272)
- [packages/coding-agent/src/main.ts 370-383](https://github.com/Digital-Frontier-LDA/flynn-code/blob/c1d6419f7b1d29228611e473b52e76efd1288310/packages/coding-agent/src/main.ts#L370-L383)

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
| `guard/policy.mjs` | `3ccdba1dbeca8fc1032b2de70a337a3f12032e303558a92cd8fe77b7ac114805` |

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

## Detection and guard controls

[test/plugin.test.js](test/plugin.test.js) compares the declared primary patterns in order with fixed regular expression literals using the `im` flags. An altered declaration must fail the comparison. The detection fixtures use the reviewed literals directly.

The [option tests](test/option-scope.test.mjs) add 88 + 78 + 20 = 186 unique inert cases, plus a cardinality assertion, separate from the original 58 parity fixtures in [cases.tsv](guard/cases.tsv). The first 88 cover syntax options, leading assignments, altered arguments and segment boundaries. The next 78 distinguish bare and path-qualified wrappers, read commands, missing targets and nested wrappers. The added 20 cover direct readers, environment changes, versioned names and pipelines or sequences. A separate test checks both command substitution forms and a direct read. See [the guard rules](guard/README.md#syntax-checks).

## Offline proof still required

1. Use a reviewed Linux environment with Node 22.19 or newer, no network, an empty home, Bash and jq. Supply the canonical hook via `P8_HOOK` with SHA-256 `1da32ec5c893559aff1fd3f675bc6f20ec3684c24d5ac9a362a503c3e943e099`. The 58 synthetic rows cover 28 hook cases, 23 shared cases and 7 guard-specific cases. The guard adds direct curl and wget refusals.

2. Supply `P8_SDK_DIR` and `P8_SDK_INDEX_SHA256` from an independently verified, read-only SDK 0.2.0 build of Daintree `65dbea3a71e9cf6dc4f312cea5387f400000689e`. Check the dependency tree and root lock digest `55216a84521f206189103ba66c663ce33d1932ae922211a209ee09fe8ee9d40e` externally. A locally computed entrypoint hash alone is insufficient. Verify user acceptance and project refusal.

3. On the exact commit run `node --test` twice on independent clean exports. Report run IDs and counts. Require zero skips, failures and cancellations. In test/worker-guard.test.mjs check that M1 catches loss of the deny list, M2 loss of error refusal, M3 loss of tool allowlisting, M4 loss of wrapper handling and M6 loss of assignment refusal. Check each close refusal and every positive path. No execution result is claimed here.

4. Verify SDK package selection in dry-run mode. Compare two independent outputs of `node tools/bundle.mjs pack .` redirected into private scratch. Require the exact five members, matching bytes and SHA-256. Commit the verified SHA256SUMS at the eventual release revision and run `node tools/bundle.mjs verify . SHA256SUMS` on that revision.

## Live and release gates still open

Before deployment, prove a missing, unreadable, corrupt or unregistered guard stops before the first model call. Require an approved per-Mac recipe. Capture sanitized real states, a successful task, blocked Node, pip and curl attempts, latency, CPU and peak RSS relative to the reference worker. Verify the saved receipt matches the latest submission and the same owned launch. Show that drafts, unknown input, stale evidence and changing output prevent a close. Confirm inventory removal and process exit separately. Keep every failure visible.

Independent review, exact-head Sentinel FINAL, authorized merge, signed-off release assets and a separately reviewed catalog entry remain outstanding.
