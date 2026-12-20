import { describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
const projectRoot = resolve(import.meta.dir, "..");
const installerPath = join(projectRoot, "scripts/install.sh");
const staleEntrypointName = ["ai", "toolkit", "quality.ts"].join("-");
const staleRootModuleNames = [
  "quality-hook-service.ts",
  "circuit-breaker-store.ts",
  "check-source-code-path.ts",
  "quality-settings.ts",
  "quality-tool-availability.ts",
  "repository-quality-settings-store.ts",
  "resolve-repository-root.ts",
];
const unrelatedTypeScriptName = "unrelated-extension.ts";
const unrelatedLegacyLikeName = "ai-legacy-quality.ts";
type InstalledExtensionAPI = {
  readonly commands: Map<string, unknown>;
  readonly events: string[];
  readonly handlers: Map<string, unknown>;
  readonly exec: (...args: unknown[]) => Promise<{ code: number; stdout: string; stderr: string }>;
  readonly ui: { notify: (...args: unknown[]) => void };
  on(event: string, handler: unknown): void;
  registerCommand(name: string, command: unknown): void;
};

function createInstalledExtensionAPI(): InstalledExtensionAPI {
  const commands = new Map<string, unknown>();
  const events: string[] = [];
  const handlers = new Map<string, unknown>();
  return {
    commands,
    events,
    handlers,
    exec: async () => ({ code: 0, stdout: "", stderr: "" }),
    ui: { notify: () => {} },
    on: (event, handler) => {
      events.push(event);
      handlers.set(event, handler);
    },
    registerCommand: (name, command) => {
      commands.set(name, command);
    },
  };
}



async function installedRuleFiles(destination: string): Promise<string[]> {
  return (await readdir(destination)).filter((file) => file.endsWith(".yml")).sort();
}



async function installNormalMode(): Promise<void> {
  const home = await mkdtemp(join(tmpdir(), "bene-quality-hook-home-"));
  try {
    const destinations = [
      join(home, ".pi", "agent", "extensions"),
      join(home, ".omp", "agent", "hooks", "post"),
    ];
    await Promise.all(
      destinations.map(async (destination) => {
        await mkdir(destination, { recursive: true });
        for (const staleRootModuleName of staleRootModuleNames) {
          await writeFile(join(destination, staleRootModuleName), "export default {};\n");
        }
        await writeFile(
          join(destination, staleEntrypointName),
          "export default {};\n",
        );
        await writeFile(join(destination, unrelatedTypeScriptName), "export default {};\n");
        await writeFile(join(destination, unrelatedLegacyLikeName), "export default {};\n");
      }),
    );

    const installerProcess = Bun.spawn(["bash", installerPath], {
      env: { ...globalThis.process.env, HOME: home },
      stdout: "pipe",
      stderr: "pipe",
    });

    expect(await installerProcess.exited).toBe(0);

    const sourceRules = await installedRuleFiles(
      join(projectRoot, "src", "external-tools", "semgrep", "rules"),
    );
    for (const destination of destinations) {
      expect((await readdir(destination)).sort()).toEqual(
        [
          "ai-legacy-quality.ts",
          "bene-quality.ts",
          "external-tools",
          "unrelated-extension.ts",
        ],
      );
      expect(
        await installedRuleFiles(join(destination, "external-tools", "semgrep", "rules")),
      ).toEqual(sourceRules);
      const installedModule = await import(
        pathToFileURL(join(destination, "bene-quality.ts")).href,
      );
      expect(typeof installedModule.default).toBe("function");
      const host = createInstalledExtensionAPI();
      installedModule.default(host, undefined, () => []);
      expect(host.commands.has("bene")).toBe(true);
      expect(host.handlers.has("tool_result")).toBe(true);
    }
  } finally {
    await rm(home, { recursive: true, force: true });
  }
}

async function installDevelopmentMode(): Promise<void> {
  const home = await mkdtemp(join(tmpdir(), "bene-quality-dev-home-"));
  const devDirectory = await mkdtemp(join(tmpdir(), "bene-quality-dev-install-"));
  try {
    const destinations = [
      join(home, ".pi", "agent", "extensions"),
      join(home, ".omp", "agent", "hooks", "post"),
    ];

    const installerProcess = Bun.spawn(["bash", installerPath, "--dev"], {
      env: {
        ...globalThis.process.env,
        HOME: home,
        BENE_DEV_INSTALL_DIR: devDirectory,
      },
      stdout: "pipe",
      stderr: "pipe",
    });

    expect(await installerProcess.exited).toBe(0);
    const output = await new Response(installerProcess.stdout).text();
    expect(output).toContain(`Entrypoint: ${join(devDirectory, "bene-quality-dev.ts")}`);
    expect(output).toContain(
      `Rules: ${join(devDirectory, "external-tools", "semgrep", "rules")}`,
    );
    expect(output).toContain(`Manual import path: ${join(devDirectory, "bene-quality-dev.ts")}`);
    for (const destination of destinations) {
      expect(await Bun.file(destination).exists()).toBe(false);
    }

    const installedModule = await import(
      pathToFileURL(join(devDirectory, "bene-quality-dev.ts")).href,
    );
    const host = createInstalledExtensionAPI();
    installedModule.default(host);
    expect(host.commands.has("bene")).toBe(true);
    const nodeProcess = Bun.spawn(
      [
        "node",
        "--input-type=module",
        "-e",
        "const loaded = await import(process.argv[1]); if (typeof loaded.default !== 'function') process.exit(1);",
        join(devDirectory, "bene-quality-dev.ts"),
      ],
      { stdout: "pipe", stderr: "pipe" },
    );
    expect(await nodeProcess.exited).toBe(0);
    expect(host.handlers.has("tool_result")).toBe(false);
  } finally {
    await Promise.all(
      [home, devDirectory].map((directory) =>
        rm(directory, { recursive: true, force: true }),
      ),
    );
  }
}

describe("install.sh", () => {
  test.concurrent("removes owned stale TypeScript files and preserves unrelated files", installNormalMode);
  test.concurrent(
    "installs a command-only development entrypoint outside hook directories",
    installDevelopmentMode,
  );
});
