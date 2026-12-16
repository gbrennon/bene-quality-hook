import { accessSync, constants } from "node:fs";
import { delimiter, join } from "node:path";

type CommandAvailability = (command: string) => string | null;
export type QualityToolAvailabilityOptions = {
  which?: CommandAvailability;
};

const REQUIRED_TOOLS = [
  "lizard",
  "semgrep",
] as const;

const MANUAL_INSTALL_COMMANDS: Record<string, string> = {
  lizard: "python3 -m pip install --user lizard",
  semgrep: "python3 -m pip install --user semgrep",
};

const defaultWhich: CommandAvailability = (command) => {
  for (const directory of (process.env.PATH ?? "").split(delimiter)) {
    const candidate = join(directory, command);
    try {
      accessSync(candidate, constants.X_OK);
      return candidate;
    } catch {
      continue;
    }
  }
  return null;
};

export function findMissingQualityTools(
  options: QualityToolAvailabilityOptions = {},
): string[] {
  const which = options.which ?? defaultWhich;
  return REQUIRED_TOOLS.filter((tool) => !which(tool));
}

function manualInstallInstruction(tool: string): string {
  const command = MANUAL_INSTALL_COMMANDS[tool];
  if (command) return `  ${command}`;
  return `  Install ${tool} using its documented installer, then ensure it is on PATH.`;
}

export function formatMissingQualityToolsMessage(missingTools: readonly string[]): string {
  return [
    "Bene quality enforcement is disabled because required command(s) are missing:",
    ...missingTools.map((tool) => `  ${tool}`),
    "",
    "Install the missing tools manually:",
    ...missingTools.map(manualInstallInstruction),
    "",
    "Restart Pi or OMP after installation.",
  ].join("\n");
}
