import { constants as fsConstants } from "node:fs";
import { access, copyFile, mkdir, readFile, readdir, rm } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { resolveSemgrepRulesConfigRoot, resolveSemgrepRulesDirectory } from "./paths.ts";
import { validateAndPersist, type SemgrepExec } from "./validation.ts";

export interface SemgrepRuleStoreOptions {
  installedRulesPath: string;
  configRoot?: string;
}

export class SemgrepRuleStore {
  private readonly installedRulesPath: string;
  private readonly configRoot: string;
  private readonly resolvedRulesDirectory: string;

  public constructor(options: SemgrepRuleStoreOptions) {
    this.installedRulesPath = options.installedRulesPath;
    this.configRoot = resolveSemgrepRulesConfigRoot(options.configRoot);
    this.resolvedRulesDirectory = resolveSemgrepRulesDirectory(this.configRoot);
  }

  public getCustomizedRulesPath(): string {
    return this.resolvedRulesDirectory;
  }

  public getCustomizedPath(languageFile: string): string {
    return join(this.resolvedRulesDirectory, basename(languageFile));
  }

  public async listCustomized(): Promise<string[]> {
    try {
      return (await readdir(this.getCustomizedRulesPath())).filter((file) => /\.ya?ml$/u.test(file));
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
      try {
        await copyFile(
          join(this.installedRulesPath, fileName),
          customizedPath,
          fsConstants.COPYFILE_EXCL,
        );
        return customizedPath;
      } catch (error: unknown) {
        if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
        await access(customizedPath);
        return customizedPath;
      }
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
    await rm(this.resolvedRulesDirectory, { recursive: true, force: true });
  }
}
