# Live launch MCP probe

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
  trust; Daintree starts an interactive terminal instead, which is checked on
  the hosted runner. The same echo result passes under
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
