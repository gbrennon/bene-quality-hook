import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import type { QualitySettings } from "../settings/quality-settings.ts";

export type RepositoryQualitySettingKey =
  | "max-complexity"
  | "max-function-length"
  | "max-arguments";

const LOCAL_SETTING_KEYS: readonly RepositoryQualitySettingKey[] = [
  "max-complexity",
  "max-function-length",
  "max-arguments",
];

export function isRepositoryQualitySettingKey(
  value: string,
): value is RepositoryQualitySettingKey {
  return LOCAL_SETTING_KEYS.includes(value as RepositoryQualitySettingKey);
}

export class RepositoryQualitySettingsStore {
  public getConfigPath(repoRoot: string): string {
    return join(resolve(repoRoot), ".bene", "code-quality-hook.json");
  }

  public load(repoRoot: string, globalSettings: QualitySettings): QualitySettings {
    const overrides = this.readOverrides(this.getConfigPath(repoRoot));
    return {
      ...globalSettings,
      maxComplexity: this.resolveNumericSetting(
        overrides["max-complexity"],
        globalSettings.maxComplexity,
      ),
      maxFunctionLength: this.resolveNumericSetting(
        overrides["max-function-length"],
        globalSettings.maxFunctionLength,
      ),
      maxArguments: this.resolveNumericSetting(
        overrides["max-arguments"],
        globalSettings.maxArguments,
      ),
    };
  }

  public async saveSetting(
    repoRoot: string,
    key: RepositoryQualitySettingKey,
    rawValue: string,
  ): Promise<void> {
    const value = this.validateValue(rawValue);
    const configPath = this.getConfigPath(repoRoot);
    const overrides = this.readOverrides(configPath);
    overrides[key] = value;
    await this.writeOverrides(configPath, overrides);
  }

  public async reset(
    repoRoot: string,
    key?: RepositoryQualitySettingKey,
  ): Promise<void> {
    const configPath = this.getConfigPath(repoRoot);
    const overrides = this.readOverrides(configPath);
    if (key === undefined) {
      await this.deleteConfigFile(configPath);
      return;
    }

    delete overrides[key];
    if (Object.keys(overrides).length === 0) {
      await this.deleteConfigFile(configPath);
    } else {
      await this.writeOverrides(configPath, overrides);
    }
  }

  private readOverrides(configPath: string): Record<string, unknown> {
    try {
      const parsed: unknown = JSON.parse(readFileSync(configPath, "utf8"));
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
      return Object.fromEntries(
        Object.entries(parsed).filter(([key]) =>
          isRepositoryQualitySettingKey(key),
        ),
      );
    } catch {
      return {};
    }
  }

  private resolveNumericSetting(value: unknown, fallback: number): number {
    return this.isValidNumericValue(value) ? value : fallback;
  }

  private validateValue(rawValue: string): number {
    if (/^\d+$/.test(rawValue)) {
      const value = Number(rawValue);
      if (this.isValidNumericValue(value)) return value;
    }
    throw new Error("Repository quality settings expect a decimal integer >= 1.");
  }

  private isValidNumericValue(value: unknown): value is number {
    return (
      typeof value === "number" &&
      Number.isFinite(value) &&
      Number.isInteger(value) &&
      value >= 1
    );
  }

  private async writeOverrides(
    configPath: string,
    overrides: Record<string, unknown>,
  ): Promise<void> {
    const temporaryPath = `${configPath}.${process.pid}.${randomUUID()}.tmp`;
    try {
      await mkdir(dirname(configPath), { recursive: true });
      await writeFile(temporaryPath, JSON.stringify(overrides, null, 2), "utf8");
      await rename(temporaryPath, configPath);
    } catch (error) {
      await rm(temporaryPath, { force: true });
      throw error;
    }
  }

  private async deleteConfigFile(configPath: string): Promise<void> {
    await rm(configPath, { force: true });
  }
}
