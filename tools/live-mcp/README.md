# Live launch MCP probe

## Hosted check

Start **Flynn live check** manually with a reviewed plugin ref containing
this harness and the expected npm `sha512-` integrity for the exact Flynn
Code version; the version has no default and must be one that accepts
`-msg`. Daintree defaults to v0.55.0. Only `summary.txt` is uploaded, for seven days.

The workflow sets `DAINTREE_DIR` to a disposable checkout with its npm
dependencies installed. The harness packs the plugin and runs
`daintree-steps.ts` with that checkout's Vitest. Daintree installs the
archive, registers the agent and builds the commands, including the
interactive opening prompt. The harness supplies the desktop services,
loopback coordinates and generated bearer. It follows Daintree's terminal
spawn condition for rendering MCP arguments. It never starts Electron.

The interactive cases run the saved commands under `script`. The offline
model and tool selection are Daintree custom flags. Launch, Off and restart
use `--approve` in throwaway projects. Launch must list and call the Core
server's echo tool. Off has no plugin access and must omit the extension,
report the tool absent and make zero MCP connections. Restart shares the
launch home and project. Its new model request must include the earlier
exchange, and a fresh server must answer another call.

The two trust cases use separate new homes and projects without a trust
override. The harness checks the temporary paths before answering the
visible project question. It checks the cursor after each arrow key and
presses Enter only when the exact `Trust` or `Do not trust` option is selected.
The summary records the question, visible choices, whether the echo tool
was visible, and server activity before the answer. A listing shows
server discovery. Only a successful tool call
proves the agent can use it. Afterward the session must report the chosen
trust state. Yes must yield an echo. No must yield either an echo or an
explicit absent result from the model's tool lookup. A missing prompt,
unknown result or timeout fails. Each project contains a made-up note in
`AGENTS.md`, and the `notice` field reports `chose-not`, `nobody-yet` or `none`.
The harness checks all output after the answer, requiring the `chose-not`
notice for `AGENTS.md` after `Do not trust` and failing on any `Not used, because`
notice after `Trust`.
Raw frames stay in temporary storage.

## Standalone print cases

Linux only. Use a disposable runner with loopback up and external networking
disabled. Install Node.js 22.19 or newer, the Node-based `flynn` CLI, util-linux
`script`, GNU `timeout` and procps `ps`. No Daintree, login or API key is needed.

```sh
FLYNN_BIN=/absolute/path/to/flynn sh tools/live-mcp/run.sh
```

The runner prints the private results directory. Read `summary.txt` there.
Any FAIL returns a nonzero exit. Each print-mode run gets a new home,
temporary directory and pair of loopback servers. Only the two runs in (b)
share a project. Flynn uses a built-in model
selector with startup networking off. A Node preload routes chat completions
to the fake model, including in ultra children. It leaves local MCP requests
intact. This tests the extension with a simulated model transport.

The model looks up and calls the echo tool through `codemode`. Case (a)
approves the project and requires a successful echo.

Case (b) uses a project with a disabled `daintree` server in `.flynn/mcp.json`.
Flynn must ignore that local entry while the project is untrusted. A separate
extension in each disposable home records `ctx.isProjectTrusted()` at session
start in `mcp.log`, alongside the server's TCP connection events.

- **Explicit refusal** uses `--no-approve`. Flynn must report an untrusted
  project before the first connection, list the launch extension's tool and
  answer with one echo call.
- **Never trusted** starts with no saved decision and neither `--approve` nor
  `--no-approve`, in print mode (`--print`), where Flynn Code never asks about
  trust. The hosted check also exercises interactive starts.
  The same echo result passes under
  the same trust condition. If Flynn asks `Trust project folder?`, the probe
  supplies no answer. That path passes only on a clean exit with no model
  request and zero MCP connections.

Both runs record the exit status, listing, call count, prompt, trust before
contact and connection count. Unexpected trust or a 60-second timeout fails
the run, even if a prompt appeared.

In (c) only the ultra child gets the echo request. It must answer using the
tool and the parent must finish delegation. A missing tool or child fails.
In (d) `--no-mcp` must produce zero TCP connections to the MCP server.

The harness samples argv with `ps` during each recording and scans the run tree
for both generated keys before cleanup. Sampling can miss short-lived processes.
A repeat must pass cleanly, fail the same scan on exactly one planted file in
its home, then pass again after removal. Clean runs keep PTY recordings, fixed
event logs, script diagnostics and generated extensions alongside the summary.
Delete the results directory when finished.
