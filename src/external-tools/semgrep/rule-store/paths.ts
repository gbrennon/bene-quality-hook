import { existsSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

const GLOBAL_RULE_DIRECTORY_CANDIDATES = [
  ".bene/ast",
  ".bene/code-quality-rules",
  "ast",
  "code-quality-rules",
  ".ast/rules",
  ".semgrep-rules",
  ".code-quality-rules",
  "semgrep-rules",
] as const;

export function resolveSemgrepRulesConfigRoot(configRoot?: string): string {
  return resolve(
    configRoot ?? join(process.env.XDG_CONFIG_HOME || join(homedir(), ".config"), "bene"),
  );
}

export function resolveSemgrepRulesDirectory(configRoot: string): string {
  const root = resolveSemgrepRulesConfigRoot(configRoot);
  for (const candidate of GLOBAL_RULE_DIRECTORY_CANDIDATES) {
    const candidatePath = join(root, candidate);
    if (isDirectory(candidatePath)) return candidatePath;
  }
  return join(root, GLOBAL_RULE_DIRECTORY_CANDIDATES[0]);
}

export function customizedRulesPath(configRoot: string, languageFile: string): string {
  return join(resolveSemgrepRulesDirectory(configRoot), languageFile);
}

function isDirectory(path: string): boolean {
  try {
    return existsSync(path) && statSync(path).isDirectory();
  } catch {
    return false;
  }
}
