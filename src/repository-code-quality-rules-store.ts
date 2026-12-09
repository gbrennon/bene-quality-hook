import { randomUUID } from "node:crypto";
import { mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { basename, join } from "node:path";
import { parse, stringify } from "yaml";
import { resolveRepositoryCodeQualityRulesPath } from "./resolve-semgrep-config.ts";
import { executeSemgrep, validateAndPersist, type SemgrepExec } from "./external-tools/semgrep/rule-store/validation.ts";

export type RepositoryCodeQualityRule = {
  key: string;
  languageFile: string;
  id: string;
  definition: Record<string, unknown>;
};

export function repositoryRuleKey(languageFile: string, id: string): string {
  return `${basename(languageFile)}:${id}`;
}

export class RepositoryCodeQualityRulesStore {
  private readonly installedRulesPath: string;
  private readonly exec: SemgrepExec;

  public constructor(installedRulesPath: string, exec: SemgrepExec = executeSemgrep) {
    this.installedRulesPath = installedRulesPath;
    this.exec = exec;
  }

  public async listBundledRules(): Promise<RepositoryCodeQualityRule[]> {
    const files = (await readdir(this.installedRulesPath, { withFileTypes: true }))
      .filter((entry) => entry.isFile() && entry.name.endsWith(".yml"))
      .map((entry) => entry.name)
      .sort();
    const rules: RepositoryCodeQualityRule[] = [];
    for (const languageFile of files) {
      const document = parse(await readFile(join(this.installedRulesPath, languageFile), "utf8"));
      const definitions = readRuleDefinitions(document);
      for (const definition of definitions) {
        rules.push({
          key: repositoryRuleKey(languageFile, definition.id),
          languageFile,
          id: definition.id,
          definition: definition.value,
        });
      }
    }
    return rules;
  }

  public async listPersistedRuleKeys(repoRoot: string): Promise<string[]> {
    const rulesPath = resolveRepositoryCodeQualityRulesPath(repoRoot);
    const files = await listYamlFiles(rulesPath);
    const keys: string[] = [];
    for (const languageFile of files) {
      const document = parse(await readFile(join(rulesPath, languageFile), "utf8"));
      for (const definition of readRuleDefinitions(document)) {
        keys.push(repositoryRuleKey(languageFile, definition.id));
      }
    }
    return keys.sort();
  }

  public async persist(
    repoRoot: string,
    selectedKeys: readonly string[],
  ): Promise<void> {
    const bundledRules = await this.listBundledRules();
    const bundledByKey = new Map(bundledRules.map((rule) => [rule.key, rule]));
    const selected = new Set(selectedKeys);
    for (const key of selected) {
      if (!bundledByKey.has(key)) throw new Error(`Unknown bundled code quality rule: ${key}`);
    }

    const repositoryPath = resolveRepositoryCodeQualityRulesPath(repoRoot);
    await mkdir(repositoryPath, { recursive: true });
    const bundledFiles = new Set(bundledRules.map((rule) => rule.languageFile));
    const selectedByFile = new Map<string, RepositoryCodeQualityRule[]>();
    for (const rule of bundledRules) {
      if (!selected.has(rule.key)) continue;
      const rules = selectedByFile.get(rule.languageFile) ?? [];
      rules.push(rule);
      selectedByFile.set(rule.languageFile, rules);
    }

    const temporaryFiles: string[] = [];
    try {
      for (const [languageFile, rules] of selectedByFile) {
        const destination = join(repositoryPath, languageFile);
        const temporary = `${destination}.${randomUUID()}.tmp`;
        await writeFile(temporary, stringify({ rules: rules.map((rule) => rule.definition) }));
        temporaryFiles.push(temporary);
        await validateAndPersist(temporary, await readFile(temporary, "utf8"), this.exec);
      }
      for (const [languageFile, rules] of selectedByFile) {
        if (rules.length === 0) continue;
        const destination = join(repositoryPath, languageFile);
        const temporary = temporaryFiles.find((path) => path.startsWith(`${destination}.`));
        if (temporary) await rename(temporary, destination);
      }
      for (const languageFile of bundledFiles) {
        if (!selectedByFile.has(languageFile)) await rm(join(repositoryPath, languageFile), { force: true });
      }
    } finally {
      await Promise.all(temporaryFiles.map((path) => rm(path, { force: true })));
    }
  }
}

type ParsedRule = { id: string; value: Record<string, unknown> };

function readRuleDefinitions(document: unknown): ParsedRule[] {
  if (!isRecord(document) || !Array.isArray(document.rules)) return [];
  return document.rules.flatMap((value) => {
    if (!isRecord(value) || typeof value.id !== "string") return [];
    return [{ id: value.id, value }];
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

async function listYamlFiles(directory: string): Promise<string[]> {
  try {
    return (await readdir(directory, { withFileTypes: true }))
      .filter((entry) => entry.isFile() && entry.name.endsWith(".yml"))
      .map((entry) => entry.name)
      .sort();
  } catch {
    return [];
  }
}
