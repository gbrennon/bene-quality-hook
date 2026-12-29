import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { resolveRepositoryRoot } from "../../repository/root.ts";

const SEMGREP_CONFIG_CANDIDATES = [
  ".semgrep",
  "semgrep",
  ".semgrep.yml",
  ".semgrep.yaml",
  "semgrep.yml",
  "semgrep.yaml",
  ".bene/ast",
  ".bene/code-quality-rules",
  ".ast/rules",
  ".semgrep-rules",
  ".code-quality-rules",
] as const;

const REPOSITORY_RULE_DIRECTORY_CANDIDATES = [
  ".bene/ast",
  ".bene/code-quality-rules",
  ".ast/rules",
  ".semgrep-rules",
  ".code-quality-rules",
] as const;

const BUNDLED_RULES_BY_EXTENSION: Readonly<Record<string, string>> = {
  py: "python.yml",
  pyw: "python.yml",
  rs: "rust.yml",
  scala: "scala.yml",
  sc: "scala.yml",
  go: "go.yml",
  java: "java.yml",
  kt: "kotlin.yml",
  kts: "kotlin.yml",
  hs: "haskell.yml",
  lhs: "haskell.yml",
  ts: "typescript.yml",
  tsx: "typescript.yml",
  js: "javascript.yml",
  jsx: "javascript.yml",
  mjs: "javascript.yml",
  cjs: "javascript.yml",
  swift: "swift.yml",
  cs: "csharp.yml",
  c: "cpp.yml",
  h: "cpp.yml",
  cc: "cpp.yml",
  cpp: "cpp.yml",
  hpp: "cpp.yml",
  cxx: "cpp.yml",
  rb: "ruby.yml",
  php: "php.yml",
  lua: "lua.yml",
  sh: "bash.yml",
};

export function findRepositorySemgrepConfig(cwd: string): string | undefined {
  for (const candidate of SEMGREP_CONFIG_CANDIDATES) {
    const candidatePath = join(cwd, candidate);
    if (containsSemgrepRules(candidatePath)) return candidatePath;
  }
  return undefined;
}
export function resolveRepositoryCodeQualityRulesPath(cwd: string): string {
  const repositoryRoot = resolveRepositoryRoot(cwd) ?? cwd;
  for (const candidate of REPOSITORY_RULE_DIRECTORY_CANDIDATES) {
    const candidatePath = join(repositoryRoot, candidate);
    if (isDirectory(candidatePath)) return candidatePath;
  }
  return join(repositoryRoot, REPOSITORY_RULE_DIRECTORY_CANDIDATES[0]);
}

function isDirectory(path: string): boolean {
  try {
    return existsSync(path) && statSync(path).isDirectory();
  } catch {
    return false;
  }
}


export function resolveSemgrepConfig(
  cwd: string,
  sourcePath: string,
  fallbackRulesPath: string,
  customizedRulesPath?: string,
): string {
  const repositoryRoot = resolveRepositoryRoot(cwd) ?? cwd;
  const repositoryConfig = findRepositorySemgrepConfig(repositoryRoot);
  if (repositoryConfig !== undefined) return repositoryConfig;

  const bundledRulesFile = detectBundledRulesFile(repositoryRoot, sourcePath);
  if (customizedRulesPath !== undefined) {
    const customizedFile = join(customizedRulesPath, bundledRulesFile);
    if (existsSync(customizedFile)) return customizedFile;
  }
  return join(fallbackRulesPath, bundledRulesFile);
}

function detectBundledRulesFile(cwd: string, sourcePath: string): string {
  const extensionStart = sourcePath.lastIndexOf(".");
  const extension = extensionStart >= 0 ? sourcePath.slice(extensionStart + 1).toLowerCase() : "";
  const bundledRulesFile = BUNDLED_RULES_BY_EXTENSION[extension];
  if (bundledRulesFile !== undefined) return bundledRulesFile;

  return detectShebangRulesFile(cwd, sourcePath) ?? "default.yml";
}

function detectShebangRulesFile(cwd: string, sourcePath: string): string | undefined {
  let firstLine: string;
  try {
    firstLine = readFileSync(resolve(cwd, sourcePath), "utf8").split(/\r?\n/u, 1)[0] ?? "";
  } catch {
    return undefined;
  }
  if (!firstLine.startsWith("#!")) return undefined;

  if (/\bpython(?:\d+(?:\.\d+)?)?\b/u.test(firstLine)) return "python.yml";
  if (/\b(?:bash|sh|zsh|ksh)\b/u.test(firstLine)) return "bash.yml";
  if (/\b(?:node|nodejs|deno|bun)\b/u.test(firstLine)) return "javascript.yml";
  if (/\bruby\b/u.test(firstLine)) return "ruby.yml";
  if (/\bphp\b/u.test(firstLine)) return "php.yml";
  if (/\blua\b/u.test(firstLine)) return "lua.yml";
  return undefined;
}

function containsSemgrepRules(path: string): boolean {
  if (!existsSync(path)) return false;
  try {
    return inspectSemgrepPath(path);
  } catch {
    return false;
  }
}

function inspectSemgrepPath(path: string): boolean {
  const stats = statSync(path);
  if (stats.isFile()) return path.endsWith(".yml") || path.endsWith(".yaml");
  if (stats.isDirectory()) return directoryContainsSemgrepRules(path);
  return false;
}

function directoryContainsSemgrepRules(path: string): boolean {
  return readdirSync(path, { withFileTypes: true }).some((entry) =>
    containsSemgrepRules(join(path, entry.name)),
  );
}
