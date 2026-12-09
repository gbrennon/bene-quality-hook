import { fileURLToPath } from "node:url";
import type {
  ExtensionAPI,
  ToolResultEvent as PiToolResultEvent,
  ToolResultEventResult,
} from "@earendil-works/pi-coding-agent";
import type { ToolResultEvent as QualityToolResultEvent } from "./tool-result-event.ts";
import { QualityHookService } from "./quality-hook-service.ts";
import { SemgrepRuleStore } from "./external-tools/semgrep/rule-store/index.ts";
import { executeSemgrep } from "./external-tools/semgrep/rule-store/validation.ts";
import { RepositoryCodeQualityRulesStore } from "./external-tools/semgrep/repository-code-quality-rules-store.ts";
import {
  isRepositoryQualitySettingKey,
  RepositoryQualitySettingsStore,
  type RepositoryQualitySettingKey,
} from "./repository-quality-settings-store.ts";
import { resolveRepositoryRoot } from "./resolve-repository-root.ts";
import {
  findMissingQualityTools,
  formatMissingQualityToolsMessage,
  type QualityToolAvailabilityOptions,
} from "./quality-tool-availability.ts";
import {
  isQualitySettingKey,
  qualitySettingEntries,
  QualitySettingsStore,
  type QualitySettingKey,
  type QualitySettings,
} from "./quality-settings.ts";

export { CircuitBreakerStore } from "./circuit-breaker-store.ts";
export type { CircuitBreakerOptions } from "./circuit-breaker-options.ts";
export type { BreakerRecord } from "./breaker-record.ts";
export { checkSourceCodePath } from "./check-source-code-path.ts";
export type { QualityApi } from "./quality-api.ts";
export { QualityHookService } from "./quality-hook-service.ts";
export {
  QualitySettingsStore,
  type QualitySettingKey,
  type QualitySettings,
  type QualitySettingsStoreOptions,
} from "./quality-settings.ts";
export {
  isRepositoryQualitySettingKey,
  RepositoryQualitySettingsStore,
  type RepositoryQualitySettingKey,
} from "./repository-quality-settings-store.ts";
export { resolveRepositoryRoot } from "./resolve-repository-root.ts";
export type { ToolContext } from "./tool-context.ts";
export type { ToolResultEvent } from "./tool-result-event.ts";

type SettingsPanel = {
  render(width: number): string[];
  handleInput(data: string): void;
  invalidate(): void;
};
type SettingsPanelFactory = (
  tui: unknown,
  theme: unknown,
  keybindings: unknown,
  done: (value?: undefined) => void,
) => SettingsPanel;

type NotificationContext = {
  cwd: string;
  ui?: {
    notify(message: string, type?: "info" | "error"): void;
    select?(title: string, options: string[]): Promise<string | undefined>;
    input?(title: string, placeholder?: string): Promise<string | undefined>;
    editor?(title: string, prefill?: string): Promise<string | undefined>;
    custom?<T>(
      factory: SettingsPanelFactory,
      options?: { overlay?: boolean },
    ): Promise<T | undefined>;
  };
};

type QualityCommand =
  | { kind: "show" }
  | { kind: "menu" }
  | { kind: "set"; key: QualitySettingKey; value: string }
  | { kind: "reset"; key?: QualitySettingKey }
  | { kind: "repo"; action: "menu" | "show" | "set" | "reset"; key?: RepositoryQualitySettingKey; value?: string }
  | { kind: "rules"; action: "show" | "edit" | "reset"; language?: string };
type CompletionItem = {
  value: string;
  label: string;
  description?: string;
};

const MENU_ACTIONS = [
  "Show current settings",
  "Customize code quality rules",
  "Persist code quality rules in this repository",
  "Customize quality settings in this repository",
  "Set max-complexity",
  "Set max-function-length",
  "Set max-arguments",
  "Set circuit-breaker-threshold",
  "Set circuit-breaker-state-path",
  "Reset a setting",
  "Reset all settings",
];
const MENU_SETTING_KEYS: Readonly<Record<string, QualitySettingKey>> = {
  "Set max-complexity": "max-complexity",
  "Set max-function-length": "max-function-length",
  "Set max-arguments": "max-arguments",
  "Set circuit-breaker-threshold": "circuit-breaker-threshold",
  "Set circuit-breaker-state-path": "circuit-breaker-state-path",
};
const RESET_OPTIONS: QualitySettingKey[] = [
  "max-complexity",
  "max-function-length",
  "max-arguments",
  "circuit-breaker-threshold",
  "circuit-breaker-state-path",
];
const COMMAND_COMPLETIONS: CompletionItem[] = [
  { value: "menu", label: "menu", description: "Open the interactive settings menu" },
  { value: "show", label: "show", description: "Show resolved settings" },
  { value: "set", label: "set", description: "Change one setting" },
  { value: "reset", label: "reset", description: "Reset one or all settings" },
  { value: "rules", label: "rules", description: "Customize bundled code quality rules" },
];
const REPOSITORY_COMMAND_COMPLETIONS: CompletionItem[] = [
  { value: "menu", label: "menu", description: "Customize repository settings interactively" },
  { value: "show", label: "show", description: "Show repository settings" },
  { value: "set", label: "set", description: "Change one repository setting" },
  { value: "reset", label: "reset", description: "Reset one or all repository settings" },
];
const REPOSITORY_SETTING_COMPLETIONS: CompletionItem[] = [
  "max-complexity",
  "max-function-length",
  "max-arguments",
].map((key) => ({ value: key, label: key }));
const REPOSITORY_SETTING_KEYS: readonly RepositoryQualitySettingKey[] = [
  "max-complexity",
  "max-function-length",
  "max-arguments",
];
const SETTING_COMPLETIONS: CompletionItem[] = RESET_OPTIONS.map((key) => ({
  value: key,
  label: key,
}));

function notify(context: NotificationContext, message: string, type: "info" | "error"): void {
  context.ui?.notify?.(message, type);
}
function notifyStartup(
  pi: ExtensionAPI,
  message: string,
  type: "info" | "error",
): void {
  if (typeof pi !== "object" || pi === null || !("ui" in pi)) {
    console.error(message);
    return;
  }
  const ui = pi.ui;
  if (
    typeof ui !== "object" ||
    ui === null ||
    !("notify" in ui) ||
    typeof ui.notify !== "function"
  ) {
    console.error(message);
    return;
  }
  ui.notify(message, type);
}

function settingValue(key: QualitySettingKey, settings: QualitySettings): number | string {
  const entry = qualitySettingEntries(settings).find(([entryKey]) => entryKey === key);
  if (!entry) throw new Error(`Unknown quality setting: ${key}`);
  return entry[1];
}

function formatSettings(settings: QualitySettings, configPath: string): string {
  return [
    `Bene quality settings (${configPath})`,
    ...qualitySettingEntries(settings).map(([key, value]) => `${key}=${value}`),
  ].join("; ");
}

function settingMenuOptions(settings: QualitySettings): string[] {
  return qualitySettingEntries(settings).map(([key, value]) => `${key}=${value}`);
}


async function showSettings(
  context: NotificationContext,
  settingsStore: QualitySettingsStore,
  status?: string,
): Promise<void> {
  const settings = settingsStore.load();
  const custom = context.ui?.custom?.bind(context.ui);
  const resolvedText = formatSettings(settings, settingsStore.getConfigPath());
  if (!custom) {
    notify(context, status ? `${status}; ${resolvedText}` : resolvedText, "info");
    return;
  }

  await custom(
    (_tui, _theme, _keybindings, done) => ({
      render(width: number): string[] {
        const lines = [
          status ? "Bene quality settings" : "Bene quality settings (read-only)",
          ...(status ? ["", status] : []),
          "",
          ...settingMenuOptions(settings),
          "",
          `Config: ${settingsStore.getConfigPath()}`,
          "Press Enter or Escape to close.",
        ];
        return lines.map((line) => line.slice(0, Math.max(width, 1)));
      },
      handleInput(data: string): void {
        if (data === "\r" || data === "\n" || data === "\u001b") done();
      },
      invalidate(): void {},
    }),
    { overlay: true },
  );
}

function getArgumentCompletions(prefix: string): CompletionItem[] | null {
  const normalized = prefix.trimStart();
  const separator = normalized.indexOf(" ");
  if (separator < 0) {
    const matches = COMMAND_COMPLETIONS.filter((item) => item.value.startsWith(normalized));
    return matches.length > 0 ? matches : null;
  }

  const command = normalized.slice(0, separator);
  const remainder = normalized.slice(separator + 1).trimStart();
  if (command === "repo") {
    const repositorySeparator = remainder.indexOf(" ");
    if (repositorySeparator < 0) {
      const matches = REPOSITORY_COMMAND_COMPLETIONS.filter((item) =>
        item.value.startsWith(remainder),
      );
      return matches.length > 0 ? matches : null;
    }
    const repositoryCommand = remainder.slice(0, repositorySeparator);
    if (repositoryCommand !== "set" && repositoryCommand !== "reset") return null;
    const settingPrefix = remainder.slice(repositorySeparator + 1).trimStart();
    const matches = REPOSITORY_SETTING_COMPLETIONS.filter((item) =>
      item.value.startsWith(settingPrefix),
    );
    return matches.length > 0 ? matches : null;
  }
  if (command !== "set" && command !== "reset") return null;
  const settingPrefix = remainder;
  const matches = SETTING_COMPLETIONS.filter((item) =>
    item.value.startsWith(settingPrefix),
  );
  return matches.length > 0 ? matches : null;
}

function parseCommand(args: string): QualityCommand {
  const command = args.trim();
  if (command === "") return { kind: "menu" };
  if (command === "show") return { kind: "show" };
  if (command === "menu") return { kind: "menu" };
  const repositoryMatch =
    /^repo(?:\s+(menu|show|set|reset)(?:\s+(\S+)(?:\s+([\s\S]*))?)?)?$/.exec(command);
  if (repositoryMatch) {
    const action = repositoryMatch[1] as "menu" | "show" | "set" | "reset" | undefined;
    if (!action) throw new Error("Usage: /bene repo [menu|show|set <key> <value>|reset [<key>]]");
    const rawKey = repositoryMatch[2];
    if (action === "menu" || action === "show") {
      if (rawKey || repositoryMatch[3]) throw new Error(`repo ${action} does not accept arguments`);
      return { kind: "repo", action };
    }
    if (rawKey !== undefined && !isRepositoryQualitySettingKey(rawKey)) {
      throw new Error(`Unknown repository quality setting: ${rawKey}`);
    }
    if (action === "reset") {
      if (repositoryMatch[3]) throw new Error("repo reset accepts only an optional key");
      return { kind: "repo", action, key: rawKey as RepositoryQualitySettingKey | undefined };
    }
    const value = repositoryMatch[3]?.trim() ?? "";
    if (!value) throw new Error(`Missing value for ${rawKey || "(missing key)"}`);
    if (!rawKey) throw new Error("Missing repository quality setting key");
    if (/\s/.test(value)) throw new Error(`${rawKey} expects one decimal integer value`);
    return {
      kind: "repo",
      action,
      key: rawKey as RepositoryQualitySettingKey,
      value,
    };
  }
  const rulesMatch = /^rules\s+(show|edit|reset)(?:\s+(\S+))?$/.exec(command);
  if (rulesMatch) {
    const action = rulesMatch[1] as "show" | "edit" | "reset";
    const language = rulesMatch[2];
    if (action === "edit" && !language) throw new Error("rules edit requires a language");
    if (action === "show" && !language) throw new Error("rules show requires a language");
    return { kind: "rules", action, language };
  }
  const setMatch = /^set(?:\s+(\S+)(?:\s+([\s\S]*))?)?$/.exec(command);
  if (setMatch) {
    const rawKey = setMatch[1];
    if (!rawKey || !isQualitySettingKey(rawKey)) {
      throw new Error(`Unknown Bene quality setting: ${rawKey || "(missing key)"}`);
    }
    const value = setMatch[2]?.trim() ?? "";
    if (rawKey !== "circuit-breaker-state-path" && /\s/.test(value)) {
      throw new Error(`${rawKey} expects one decimal integer value`);
    }
    if (!value) throw new Error(`Missing value for ${rawKey}`);
    return { kind: "set", key: rawKey, value };
  }

  const resetMatch = /^reset(?:\s+([\s\S]*))?$/.exec(command);
  if (resetMatch) {
    const rawKey = resetMatch[1]?.trim() ?? "";
    if (!rawKey) return { kind: "reset" };
    if (/\s/.test(rawKey) || !isQualitySettingKey(rawKey)) {
      throw new Error(`Unknown Bene quality setting: ${rawKey}`);
    }
    return { kind: "reset", key: rawKey };
  }

  throw new Error(
    "Usage: /bene [show|menu|set <key> <value>|reset [<key>]|repo <show|set|reset>]",
  );
}

async function applyReset(
  context: NotificationContext,
  settingsStore: QualitySettingsStore,
  service: QualityHookService,
  key?: QualitySettingKey,
): Promise<void> {
  const settings = settingsStore.reset(key);
  service.updateSettings(settings);
  const status = key
    ? `Reset ${key}`
    : "Reset all Bene quality settings";
  await showSettings(context, settingsStore, status);
}

async function handleRuleCustomizationMenu(
  context: NotificationContext,
  store: SemgrepRuleStore,
): Promise<void> {
  const select = context.ui?.select?.bind(context.ui);
  if (!select) {
    notify(context, "Code quality rule customization requires interactive UI support", "error");
    return;
  }
  const ruleFiles = await store.listInstalled();
  const options = [
    ...ruleFiles.map((file) => file.slice(0, -".yml".length)),
    "Reset all customized rules",
  ];
  const selected = await select("Customize code quality rules", options);
  if (!selected) return;
  if (selected === "Reset all customized rules") {
    await store.reset();
    notify(context, "Reset all customized code quality rules", "info");
    return;
  }
  const languageFile = `${selected}.yml`;
  const editor = context.ui?.editor?.bind(context.ui);
  if (!editor) {
    notify(context, "Code quality rule customization requires editor support", "error");
    return;
  }
  const content = await editor(`Edit ${selected} code quality rules`, await store.read(languageFile));
  if (content === undefined) return;
  await store.saveValidated(languageFile, content, executeSemgrep);
  notify(context, `Saved customized ${selected} code quality rules`, "info");
}

async function handleRepositoryRulePersistenceMenu(
  context: NotificationContext,
  store: RepositoryCodeQualityRulesStore,
): Promise<void> {
  const select = context.ui?.select?.bind(context.ui);
  if (!select) {
    notify(context, "Repository rule persistence requires interactive UI support", "error");
    return;
  }
  if (!context.cwd) {
    notify(context, "Repository rule persistence requires an authoritative repository path", "error");
    return;
  }
  const bundledRules = await store.listBundledRules();
  if (bundledRules.length === 0) {
    notify(context, "No bundled code quality rules are available", "error");
    return;
  }
  const bundledByKey = new Map(bundledRules.map((rule) => [rule.key, rule]));
  const selected = new Set(
    (await store.listPersistedRuleKeys(context.cwd)).filter((key) => bundledByKey.has(key)),
  );
  const optionsByLabel = new Map<string, string>();
  for (const rule of bundledRules) {
    const label = `${selected.has(rule.key) ? "[x]" : "[ ]"} ${rule.languageFile}:${rule.id}`;
    optionsByLabel.set(label, rule.key);
  }
  while (true) {
    const labels = [...optionsByLabel.keys(), "Done", "Cancel"];
    const choice = await select("Persist code quality rules in this repository", labels);
    if (!choice || choice === "Cancel") return;
    if (choice === "Done") break;
    const key = optionsByLabel.get(choice);
    if (!key) continue;
    if (selected.has(key)) selected.delete(key);
    else selected.add(key);
    optionsByLabel.clear();
    for (const rule of bundledRules) {
      const label = `${selected.has(rule.key) ? "[x]" : "[ ]"} ${rule.languageFile}:${rule.id}`;
      optionsByLabel.set(label, rule.key);
    }
  }
  const confirmation = await select("Write selected rules to this repository?", ["Confirm", "Cancel"]);
  if (confirmation !== "Confirm") return;
  await store.persist(context.cwd, [...selected]);
  notify(context, "Persisted selected code quality rules in this repository", "info");
}

async function handleRepositorySettingsMenu(
  context: NotificationContext,
  settingsStore: QualitySettingsStore,
  repositorySettingsStore: RepositoryQualitySettingsStore,
): Promise<void> {
  const select = context.ui?.select?.bind(context.ui);
  const repositoryRoot = resolveRepositoryRoot(context.cwd);
  if (!repositoryRoot) {
    notify(context, "Repository settings require a path inside a Git repository", "error");
    return;
  }
  if (!select) {
    await handleRepositorySettingsCommand(
      { kind: "repo", action: "show" },
      context,
      settingsStore,
      repositorySettingsStore,
    );
    return;
  }
  const key = await select(
    "Customize quality settings in this repository",
    [...REPOSITORY_SETTING_KEYS],
  );
  if (!key || !isRepositoryQualitySettingKey(key)) return;
  const current = repositorySettingsStore.load(repositoryRoot, settingsStore.load());
  const prefill = String(settingValue(key as QualitySettingKey, current));
  const editor = context.ui?.editor?.bind(context.ui);
  const input = context.ui?.input?.bind(context.ui);
  if (!editor && !input) {
    await handleRepositorySettingsCommand(
      { kind: "repo", action: "show" },
      context,
      settingsStore,
      repositorySettingsStore,
    );
    return;
  }
  const rawValue = editor
    ? await editor(`Set repository ${key}`, prefill)
    : await input!(`Set repository ${key}`, prefill);
  if (rawValue === undefined) return;
  await repositorySettingsStore.saveSetting(repositoryRoot, key, rawValue);
  notify(
    context,
    `Set repository ${key}=${rawValue} (${repositorySettingsStore.getConfigPath(repositoryRoot)})`,
    "info",
  );
}

async function handleMenu(
  context: NotificationContext,
  settingsStore: QualitySettingsStore,
  service: QualityHookService,
  semgrepStore: SemgrepRuleStore,
  repositoryRulesStore: RepositoryCodeQualityRulesStore,
  repositorySettingsStore: RepositoryQualitySettingsStore,
): Promise<void> {
  const select = context.ui?.select?.bind(context.ui);
  if (!select) {
    await showSettings(context, settingsStore);
    return;
  }

  const action = await select("Bene quality settings", MENU_ACTIONS);
  if (!action) return;
  if (action === "Show current settings") {
    await showSettings(context, settingsStore);
    return;
  }
  if (action === "Customize code quality rules") {
    await handleRuleCustomizationMenu(context, semgrepStore);
    return;
  }
  if (action === "Persist code quality rules in this repository") {
    await handleRepositoryRulePersistenceMenu(context, repositoryRulesStore);
    return;
  }
  if (action === "Customize quality settings in this repository") {
    await handleRepositorySettingsMenu(context, settingsStore, repositorySettingsStore);
    return;
  }
  if (action === "Reset all settings") {
    await applyReset(context, settingsStore, service);
    return;
  }
  if (action === "Reset a setting") {
    const key = await select("Reset which setting?", RESET_OPTIONS);
    if (key && isQualitySettingKey(key)) {
      await applyReset(context, settingsStore, service, key);
    }
    return;
  }

  const key = MENU_SETTING_KEYS[action];
  if (!key) throw new Error(`Unknown settings menu action: ${action}`);
  const current = settingsStore.load();
  const prefill = key === "circuit-breaker-state-path"
    ? current.circuitBreakerStatePath ?? ""
    : String(settingValue(key, current));
  const editor = context.ui?.editor?.bind(context.ui);
  const input = context.ui?.input?.bind(context.ui);
  if (!editor && !input) {
    await showSettings(context, settingsStore);
    return;
  }
  const rawValue = editor
    ? await editor(`Set ${key}`, prefill)
    : await input!(`Set ${key}`, prefill);
  if (rawValue === undefined) return;
  const settings = settingsStore.saveSetting(key, rawValue);
  service.updateSettings(settings);
  await showSettings(context, settingsStore, `Set ${key}=${settingValue(key, settings)}`);
}

async function handleRulesCommand(
  command: Extract<QualityCommand, { kind: "rules" }>,
  context: NotificationContext,
  store: SemgrepRuleStore,
): Promise<void> {
  if (command.action === "show" && !command.language) {
    notify(context, (await store.listCustomized()).join("\n") || "No customized code quality rules", "info");
    return;
  }
  if (command.action === "reset" && !command.language) {
    await store.reset();
    notify(context, "Reset all customized code quality rules", "info");
    return;
  }
  const languageFile = `${command.language}.yml`;
  if (command.action === "reset") {
    await store.reset(languageFile);
    notify(context, `Reset customized code quality rules for ${command.language}`, "info");
    return;
  }
  if (command.action === "show") {
    notify(context, await store.read(languageFile), "info");
    return;
  }
  const editor = context.ui?.editor?.bind(context.ui);
  if (!editor) {
    notify(context, "Code quality rule customization requires Pi/OMP editor support", "error");
    return;
  }
  const content = await editor(
    `Edit code quality rules: ${command.language}`,
    await store.read(languageFile),
  );
  if (content === undefined) return;
  await store.saveValidated(languageFile, content, executeSemgrep);
  notify(context, `Saved customized code quality rules for ${command.language}`, "info");
}

async function handleRepositorySettingsCommand(
  command: Extract<QualityCommand, { kind: "repo" }>,
  context: NotificationContext,
  settingsStore: QualitySettingsStore,
  repositorySettingsStore: RepositoryQualitySettingsStore,
): Promise<void> {
  const repositoryRoot = resolveRepositoryRoot(context.cwd);
  if (!repositoryRoot) {
    notify(context, "Repository settings require a path inside a Git repository", "error");
    return;
  }

  if (command.action === "set") {
    await repositorySettingsStore.saveSetting(
      repositoryRoot,
      command.key!,
      command.value!,
    );
    notify(
      context,
      `Set repository ${command.key}=${command.value} (${repositorySettingsStore.getConfigPath(repositoryRoot)})`,
      "info",
    );
    return;
  }

  if (command.action === "reset") {
    await repositorySettingsStore.reset(repositoryRoot, command.key);
    notify(
      context,
      command.key
        ? `Reset repository ${command.key}`
        : "Reset all repository quality settings",
      "info",
    );
    return;
  }

  const settings = repositorySettingsStore.load(repositoryRoot, settingsStore.load());
  notify(
    context,
    formatSettings(settings, repositorySettingsStore.getConfigPath(repositoryRoot)),
    "info",
  );
}

async function handleCommand(
  command: QualityCommand,
  context: NotificationContext,
  settingsStore: QualitySettingsStore,
  service: QualityHookService,
  semgrepStore: SemgrepRuleStore,
  repositoryRulesStore: RepositoryCodeQualityRulesStore,
  repositorySettingsStore: RepositoryQualitySettingsStore,
): Promise<void> {
  if (command.kind === "repo") {
    await handleRepositorySettingsCommand(command, context, settingsStore, repositorySettingsStore);
    return;
  }
  if (command.kind === "rules") {
    await handleRulesCommand(command, context, semgrepStore);
    return;
  }
  if (command.kind === "show") {
    await showSettings(context, settingsStore);
    return;
  }
  if (command.kind === "menu") {
    await handleMenu(
      context,
      settingsStore,
      service,
      semgrepStore,
      repositoryRulesStore,
      repositorySettingsStore,
    );
    return;
  }
  if (command.kind === "set") {
    const settings = settingsStore.saveSetting(command.key, command.value);
    service.updateSettings(settings);
    await showSettings(
      context,
      settingsStore,
      `Set ${command.key}=${settingValue(command.key, settings)}`,
    );
    return;
  }
  await applyReset(context, settingsStore, service, command.key);
}

export function registerBeneCommand(
  pi: ExtensionAPI,
  settingsStore = new QualitySettingsStore(),
  repositoryRulesStore = new RepositoryCodeQualityRulesStore(
    fileURLToPath(new URL("./semgrep-rules", import.meta.url)),
  ),
  repositorySettingsStore = new RepositoryQualitySettingsStore(),
): QualityHookService {
  const settings = settingsStore.load();
  const semgrepStore = new SemgrepRuleStore({
    installedRulesPath: fileURLToPath(new URL("./semgrep-rules", import.meta.url)),
  });
  const service = new QualityHookService({
    settings,
    semgrepRuleStore: semgrepStore,
    settingsResolver: (cwd) => {
      const repositoryRoot = resolveRepositoryRoot(cwd);
      return repositoryRoot
        ? repositorySettingsStore.load(repositoryRoot, settingsStore.load())
        : settingsStore.load();
    },
  });
  pi.registerCommand("bene", {
    description: "Inspect or change Bene quality hook settings",
    getArgumentCompletions,
    handler: async (args, context) => {
      try {
        await handleCommand(
          parseCommand(args),
          context,
          settingsStore,
          service,
          semgrepStore,
          repositoryRulesStore,
          repositorySettingsStore,
        );
      } catch (error) {
        notify(context, error instanceof Error ? error.message : String(error), "error");
      }
    },
  });
  return service;
}
function toQualityToolResultEvent(event: PiToolResultEvent): QualityToolResultEvent {
  return {
    isError: event.isError,
    toolName: event.toolName,
    input: event.input,
    content: event.content.map((content) => ({
      type: content.type,
      ...("text" in content ? { text: content.text } : {}),
    })),
  };
}

function toPiToolResultResult(
  event: PiToolResultEvent,
  result: { content: Array<{ type: string; text?: string }> } | undefined,
): ToolResultEventResult | undefined {
  if (!result) return;
  const diagnostic = result.content[result.content.length - 1];
  if (!diagnostic || diagnostic.type !== "text" || diagnostic.text === undefined) return;
  return {
    content: [...event.content, { type: "text", text: diagnostic.text }],
  };
}

export default function qualityHook(
  pi: ExtensionAPI,
  settingsStore = new QualitySettingsStore(),
  findMissingTools: (options?: QualityToolAvailabilityOptions) => string[] =
    findMissingQualityTools,
): void {
  const missingTools = findMissingTools();
  const service = registerBeneCommand(pi, settingsStore);
  if (missingTools.length > 0) {
    notifyStartup(pi, formatMissingQualityToolsMessage(missingTools), "error");
    return;
  }
  pi.on("tool_result", async (event, context) => {
    const result = await service.processToolResultEvent(
      pi,
      toQualityToolResultEvent(event),
      { cwd: context.cwd },
    );
    return toPiToolResultResult(event, result);
  });
}
