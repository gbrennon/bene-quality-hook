import { homedir } from "node:os";
import { join, resolve } from "node:path";

export function resolveSemgrepRulesConfigRoot(configRoot?: string): string {
  return resolve(
    configRoot ?? join(process.env.XDG_CONFIG_HOME || join(homedir(), ".config"), "bene"),
  );
}

export function customizedRulesPath(configRoot: string, languageFile: string): string {
  return join(configRoot, "semgrep-rules", languageFile);
}
