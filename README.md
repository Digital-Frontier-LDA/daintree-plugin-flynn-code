# Flynn Code for Daintree

This plugin adds [Flynn Code](https://www.npmjs.com/package/@digitalfrontier/flynn-code), Digital Frontier's terminal coding agent, to Daintree as an agent you can launch by name.

It is a set of declarations with no code of its own: an agent entry, an icon and one skill. It does not install the Flynn CLI or change its settings.

## Requirements

- Daintree 0.55.0 or later.
- Flynn Code **[minimum version to be confirmed]** or later for opening prompts.
- The `flynn` CLI from npm, which needs Node.js 22.19 or later:

  ```sh
  npm install -g @digitalfrontier/flynn-code
  ```

- A Flynn account. You sign in with `/login` inside Flynn Code.

## Install

These steps apply after the v0.3.0 release. Before it, the catalog does not offer this version.

1. In Daintree, open **Settings → Plugins → Add a catalog** and paste:

   ```
   https://digital-frontier-lda.github.io/daintree-harness-catalog/catalog.json
   ```

2. Install **Flynn Code** and approve agent registration, the only capability it requests.
3. Launch **Flynn Code** from the agent picker.
4. In the new pane, run `/login` and choose **Sign in with Flynn** to sign in through your browser, or choose to paste an API key from [flynn.digitalfrontier.so/keys](https://flynn.digitalfrontier.so/keys).

Flynn Code saves the key it uses. The plugin does not read or store it.

## What it declares

| Area | Declaration |
|---|---|
| Finding the CLI | `flynn` on PATH, the npm package, or `~/.local/bin/flynn` (`%USERPROFILE%\.local\bin\flynn.exe` on Windows) |
| Launch | `flynn --tui-mode regular`, so Flynn Code runs in the normal terminal view |
| Opening prompt | Both modes pass the text as one literal argument to `-msg`, even when it starts with `-` or `@`. For headless launches, Daintree adds `--print` before `-msg` so Flynn Code runs in print mode and exits after the reply. |
| Working state | The `Working` line Flynn Code draws in its input border |
| Resume | Daintree assigns a session ID at launch and reopens the pane with the same `--session-id`. Flynn Code opens that session, or starts an empty one under the same ID if nothing was saved. `--continue` opens the latest session in the directory |
| Skill | `operating-flynn`, which tells other agents how to run Flynn Code |

## Daintree MCP server

Opening prompts require Flynn Code **[minimum version to be confirmed]** or later, and older versions stop with `Error: Unknown option: -msg` and start nothing.

First enable Daintree’s MCP server in **Settings → MCP server**. Without it, **Core** and **Full** have no effect. Then choose **Core** or **Full** in **Project settings → General → Agent integrations** to give Flynn Code access to Daintree’s own tools.

**Warning:** With **Core** or **Full**, Daintree’s tools are available even if you refused or never granted project trust for the folder. Text in the repository could lead the agent to use those tools. For repositories you don’t know, choose **Off** in **Project settings → General → Agent integrations**.

At launch, Daintree loads a temporary extension to register its MCP server with Flynn Code. The same extension also registers the MCP servers of other loaded plugins with agent access in the project. As long as Daintree’s MCP server is enabled, those plugin servers are available even when **Agent integrations** is **Off**. Manage access in **Project settings → Plugins → Agent tools**. Changes apply to new panes.

Daintree passes each server key only through the pane’s environment, so programs the agent starts in that pane can read it. The command line and extension file contain no keys. To disable all MCP servers for one launch, add Flynn Code’s `--no-mcp` flag.

In ultra mode, subagents can use the Daintree server too, with the same rights as the pane that started them.

## Known limits

- Only the `Working` line is declared. Retrying, compacting and summarizing have no pattern of their own.

## Worker guard

The [`guard/`](https://github.com/Digital-Frontier-LDA/daintree-plugin-flynn-code/tree/main/guard) folder of this repository holds an optional Flynn Code extension that limits which tools and shell commands a worker session may call. It is not part of the installed plugin, and the plugin does not need it.

The guard checks tool names and the command word of each part of a shell command. It refuses `flynn` itself and other listed agent CLIs, listed interpreters, package runners, `curl`, `wget` and wrappers, and any command word written with quotes, backslashes or variables. It does not check what an allowed command runs. It is not a sandbox and has not been proven in a live session. Read its README before you rely on it.

## License

MIT, see [LICENSE](LICENSE). Copyright (c) 2026 Digital Frontier. Flynn Code is Digital Frontier's fork of [Pi](https://github.com/earendil-works/pi) by Earendil Inc., whose copyright notice the license also keeps.
