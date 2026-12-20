import { afterEach, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import qualityHook, * as qualityHookEntrypoint from "../src/bene-quality.ts";
import { RepositoryCodeQualityRulesStore } from "../src/external-tools/semgrep/repository-code-quality-rules-store.ts";
import { checkSourceCodePath } from "../src/quality/check-source-code-path.ts";
import { QualitySettingsStore } from "../src/settings/quality-settings.ts";
import { findMissingQualityTools } from "../src/external-tools/availability.ts";
import { getQualityMenuItems } from "../src/presentation/quality-menu.ts";

type Notification = {
  message: string;
  type: "info" | "warning" | "error";
};

type CommandContext = {
  cwd: string;
  ui?: {
    notify(message: string, type?: Notification["type"]): void;
    select?(title: string, options: string[]): Promise<string | undefined>;
    input?(title: string, placeholder?: string): Promise<string | undefined>;
    editor?(title: string, prefill?: string): Promise<string | undefined>;
    custom?<T>(
      factory: (...args: unknown[]) => {
        render(width: number): string[];
        handleInput(data: string): void;
        invalidate(): void;
      },
      options?: { overlay?: boolean },
    ): Promise<T | undefined>;
  };
};

type CommandRegistration = {
  description?: string;
  getArgumentCompletions?: (
    prefix: string,
  ) => Array<{ value: string; label: string; description?: string }> | null;
  handler(args: string, context: CommandContext): Promise<void>;
};

type ToolResultHandler = (
  event: {
    isError?: boolean;
    toolName: string;
    input: Record<string, unknown>;
    content: Array<{ type: string; text?: string }>;
  },
  context: { cwd: string; sessionId?: string },
) => Promise<unknown>;

type CheckerCall = {
  command: string;
  args: string[];
  options: { cwd: string };
};

type FakeExtensionHost = {
  api: Parameters<typeof qualityHook>[0];
  actions: string[];
  commands: Map<string, CommandRegistration>;
  handlers: Map<string, ToolResultHandler>;
  calls: CheckerCall[];
  notifications: Notification[];
  editorPrefills: string[];
  selectOptions: string[][];
  customPanels: string[][];
  startupNotifications: Notification[];
};

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) => rm(directory, { recursive: true })),
  );
});

function createFakeExtensionHost(): FakeExtensionHost {
  const actions: string[] = [];
  const commands = new Map<string, CommandRegistration>();
  const handlers = new Map<string, ToolResultHandler>();
  const calls: CheckerCall[] = [];
  const notifications: Notification[] = [];
  const editorPrefills: string[] = [];
  const selectOptions: string[][] = [];
  const customPanels: string[][] = [];
  const startupNotifications: Notification[] = [];
  const api = {
    exec: async (command: string, args: string[], options: { cwd: string }) => {
      calls.push({ command, args, options });
      return { code: 0, stdout: "", stderr: "" };
    },
    ui: {
      notify: (message: string, type: Notification["type"] = "info") => {
        startupNotifications.push({ message, type });
      },
    },
    on: (event: string, handler: unknown) => {
      actions.push(`on:${event}`);
      handlers.set(event, handler as ToolResultHandler);
    },
    registerCommand: (name: string, command: CommandRegistration) => {
      actions.push(`registerCommand:${name}`);
      commands.set(name, command);
    },
  } as unknown as FakeExtensionHost["api"];
  return {
    api,
    actions,
    commands,
    handlers,
    calls,
    notifications,
    editorPrefills,
    selectOptions,
    customPanels,
    startupNotifications,
  };
}

function commandFor(host: FakeExtensionHost): CommandRegistration {
  const command = host.commands.get("bene");
  if (!command) throw new Error("bene command was not registered");
  return command;
}
function registerTestHook(
  host: FakeExtensionHost,
  settingsStore?: QualitySettingsStore,
  repositoryRulesStore?: RepositoryCodeQualityRulesStore,
): void {
  if (repositoryRulesStore) {
    qualityHookEntrypoint.registerBeneCommand(host.api, settingsStore, repositoryRulesStore);
    return;
  }
  qualityHook(host.api, settingsStore, () => []);
}



function commandContext(host: FakeExtensionHost): CommandContext {
  return {
    cwd: process.cwd(),
    ui: {
      notify: (message, type = "info") => {
        host.notifications.push({ message, type });
      },
    },
  };
}

function menuContext(
  host: FakeExtensionHost,
  choice: string,
  value?: string,
  cwd = process.cwd(),
  choices: string[] = [],
): CommandContext {
  return {
    cwd,
    ui: {
      notify: (message, type = "info") => {
        host.notifications.push({ message, type });
      },
      select: async (_title, options) => {
        host.selectOptions.push(options);
        return choices.shift() ?? choice;
      },
      input: async () => value,
      editor: async (_title, prefill) => {
        host.editorPrefills.push(prefill ?? "");
        return value;
      },
      custom: async (factory) => {
        const component = factory(undefined, undefined, undefined, () => undefined);
        host.customPanels.push(component.render(120));
        return undefined;
      },
    },
  };
}

function writeEvent(): {
  isError: false;
  toolName: string;
  input: { path: string };
  content: Array<{ type: string; text?: string }>;
} {
  return {
    isError: false,
    toolName: "write",
    input: { path: "src/main.py" },
    content: [{ type: "text", text: "write complete" }],
  };
}

async function dispatchWrite(host: FakeExtensionHost, cwd: string): Promise<void> {
  const handler = host.handlers.get("tool_result");
  if (!handler) throw new Error("tool_result handler was not registered");
  await handler(writeEvent(), { cwd, sessionId: "test-session" });
}

describe("bene-quality", () => {
  test("exports the hook registration function", () => {
    expect(typeof qualityHook).toBe("function");
  });
  test("keeps settings available but skips quality enforcement when tools are missing", () => {
    const host = createFakeExtensionHost();
    qualityHook(host.api, undefined, () => [
      "lizard",
      "semgrep",
    ]);

    expect(host.actions).toEqual(["registerCommand:bene"]);
    expect(host.handlers.has("tool_result")).toBe(false);
    expect(host.startupNotifications).toHaveLength(1);
    expect(host.startupNotifications[0]).toMatchObject({ type: "error" });
    expect(host.startupNotifications[0]?.message).toContain(
      "python3 -m pip install --user lizard",
    );
    expect(host.startupNotifications[0]?.message).toContain(
      "python3 -m pip install --user semgrep",
    );
  });

  test("registers quality enforcement when all tools are available", () => {
    const host = createFakeExtensionHost();
    qualityHook(host.api, undefined, () => []);

    expect(host.actions).toEqual(["registerCommand:bene", "on:tool_result"]);
    expect(host.startupNotifications).toHaveLength(0);
  });

  test("re-exports the source predicate", () => {
    expect(qualityHookEntrypoint.checkSourceCodePath).toBe(checkSourceCodePath);
    expect(qualityHookEntrypoint.checkSourceCodePath("src/main.py")).toBe(true);
  });

  test("registers settings before the tool-result handler and uses the injected path", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-entrypoint-"));
    temporaryDirectories.push(directory);
    const configPath = join(directory, "settings", "code-quality-hook.json");
    const host = createFakeExtensionHost();
    registerTestHook(host, new QualitySettingsStore({ configPath }));

    expect(host.actions).toEqual(["registerCommand:bene", "on:tool_result"]);
    expect(commandFor(host).description).toBe(
      "Inspect or change Bene quality hook settings",
    );

    await commandFor(host).handler("show", commandContext(host));

    expect(host.notifications[host.notifications.length - 1]?.type).toBe("info");
    expect(host.notifications[host.notifications.length - 1]?.message).toContain(configPath);
    expect(host.notifications[host.notifications.length - 1]?.message).toContain(
      "max-complexity=5",
    );
  });
  test("offers subcommand and setting completions", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-entrypoint-"));
    temporaryDirectories.push(directory);
    const host = createFakeExtensionHost();
    registerTestHook(
      host,
      new QualitySettingsStore({
        configPath: join(directory, "settings", "code-quality-hook.json"),
      }),
    );

    const completions = commandFor(host).getArgumentCompletions;
    expect(completions?.("s")?.map((item) => item.value)).toEqual(["show", "set"]);
    expect(completions?.("rules")?.map((item) => item.value)).toEqual(["rules"]);
    expect(completions?.("set m")?.map((item) => item.value)).toEqual([
      "max-complexity",
      "max-function-length",
      "max-arguments",
    ]);
    expect(completions?.("reset c")?.map((item) => item.value)).toEqual([
      "circuit-breaker-threshold",
      "circuit-breaker-state-path",
    ]);
    expect(completions?.("repo ")?.map((item) => item.value)).toEqual([
      "menu",
      "show",
      "set",
      "reset",
    ]);
    expect(completions?.("repo set m")?.map((item) => item.value)).toEqual([
      "max-complexity",
      "max-function-length",
      "max-arguments",
    ]);
  });
  test("persists repository-specific quality settings through the repo command", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-repo-command-"));
    temporaryDirectories.push(directory);
    await mkdir(join(directory, ".git"));
    const host = createFakeExtensionHost();
    registerTestHook(host, new QualitySettingsStore({
      configPath: join(directory, "global", "code-quality-hook.json"),
    }));
    const context = { ...commandContext(host), cwd: directory };

    await commandFor(host).handler("repo set max-complexity 9", context);
    await commandFor(host).handler("repo show", context);
    await dispatchWrite(host, directory);
    expect(host.calls.find((call) => call.command === "lizard")?.args).toContain("9");

    expect(host.notifications.at(-1)?.message).toContain("max-complexity=9");
    expect(
      JSON.parse(
        await readFile(join(directory, ".bene", "code-quality-hook.json"), "utf8"),
      ),
    ).toEqual({ "max-complexity": 9 });
  });
  test("shows resolved settings as a read-only menu", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-entrypoint-"));
    temporaryDirectories.push(directory);
    const host = createFakeExtensionHost();
    registerTestHook(
      host,
      new QualitySettingsStore({
        configPath: join(directory, "settings", "code-quality-hook.json"),
      }),
    );

    await commandFor(host).handler("", menuContext(host, "Show current settings"));

    expect(host.customPanels).toHaveLength(1);
    expect(host.customPanels[0]).toEqual(
      expect.arrayContaining([
        "Bene quality settings (read-only)",
        "max-complexity=5",
        "max-function-length=50",
        "max-arguments=5",
        "circuit-breaker-threshold=3",
        "circuit-breaker-state-path=(unset)",
        `Config: ${join(directory, "settings", "code-quality-hook.json")}`,
      ]),
    );
    expect(host.notifications).toHaveLength(0);
  });
  test("passes the shared menu labels to the host selection UI in order", async () => {
    const host = createFakeExtensionHost();
    registerTestHook(host);

    await commandFor(host).handler("", menuContext(host, "Show current settings"));

    expect(host.selectOptions[0]).toEqual(
      getQualityMenuItems().map((item) => item.label),
    );
  });
  test("offers bundled code quality rules through the interactive menu", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-entrypoint-"));
    temporaryDirectories.push(directory);
    const host = createFakeExtensionHost();
    registerTestHook(
      host,
      new QualitySettingsStore({
        configPath: join(directory, "settings", "code-quality-hook.json"),
      }),
    );

    await commandFor(host).handler("", menuContext(host, "Customize code quality rules"));

    expect(host.selectOptions[0]).toContain("Customize code quality rules");
    expect(host.selectOptions[1]).toContain("python");
  });
  test("customizes repository Lizard settings through the interactive menu", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-entrypoint-"));
    temporaryDirectories.push(directory);
    await mkdir(join(directory, ".git"));
    const host = createFakeExtensionHost();
    registerTestHook(
      host,
      new QualitySettingsStore({
        configPath: join(directory, "settings", "code-quality-hook.json"),
      }),
    );

    await commandFor(host).handler(
      "",
      menuContext(
        host,
        "Customize quality settings in this repository",
        "9",
        directory,
        ["Customize quality settings in this repository", "max-complexity"],
      ),
    );

    expect(
      JSON.parse(
        await readFile(join(directory, ".bene", "code-quality-hook.json"), "utf8"),
      ),
    ).toEqual({ "max-complexity": 9 });
  });

  test("marks repository rules and asks for confirmation before persisting", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-entrypoint-"));
    temporaryDirectories.push(directory);
    const installed = join(directory, "installed");
    await mkdir(installed);
    await writeFile(
      join(installed, "bash.yml"),
      "rules:\n  - id: no-dynamic-eval\n    languages: [bash]\n    pattern: eval(...)\n",
    );
    const repositoryRulesStore = new RepositoryCodeQualityRulesStore(
      installed,
      async () => ({ code: 0, stdout: "", stderr: "" }),
    );
    const host = createFakeExtensionHost();
    registerTestHook(host, undefined, repositoryRulesStore);

    await commandFor(host).handler(
      "",
      menuContext(
        host,
        "Persist code quality rules in this repository",
        undefined,
        directory,
        [
          "Persist code quality rules in this repository",
          "[ ] bash.yml:no-dynamic-eval",
          "Done",
          "Confirm",
        ],
      ),
    );
    expect(host.selectOptions[1]).toContain("[ ] bash.yml:no-dynamic-eval");
    expect(host.selectOptions[2]).toContain("[x] bash.yml:no-dynamic-eval");
    expect(host.selectOptions[3]).toEqual(["Confirm", "Cancel"]);
    await expect(readFile(join(directory, ".bene", "code-quality-rules", "bash.yml"), "utf8")).resolves.toContain(
      "id: no-dynamic-eval",
    );
    expect(host.notifications).toEqual([
      { message: "Persisted selected code quality rules in this repository", type: "info" },
    ]);
  });

  test("opens a portable settings menu and applies the selected value", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-entrypoint-"));
    temporaryDirectories.push(directory);
    const host = createFakeExtensionHost();
    registerTestHook(
      host,
      new QualitySettingsStore({
        configPath: join(directory, "settings", "code-quality-hook.json"),
      }),
    );

    await commandFor(host).handler(
      "",
      menuContext(host, "Set max-complexity", "9"),
    );
    await dispatchWrite(host, directory);

    expect(host.calls[0]?.args.slice(0, 2)).toEqual(["-C", "9"]);
    expect(host.editorPrefills).toEqual(["5"]);
    expect(host.customPanels[0]).toEqual(
      expect.arrayContaining(["Set max-complexity=9", "max-complexity=9"]),
    );
    expect(host.notifications).toHaveLength(0);
  });

  test("applies a successful setting command to the next tool-result event", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-entrypoint-"));
    temporaryDirectories.push(directory);
    const host = createFakeExtensionHost();
    registerTestHook(
      host,
      new QualitySettingsStore({
        configPath: join(directory, "settings", "code-quality-hook.json"),
      }),
    );

    await commandFor(host).handler("set max-complexity 9", menuContext(host, "", undefined));
    await dispatchWrite(host, directory);

    expect(host.calls).toHaveLength(2);
    expect(host.calls[0]?.command).toBe("lizard");
    expect(host.calls[0]?.args.slice(0, 2)).toEqual(["-C", "9"]);
    expect(host.calls[1]?.command).toBe("semgrep");
    expect(host.calls[1]?.args[0]).toBe("--config");
    expect(host.calls[1]?.args[host.calls[1].args.length - 1]).toBe("src/main.py");
    expect(host.customPanels[0]).toEqual(
      expect.arrayContaining(["Set max-complexity=9", "max-complexity=9"]),
    );
    expect(host.notifications).toHaveLength(0);
  });

  test("rejects a failed setting command without changing the next invocation", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-entrypoint-"));
    temporaryDirectories.push(directory);
    const configPath = join(directory, "settings", "code-quality-hook.json");
    const store = new QualitySettingsStore({ configPath });
    const host = createFakeExtensionHost();
    registerTestHook(host, store);

    await commandFor(host).handler("set max-complexity 0", commandContext(host));
    await dispatchWrite(host, directory);

    expect(host.notifications[host.notifications.length - 1]?.type).toBe("error");
    expect(host.calls[0]?.args.slice(0, 2)).toEqual(["-C", "5"]);
    expect(store.load().maxComplexity).toBe(5);
  });

  test("reports reset and restores the resolved setting", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-entrypoint-"));
    temporaryDirectories.push(directory);
    const host = createFakeExtensionHost();
    registerTestHook(
      host,
      new QualitySettingsStore({
        configPath: join(directory, "settings", "code-quality-hook.json"),
      }),
    );
    const context = menuContext(host, "", undefined);

    await commandFor(host).handler("set max-complexity 9", context);
    await commandFor(host).handler("reset max-complexity", context);

    expect(host.customPanels[1]).toEqual(
      expect.arrayContaining(["Reset max-complexity", "max-complexity=5"]),
    );
    expect(host.notifications).toHaveLength(0);
    await commandFor(host).handler("show", context);
    expect(host.customPanels[2]).toEqual(
      expect.arrayContaining(["max-complexity=5"]),
    );
  });
  test("reports no missing tools when all prerequisites are available", () => {
    const installed = new Set(["lizard", "semgrep"]);

    expect(findMissingQualityTools({
      which: (command) => installed.has(command) ? `/bin/${command}` : null,
    })).toEqual([]);
  });

  test("reports all missing tools in startup order", () => {
    expect(findMissingQualityTools({ which: () => null })).toEqual([
      "lizard",
      "semgrep",
    ]);
  });

  test("checks each prerequisite independently", () => {
    const installed = new Set(["lizard"]);

    expect(findMissingQualityTools({
      which: (command) => installed.has(command) ? `/bin/${command}` : null,
    })).toEqual(["semgrep"]);
  });
});
