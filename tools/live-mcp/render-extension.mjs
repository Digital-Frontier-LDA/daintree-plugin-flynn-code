// Modified from daintreehq/daintree v0.55.0 (19d3394aeca1f4ed764d5ac771f38419fbf88b1f)
// electron/services/launchMcp/renderLaunchMcp.ts
// Copyright 2025-2026 Greg Priday
// Apache License 2.0 (see LICENSES/Apache-2.0.txt)
// Removed TypeScript types and kept only the pi-mcp-extension renderer
// (lines 35, 56-76, 130-165, 176-185 and 328-351) for a loopback fixture.

import { writeFileSync } from "node:fs";

const LAUNCH_MCP_FILE_PLACEHOLDER = "{file}";

const SERVER_KEY_PATTERN = /^[A-Za-z0-9_-]+$/;
const ENV_VAR_PATTERN = /^[A-Z_][A-Z0-9_]*$/;

function assertUnique(servers) {
  const keys = new Set();
  const envVars = new Set();
  for (const server of servers) {
    if (!SERVER_KEY_PATTERN.test(server.key)) {
      throw new Error(`Invalid MCP server key: ${server.key}`);
    }
    if (!ENV_VAR_PATTERN.test(server.bearerEnvVar)) {
      throw new Error(`Invalid MCP bearer env var: ${server.bearerEnvVar}`);
    }
    if (keys.has(server.key)) throw new Error(`Duplicate MCP server key: ${server.key}`);
    if (envVars.has(server.bearerEnvVar)) {
      throw new Error(`Duplicate MCP bearer env var: ${server.bearerEnvVar}`);
    }
    keys.add(server.key);
    envVars.add(server.bearerEnvVar);
  }
}

function piExtensionModule(entries) {
  return [
    "// Daintree's MCP servers for one terminal, registered for this run only.",
    "// Written by Daintree and deleted when the terminal exits.",
    `const servers = ${JSON.stringify(entries, null, 2)};`,
    "",
    "export default function daintreeMcpServers(pi) {",
    "  const skipped = [];",
    "  for (const { name, bearerEnvVar, config } of servers) {",
    "    const bearer = process.env[bearerEnvVar];",
    "    if (!bearer) {",
    '      skipped.push(name + " (no credential in the environment)");',
    "      continue;",
    "    }",
    "    try {",
    '      pi.registerMcpServer(name, { ...config, headers: { Authorization: "Bearer " + bearer } });',
    "    } catch {",
    "      // Pi drops every registration of an extension whose factory throws, so",
    "      // one refused name must not cost the others. Pi's own message is left",
    "      // out of the notice: the config it was refusing carries the bearer.",
    '      skipped.push(name + " (refused by Pi)");',
    "    }",
    "  }",
    "  if (skipped.length === 0) return;",
    '  const notice = "Daintree MCP servers not added: " + skipped.join(", ");',
    "  let told = false;",
    '  pi.on("session_start", (_event, ctx) => {',
    "    if (told) return;",
    "    told = true;",
    '    if (ctx.hasUI) ctx.ui.notify(notice, "warning");',
    '    else process.stderr.write(notice + "\\n");',
    "  });",
    "}",
    "",
  ].join("\n");
}

function renderPiExtension(servers) {
  assertUnique(servers);
  // Registered servers connect beside the user's `mcp.json` ones, and a
  // same-named `mcp.json` server wins, so nothing the user set is replaced.
  const env = {};
  const entries = servers.map((server) => {
    env[server.bearerEnvVar] = server.bearer;
    return {
      name: server.key,
      bearerEnvVar: server.bearerEnvVar,
      config: {
        type: "http",
        url: server.url,
        ...(server.toolTimeoutSec !== undefined ? { timeout: server.toolTimeoutSec } : {}),
      },
    };
  });
  return {
    file: piExtensionModule(entries),
    args: ["--extension", LAUNCH_MCP_FILE_PLACEHOLDER],
    env,
  };
}

export function writeExtension(path, port, bearer) {
  // v0.55.0 electron/services/McpPaneConfigService.ts:33-34,317-328
  // shared/config/mcpClientConfigs.ts:94-96 and mcpConfirmWindow.ts:16-47,84
  const { file, args, env } = renderPiExtension([{
    key: "daintree",
    url: `http://127.0.0.1:${port}/mcp`,
    bearer,
    bearerEnvVar: "DAINTREE_MCP_TOKEN",
    toolTimeoutSec: 640,
  }]);
  writeFileSync(path, file, { mode: 0o600, flag: "wx" });
  return { args: args.map(arg => arg === LAUNCH_MCP_FILE_PLACEHOLDER ? path : arg), env };
}
