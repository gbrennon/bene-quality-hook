import { fileURLToPath } from "node:url";
import { DEFAULT_QUALITY_SETTINGS } from "./quality-settings.ts";
import type { QualitySettings } from "./quality-settings.ts";
import { CircuitBreakerStore } from "./circuit-breaker-store.ts";
import { checkSourceCodePath } from "./check-source-code-path.ts";
import { resolveSemgrepConfig } from "./resolve-semgrep-config.ts";
import { SemgrepRuleStore } from "./semgrep-rule-store/index.ts";
import type { QualityApi } from "./quality-api.ts";
import type { ToolContext } from "./tool-context.ts";
import type { ToolResultEvent } from "./tool-result-event.ts";

const EDIT_TOOLS: Readonly<Record<string, true>> = { write: true, edit: true };
const DEFAULT_SEMGREP_RULES_PATH = fileURLToPath(new URL("./semgrep-rules", import.meta.url));

export interface QualityHookServiceOptions {
  breaker?: CircuitBreakerStore;
  semgrepRulesPath?: string;
  semgrepRuleStore?: SemgrepRuleStore;
  settings?: QualitySettings;
  settingsResolver?: (cwd: string) => QualitySettings;
}

export class QualityHookService {
  private breaker: CircuitBreakerStore;
  private readonly semgrepRulesPath: string;
  private readonly semgrepRuleStore: SemgrepRuleStore;
  private settings: QualitySettings;
  private readonly settingsResolver: (cwd: string) => QualitySettings;

  public constructor(options: QualityHookServiceOptions = {}) {
    this.breaker = options.breaker ?? new CircuitBreakerStore();
    this.semgrepRulesPath = options.semgrepRulesPath ?? DEFAULT_SEMGREP_RULES_PATH;
    this.semgrepRuleStore =
      options.semgrepRuleStore ?? new SemgrepRuleStore({ installedRulesPath: this.semgrepRulesPath });
    this.settings = options.settings ?? DEFAULT_QUALITY_SETTINGS;
    this.settingsResolver = options.settingsResolver ?? (() => this.settings);
  }

  public updateSettings(settings: QualitySettings): void {
    this.settings = settings;
    this.breaker = new CircuitBreakerStore({
      threshold: settings.circuitBreakerThreshold,
      statePath: settings.circuitBreakerStatePath,
    });
  }

  public async processToolResultEvent(
    api: QualityApi,
    event: ToolResultEvent,
    context: ToolContext,
  ): Promise<{ content: Array<{ type: string; text?: string }> } | undefined> {
    if (event.isError) return;
    const toolName = event.toolName.toLowerCase();
    if (!EDIT_TOOLS[toolName] && toolName !== "read") return;
    const path = String(event.input.path || event.input.filePath || "");
    if (!path || !checkSourceCodePath(path)) return;

    const session = String(context.sessionId || context.cwd);
    if (toolName === "read") {
      this.breaker.resetCircuitBreakerFailures(session, context.cwd, path);
      return;
    }

    if (this.breaker.checkCircuitBreakerIsOpen(session, context.cwd, path)) {
      return this.appendDiagnosticText(
        event,
        this.breaker.formatCircuitBreakerOpenPayload(session, context.cwd, path),
      );
    }

    const settings = this.settingsResolver(context.cwd);
    const semgrepConfig = resolveSemgrepConfig(
      context.cwd,
      path,
      this.semgrepRulesPath,
      this.semgrepRuleStore.getCustomizedRulesPath(),
    );
    const checks = await Promise.all(
      [
        {
          command: "lizard",
          args: [
            "-C",
            String(settings.maxComplexity),
            "-L",
            String(settings.maxFunctionLength),
            "-a",
            String(settings.maxArguments),
            path,
          ],
        },
        {
          command: "semgrep",
          args: ["--config", semgrepConfig, path],
        },
      ].map(async ({ command, args }) => ({
        command,
        result: await api.exec(command, args, { cwd: context.cwd }),
      })),
    );
    const failures = checks.filter(({ result }) => result.code !== 0);
    if (failures.length === 0) {
      this.breaker.resetCircuitBreakerFailures(session, context.cwd, path);
      return;
    }

    const failureText = failures
      .map(({ command, result }) => `${command} failed:\n${result.stderr || result.stdout}`)
      .join("\n");
    const recordedFailures = this.breaker.recordCircuitBreakerFailure(
      session,
      context.cwd,
      path,
    );
    const terminal = this.breaker.checkCircuitBreakerIsOpen(session, context.cwd, path)
      ? `\n${this.breaker.formatCircuitBreakerOpenPayload(session, context.cwd, path, recordedFailures)}`
      : "";
    return this.appendDiagnosticText(
      event,
      `Code quality check failed:\n${failureText}${terminal}`,
    );
  }

  private appendDiagnosticText(
    event: ToolResultEvent,
    text: string,
  ): { content: Array<{ type: string; text?: string }> } {
    return { content: [...event.content, { type: "text", text }] };
  }
}
