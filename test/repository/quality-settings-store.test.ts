import { afterEach, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  DEFAULT_QUALITY_SETTINGS,
  type QualitySettings,
} from "../../src/settings/quality-settings.ts";
import { RepositoryQualitySettingsStore } from "../../src/repository/quality-settings-store.ts";

const temporaryDirectories: string[] = [];

const globalSettings: QualitySettings = {
  ...DEFAULT_QUALITY_SETTINGS,
  maxComplexity: 7,
  maxFunctionLength: 80,
  maxArguments: 6,
  circuitBreakerThreshold: 4,
};

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

describe("RepositoryQualitySettingsStore", () => {
  test("falls back to global settings and overlays valid local Lizard limits", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-repository-settings-"));
    temporaryDirectories.push(directory);
    const store = new RepositoryQualitySettingsStore();

    expect(store.load(directory, globalSettings)).toEqual(globalSettings);

    await store.saveSetting(directory, "max-complexity", "9");
    await store.saveSetting(directory, "max-function-length", "120");

    expect(store.load(directory, globalSettings)).toEqual({
      ...globalSettings,
      maxComplexity: 9,
      maxFunctionLength: 120,
    });
    expect(JSON.parse(await readFile(join(directory, ".bene", "code-quality-hook.json"), "utf8"))).toEqual({
      "max-complexity": 9,
      "max-function-length": 120,
    });
  });

  test("ignores invalid or non-local settings without changing global values", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-repository-settings-"));
    temporaryDirectories.push(directory);
    await mkdir(join(directory, ".bene"), { recursive: true });
    await writeFile(
      join(directory, ".bene", "code-quality-hook.json"),
      JSON.stringify({
        "max-complexity": "invalid",
        "max-function-length": 90,
        "circuit-breaker-threshold": 1,
      }),
    );
    const store = new RepositoryQualitySettingsStore();

    expect(store.load(directory, globalSettings)).toEqual({
      ...globalSettings,
      maxFunctionLength: 90,
    });
  });

  test("resets one local setting and then removes the local file", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-repository-settings-"));
    temporaryDirectories.push(directory);
    const store = new RepositoryQualitySettingsStore();
    await store.saveSetting(directory, "max-complexity", "9");
    await store.saveSetting(directory, "max-arguments", "8");

    await store.reset(directory, "max-complexity");
    expect(store.load(directory, globalSettings).maxArguments).toBe(8);
    expect(store.load(directory, globalSettings).maxComplexity).toBe(globalSettings.maxComplexity);

    await store.reset(directory);
    expect(existsSync(join(directory, ".bene", "code-quality-hook.json"))).toBe(false);
  });
});
