import { afterEach, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CircuitBreakerStore } from "../../src/circuit-breaker/store.ts";
import { QualityHookService } from "../../src/quality/hook-service.ts";
import { SemgrepRuleStore } from "../../src/external-tools/semgrep/rule-store/index.ts";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) => rm(directory, { recursive: true })),
  );
});

  test("runs configured Lizard and Semgrep checks", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-"));
    temporaryDirectories.push(directory);
    const fallbackRules = join(directory, "hook-rules");
    const calls: Array<{ command: string; args: string[]; options: { cwd: string } }> = [];
    const service = new QualityHookService({
      breaker: new CircuitBreakerStore({
        statePath: join(directory, "state.json"),
        threshold: 3,
      }),
      semgrepRulesPath: fallbackRules,
    });
    const api = {
      exec: async (command: string, args: string[], options: { cwd: string }) => {
        calls.push({ command, args, options });
        return { code: 1, stdout: "", stderr: "quality failure" };
      },
    };
    const event = {
      isError: false,
      toolName: "write",
      input: { path: "src/main.py" },
      content: [{ type: "text", text: "write complete" }],
    };

    const result = await service.processToolResultEvent(api, event, {
      cwd: directory,
      sessionId: "session",
    });

    expect(result?.content.at(-1)?.text).toContain("quality failure");
    expect(calls).toEqual([
      {
        command: "lizard",
        args: ["-C", "5", "-L", "50", "-a", "5", "src/main.py"],
        options: { cwd: directory },
      },
      {
        command: "semgrep",
        args: ["--config", join(fallbackRules, "python.yml"), "src/main.py"],
        options: { cwd: directory },
      },
    ]);
  });

  test("passes configured quality limits to the checker", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-"));
    temporaryDirectories.push(directory);
    const fallbackRules = join(directory, "hook-rules");
    const calls: string[][] = [];
    const service = new QualityHookService({
      breaker: new CircuitBreakerStore({ statePath: join(directory, "state.json") }),
      semgrepRulesPath: fallbackRules,
      settings: {
        maxComplexity: 9,
        maxFunctionLength: 77,
        maxArguments: 2,
        circuitBreakerThreshold: 4,
        circuitBreakerStatePath: join(directory, "configured-state.json"),
      },
    });
    const api = {
      exec: async (_command: string, args: string[]) => {
        calls.push(args);
        return { code: 0, stdout: "", stderr: "" };
      },
    };

    await service.processToolResultEvent(
      api,
      {
        isError: false,
        toolName: "write",
        input: { path: "src/main.py" },
        content: [],
      },
      { cwd: directory, sessionId: "session" },
    );

    expect(calls).toEqual([
      ["-C", "9", "-L", "77", "-a", "2", "src/main.py"],
      ["--config", join(fallbackRules, "python.yml"), "src/main.py"],
    ]);
  });
  test("resolves repository-specific quality limits for each event", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-"));
    temporaryDirectories.push(directory);
    const calls: string[][] = [];
    const service = new QualityHookService({
      semgrepRulesPath: join(directory, "hook-rules"),
      settingsResolver: () => ({
        maxComplexity: 11,
        maxFunctionLength: 90,
        maxArguments: 3,
        circuitBreakerThreshold: 3,
      }),
    });

    await service.processToolResultEvent(
      {
        exec: async (command: string, args: string[]) => {
          calls.push([command, ...args]);
          return { code: 0, stdout: "", stderr: "" };
        },
      },
      {
        toolName: "write",
        input: { path: "src/main.py" },
        content: [],
      },
      { cwd: directory },
    );

    expect(calls[0]).toEqual(["lizard", "-C", "11", "-L", "90", "-a", "3", "src/main.py"]);
  });

  test("passes repository .semgrep rules before fallback rules", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-"));
    temporaryDirectories.push(directory);
    const repositoryRules = join(directory, ".semgrep");
    await mkdir(repositoryRules);
    await writeFile(join(repositoryRules, "rules.yml"), "rules: []");
    const calls: string[][] = [];
    const service = new QualityHookService({
      breaker: new CircuitBreakerStore({ statePath: join(directory, "state.json") }),
      semgrepRulesPath: join(directory, "hook-rules"),
    });
    const api = {
      exec: async (_command: string, args: string[]) => {
        calls.push(args);
        return { code: 0, stdout: "", stderr: "" };
      },
    };
    const event = {
      toolName: "write",
      input: { path: "src/main.py" },
      content: [],
    };

    await service.processToolResultEvent(api, event, { cwd: directory });

    expect(calls[1]).toContain(repositoryRules);
    expect(calls[1]).not.toContain(join(directory, "hook-rules"));
  });

  test("uses an existing customized bundled rule when no repository config exists", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-"));
    temporaryDirectories.push(directory);
    const installedRules = join(directory, "installed-rules");
    const customizedRules = join(directory, "semgrep-rules");
    await mkdir(installedRules);
    await mkdir(customizedRules);
    await writeFile(join(installedRules, "python.yml"), "rules: []");
    await writeFile(join(customizedRules, "python.yml"), "rules:\n  - id: custom\n");
    const calls: string[][] = [];
    const service = new QualityHookService({
      breaker: new CircuitBreakerStore({ statePath: join(directory, "state.json") }),
      semgrepRulesPath: installedRules,
      semgrepRuleStore: new SemgrepRuleStore({
        installedRulesPath: installedRules,
        configRoot: directory,
      }),
    });
    const api = {
      exec: async (_command: string, args: string[]) => {
        calls.push(args);
        return { code: 0, stdout: "", stderr: "" };
      },
    };

    await service.processToolResultEvent(
      api,
      { toolName: "write", input: { path: "src/main.py" }, content: [] },
      { cwd: directory },
    );

    expect(calls[1]).toContain(join(customizedRules, "python.yml"));
  });

  test("prefers the Bene global ast directory over legacy customized rules", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-"));
    temporaryDirectories.push(directory);
    const installedRules = join(directory, "installed-rules");
    const customizedRules = join(directory, "semgrep-rules");
    const preferredRules = join(directory, ".bene", "ast");
    const neutralRules = join(directory, "ast");
    await mkdir(installedRules);
    await mkdir(customizedRules);
    await mkdir(preferredRules, { recursive: true });
    await mkdir(neutralRules);
    await writeFile(join(installedRules, "python.yml"), "rules: []");
    await writeFile(join(customizedRules, "python.yml"), "rules:\n  - id: legacy\n");
    await writeFile(join(neutralRules, "python.yml"), "rules:\n  - id: neutral\n");
    await writeFile(join(preferredRules, "python.yml"), "rules:\n  - id: preferred\n");
    const calls: string[][] = [];
    const service = new QualityHookService({
      breaker: new CircuitBreakerStore({ statePath: join(directory, "state.json") }),
      semgrepRulesPath: installedRules,
      semgrepRuleStore: new SemgrepRuleStore({
        installedRulesPath: installedRules,
        configRoot: directory,
      }),
    });
    const api = {
      exec: async (_command: string, args: string[]) => {
        calls.push(args);
        return { code: 0, stdout: "", stderr: "" };
      },
    };

    await service.processToolResultEvent(
      api,
      { toolName: "write", input: { path: "src/main.py" }, content: [] },
      { cwd: directory },
    );

    expect(calls[1]).toContain(preferredRules);
    expect(calls[1]).not.toContain(join(customizedRules, "python.yml"));
  });

  test("passes repository semgrep rules before fallback rules", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-"));
    temporaryDirectories.push(directory);
    const repositoryRules = join(directory, "semgrep");
    await mkdir(repositoryRules);
    await writeFile(join(repositoryRules, "rules.yaml"), "rules: []");
    const calls: string[][] = [];
    const service = new QualityHookService({
      breaker: new CircuitBreakerStore({ statePath: join(directory, "state.json") }),
      semgrepRulesPath: join(directory, "hook-rules"),
    });
    const api = {
      exec: async (_command: string, args: string[]) => {
        calls.push(args);
        return { code: 0, stdout: "", stderr: "" };
      },
    };
    const event = {
      toolName: "write",
      input: { path: "src/main.py" },
      content: [],
    };

    await service.processToolResultEvent(api, event, { cwd: directory });

    expect(calls[1]).toContain(repositoryRules);
    expect(calls[1]).not.toContain(join(directory, "hook-rules"));
  });
