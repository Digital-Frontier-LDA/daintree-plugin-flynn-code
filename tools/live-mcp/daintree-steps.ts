// Copied into electron/services/__tests__ in the disposable Daintree checkout.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { computeArchiveHash } from "../PluginArchive.js";
import { PluginService } from "../PluginService.js";
import { resolveLaunchPluginsReport } from "../pluginAgentMcp/launchPlugins.js";
import { LAUNCH_MCP_FILE_PLACEHOLDER, renderLaunchMcp } from "../launchMcp/renderLaunchMcp.js";
import { getEffectiveAgentConfig } from "../../../shared/config/agentRegistry.js";
import { buildMcpServerUrl } from "../../../shared/config/mcpClientConfigs.js";
import { MCP_CONFIRMABLE_CALL_MAX_MS } from "../../../shared/config/mcpConfirmWindow.js";
import { resolveDaintreeMcpTier } from "../../../shared/types/project.js";
import { buildResumeCommand } from "../../../shared/types/agentSettings.js";
import { buildAgentLaunchPlan } from "../../../shared/utils/agentLaunchPlan.js";
import { readAgentLaunchCommand } from "../../../shared/utils/agentLaunchCommand.js";
import { quoteCommandArg } from "../../../shared/utils/shellEscape.js";

// Supply the desktop services as in Daintree's installer tests. Keep the
// installer, agent registry, launch planner and MCP renderer real.
const store = vi.hoisted(() => new Map<string, unknown>());
vi.mock("electron", async () => {
  const { default: pkg } = await import("../../../package.json");
  return {
    app: { getVersion: () => pkg.version, getPath: () => process.env.DAINTREE_USER_DATA },
    ipcMain: { on: vi.fn(), removeListener: vi.fn() },
  };
});
vi.mock("../../store.js", () => ({ store }));
vi.mock("../../window/windowRef.js", () => ({
  getWindowRegistry: () => null,
  getProjectViewManager: () => null,
  getMainWindow: () => null,
}));
vi.mock("../../ipc/utils.js", () => ({ broadcastToRenderer: vi.fn() }));
vi.mock("../ProjectStore.js", () => ({ projectStore: { getCurrentProject: () => null } }));
vi.mock("../PluginMcpSupervisor.js", () => ({
  getPluginMcpSupervisor: () => ({ shutdown: async () => {}, removeStatesWhere: vi.fn() }),
}));
vi.mock("../plugin-mcp/instances.js", () => ({
  getPluginMcpConsentService: () => ({ revokeAllForPlugin: () => true }),
  getPluginMcpRateLimiter: () => ({ dropPlugin: vi.fn() }),
}));
vi.mock("../plugin-capability/instances.js", () => ({
  getPluginCapabilityConsentService: () => ({
    listGrantsForPlugin: () => [],
    revokeAllForPlugin: () => true,
  }),
}));

const root = process.env.LIVE_ROOT!;
const ports = JSON.parse(process.env.LIVE_PORTS!);
const bearer = process.env.LIVE_BEARER!;
const agentId = "flynn";
const pluginId = "digitalfrontier.flynn";
const output = { mode: 0o600, flag: "wx" };

async function plan(ask: boolean) {
  const customFlags = "--offline --model flynn/qwen3.8-27b-instruct --tools codemode";
  const launch = await buildAgentLaunchPlan({
    agentId, agentConfig: getEffectiveAgentConfig(agentId), isAgent: true,
    worktreeId: null, ccrPresets: [], projectPresets: [],
    presetInventory: { ccr: true, project: true },
    settings: { agents: { flynn: { customFlags: ask ? customFlags : customFlags + " --approve" } } },
    options: { interactive: true, prompt: "Find a moonberry." },
    shellDialect: "posix",
    resolveBaseCommand: command => command,
    getCliDetail: async () => undefined,
    getClipboardDirectory: async () => undefined,
  });
  expect(launch.assignedSessionId).toBeTruthy();
  expect(launch.command).toBeTruthy();
  return launch;
}

async function save(name: string, command: string, session: string) {
  const dir = join(root, name);
  const tier = resolveDaintreeMcpTier({ daintreeMcpTier: name === "off" ? "off" : "core" });
  const project = join(root, name === "restart" ? "launch" : name, "project");
  const access = await resolveLaunchPluginsReport("a".repeat(64), project);
  expect(access.noAccess).toBe(true);
  expect(access.plugins).toHaveLength(0);

  // Normal terminal spawn skips rendering altogether with no servers.
  // Provide the loopback listener and in-memory test bearer in place of
  // McpPaneConfigService's listener coordinates and per-pane credential.
  const path = join(dir, "launch.mjs");
  if (tier !== "off" || access.plugins.length > 0) {
    const injection = getEffectiveAgentConfig(agentId)!.capabilities!.launchMcp!;
    expect(injection.format).toBe("pi-mcp-extension");
    const rendered = renderLaunchMcp(injection, [{
      key: "daintree", url: buildMcpServerUrl(ports[name]),
      bearer, bearerEnvVar: "DAINTREE_MCP_TOKEN",
      toolTimeoutSec: Math.ceil(MCP_CONFIRMABLE_CALL_MAX_MS / 1000),
    }]);
    expect(Object.keys(rendered.env)).toEqual(["DAINTREE_MCP_TOKEN"]);
    expect(rendered.env.DAINTREE_MCP_TOKEN === bearer).toBe(true);
    expect(rendered.file!.includes(bearer)).toBe(false);
    writeFileSync(path, rendered.file!, output);
    const args = rendered.args.map(arg => arg.replaceAll(LAUNCH_MCP_FILE_PLACEHOLDER, path));
    command += " " + args.map(arg => quoteCommandArg(arg, "/bin/sh")).join(" ");
  }
  expect(command.includes(bearer)).toBe(false);
  const args = readAgentLaunchCommand(command, agentId)!.args;
  const values = (flag: string) => args.flatMap((arg, i) => arg === flag ? [args[i + 1]] : []);
  expect(values("--session-id")).toEqual([session]);
  expect(values("--extension")).toEqual(name === "off" ? [] : [path]);
  expect(values("-msg")).toEqual(name === "restart" ? [] : ["Find a moonberry."]);
  expect(args).not.toContain("--print");
  if (name.startsWith("trust-")) {
    expect(args).not.toContain("--approve");
    expect(args).not.toContain("--no-approve");
  }
  writeFileSync(join(dir, "command"), command, output);
}

it("installs the Flynn plugin and prepares interactive launches and a pane restart", async () => {
  const plugins = join(root, "plugins");
  const service = new PluginService(plugins);
  try {
    const archive = join(root, "flynn.dntr");
    const archiveHash = await computeArchiveHash(archive);
    expect(await service.installPlugin(archive, {
      expected: { kind: "install", pluginId, archiveHash },
    })).toEqual({ status: "installed", pluginId });
    expect(readFileSync(join(plugins, pluginId, "plugin.json"), "utf8"))
      .toBe(readFileSync(join(process.env.PLUGIN_DIR!, "plugin.json"), "utf8"));
    expect(getEffectiveAgentConfig(agentId)?.command).toBe(agentId);
    writeFileSync(join(root, "installed"), pluginId, output);

    for (const name of ["launch", "off", "trust-yes", "trust-no"]) {
      const launch = await plan(name.startsWith("trust-"));
      const session = launch.assignedSessionId!;
      await save(name, launch.command!, session);
      if (name === "launch") {
        const restart = buildResumeCommand(agentId, session, launch.launchFlags);
        expect(restart).toBeTruthy();
        await save("restart", restart!, session);
      }
    }
  } finally {
    service.dispose();
    store.clear();
  }
}, 60_000);
