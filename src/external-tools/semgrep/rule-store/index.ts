import { access, copyFile, mkdir, readFile, readdir, rm } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import {
  customizedRulesPath,
  resolveSemgrepRulesConfigRoot,
  resolveSemgrepRulesDirectory,
} from "./paths.ts";
import { validateAndPersist, type SemgrepExec } from "./validation.ts";

export interface SemgrepRuleStoreOptions {
  installedRulesPath: string;
  configRoot?: string;
}

export class SemgrepRuleStore {
  private readonly installedRulesPath: string;
  private readonly configRoot: string;

  public constructor(options: SemgrepRuleStoreOptions) {
    this.installedRulesPath = options.installedRulesPath;
    this.configRoot = resolveSemgrepRulesConfigRoot(options.configRoot);
  }

  public getCustomizedRulesPath(): string {
    return resolveSemgrepRulesDirectory(this.configRoot);
  }

  public getCustomizedPath(languageFile: string): string {
    return customizedRulesPath(this.configRoot, basename(languageFile));
  }

  public async listCustomized(): Promise<string[]> {
    try {
      return (await readdir(this.getCustomizedRulesPath())).filter((file) => file.endsWith(".yml"));
    } catch {
      return [];
    }
  }
  public async listInstalled(): Promise<string[]> {
    try {
      return (await readdir(this.installedRulesPath, { withFileTypes: true }))
        .filter((entry) => entry.isFile() && entry.name.endsWith(".yml"))
        .map((entry) => entry.name)
        .sort();
    } catch {
      return [];
    }
  }

  public async loadOrCopy(languageFile: string): Promise<string> {
    const fileName = basename(languageFile);
    const customizedPath = this.getCustomizedPath(fileName);
    try {
      await access(customizedPath);
      return customizedPath;
    } catch {
      await mkdir(dirname(customizedPath), { recursive: true });
      await copyFile(join(this.installedRulesPath, fileName), customizedPath);
      return customizedPath;
    }
  }

  public async read(languageFile: string): Promise<string> {
    const customizedPath = this.getCustomizedPath(languageFile);
    try {
      await access(customizedPath);
      return readFile(customizedPath, "utf8");
    } catch {
      return readFile(join(this.installedRulesPath, basename(languageFile)), "utf8");
    }
  }

  public async saveValidated(
    languageFile: string,
    content: string,
    exec: SemgrepExec,
  ): Promise<void> {
    const destination = this.getCustomizedPath(languageFile);
    await mkdir(dirname(destination), { recursive: true });
    await validateAndPersist(destination, content, exec);
  }

  public async reset(languageFile?: string): Promise<void> {
    if (languageFile !== undefined) {
      await rm(this.getCustomizedPath(languageFile), { force: true });
      return;
    }
    await rm(this.getCustomizedRulesPath(), { recursive: true, force: true });
  }
}
