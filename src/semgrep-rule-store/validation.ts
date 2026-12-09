import { execFile } from "node:child_process";
import { mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { promisify } from "node:util";
import { dirname, join } from "node:path";

export interface SemgrepValidationResult {
  code: number;
  stdout: string;
  stderr: string;
}

export type SemgrepExec = (
  command: string,
  args: string[],
) => Promise<SemgrepValidationResult>;

export async function executeSemgrep(
  command: string,
  args: string[],
): Promise<SemgrepValidationResult> {
  const execute = promisify(execFile);
  try {
    const result = await execute(command, args, { encoding: "utf8" });
    return { code: 0, stdout: result.stdout, stderr: result.stderr };
  } catch (error) {
    const failure = error as { code?: number; stdout?: string; stderr?: string };
    return {
      code: typeof failure.code === "number" ? failure.code : 1,
      stdout: failure.stdout ?? "",
      stderr: failure.stderr ?? String(error),
    };
  }
}

export async function validateAndPersist(
  destination: string,
  content: string,
  exec: SemgrepExec,
): Promise<void> {
  const temporaryDirectory = await mkdtemp(join(dirname(destination), ".bene-semgrep-"));
  const temporaryFile = join(temporaryDirectory, "rules.yml");
  try {
    await writeFile(temporaryFile, content, "utf8");
    const result = await exec("semgrep", ["--validate", "--config", temporaryFile]);
    if (result.code !== 0) {
      throw new Error(result.stderr || result.stdout || "Semgrep rejected the configuration");
    }
    await rename(temporaryFile, destination);
  } finally {
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
}

export async function readRules(path: string): Promise<string> {
  return readFile(path, "utf8");
}
