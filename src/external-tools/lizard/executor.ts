import type { QualityApi } from "../../quality/api.ts";
import type { QualitySettings } from "../../settings/quality-settings.ts";

export function executeLizard(
  api: QualityApi,
  settings: Pick<QualitySettings, "maxComplexity" | "maxFunctionLength" | "maxArguments">,
  sourcePath: string,
  cwd: string,
): Promise<{ code: number; stdout: string; stderr: string }> {
  return api.exec(
    "lizard",
    [
      "-C",
      String(settings.maxComplexity),
      "-L",
      String(settings.maxFunctionLength),
      "-a",
      String(settings.maxArguments),
      sourcePath,
    ],
    { cwd },
  );
}
