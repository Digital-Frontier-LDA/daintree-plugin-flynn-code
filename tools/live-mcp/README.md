# Live launch MCP probe

Linux only. Use a disposable runner with loopback up and external networking
disabled. Install Node.js 22.19 or newer, the Node-based `flynn` CLI, util-linux
`script`, GNU `timeout` and procps `ps`. No Daintree, login or API key is needed.

```sh
FLYNN_BIN=/absolute/path/to/flynn sh tools/live-mcp/run.sh
```

The runner prints the private results directory. Read `summary.txt` there.
Any FAIL returns a nonzero exit. Each print-mode run gets a new home, project,
temporary directory and pair of loopback servers. Flynn uses a built-in model
selector with startup networking off. A Node preload routes chat completions
to the fake model, including in ultra children. It leaves local MCP requests
intact. This tests the extension with a simulated model transport.

The model looks up and calls the echo tool through `codemode`. The untrusted
project has a disabled same-name server that must be ignored. In ultra only
the child gets the echo request. A completed child can report the tool present
or absent. Failure to run a child is inconclusive and fails the case.
`--no-mcp` must produce zero TCP connections to the MCP server.

The harness samples argv with `ps` during each recording and scans the run tree
for both generated keys before cleanup. Sampling can miss short-lived processes.
A repeat must pass cleanly, fail the same scan on exactly one planted file in
its home, then pass again after removal. Clean runs keep PTY recordings, fixed
event logs, script diagnostics and generated extensions alongside the summary.
Delete the results directory when finished.
