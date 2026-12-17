// Flynn worker guard: the fail-closed tool_call gate for Flynn Code workers,
// on the Flynn CLI 1.9.2-flynn.1 extension API (@digitalfrontier/flynn-code).
// The launcher must pass this unit as one argv of separate elements —
// --no-extensions -e /absolute/path/flynn-worker-guard.ts --no-mcp
// --df-flynn-guard-v1 — with agentLaunchFlags required; only the startup
// prompt is omitted from the first launch. The tool_call handler registers
// first (the event fires
// before a tool executes and can block it:
// core/extensions/runner.ts:1262-1280, core/extensions/types.ts:1720); the
// boolean flag df-flynn-guard-v1 registers LAST (types.ts:1751-1764). A
// failed -e load (main.ts:912-915), an unknown flag
// (core/agent-session-services.ts:99-125) or a throwing factory becomes a
// runtime error; the fatal check, exiting 1, is main.ts:1038-42 — after
// input is prepared at main.ts:1024. The flag is an ordered registration
// witness under a pinned loader + file hash, not runtime proof that the
// handler is active in a live session, and it alone does not guarantee the
// loaded file's identity. Registration order and a recognized flag alone do
// not establish integrity, enforcement, tool identity, absence of other
// tools, or lack of earlier model traffic.

import type { ExtensionAPI } from "@digitalfrontier/flynn-code";
import { judgeToolCall, REASONS } from "./policy.mjs";

export default function (pi: ExtensionAPI) {
	pi.on("tool_call", async (event) => {
		try {
			if (!event || typeof event !== "object" || event.type !== "tool_call") {
				return { block: true, reason: REASONS.badInput };
			}
			// No coercion: a missing or non-string toolName is malformed
			// input, and it stays out of the allowlist instead of crashing.
			const v = judgeToolCall(event.toolName, event.input);
			return v.allow ? undefined : { block: true, reason: v.reason };
		} catch {
			// Fail closed: any handler error refuses the call. The reason is
			// fixed — an error message could carry command or user text.
			return { block: true, reason: REASONS.error };
		}
	});
	// LAST, and only because the tool_call registration above succeeded:
	// this registration is the load witness. Bare name (no leading --),
	// boolean.
	pi.registerFlag("df-flynn-guard-v1", {
		type: "boolean",
		default: false,
		description: "Daintree Flynn worker guard (fail-closed tool_call policy) is loaded.",
	});
}
