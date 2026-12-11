import { expect, test } from "bun:test";
import type { QualityApi } from "../../../src/quality/api.ts";
import { executeLizard } from "../../../src/external-tools/lizard/executor.ts";

test("executes Lizard with configured limits and returns its result", async () => {
  const calls: Array<{ command: string; args: string[]; cwd: string }> = [];
  const api: QualityApi = {
    exec: async (command, args, options) => {
      calls.push({ command, args, cwd: options.cwd });
      return { code: 1, stdout: "out", stderr: "err" };
    },
  };
  const result = await executeLizard(
    api,
    { maxComplexity: 9, maxFunctionLength: 77, maxArguments: 2 },
    "src/main.py",
    "/repo",
  );

  expect(calls).toEqual([
    {
      command: "lizard",
      args: ["-C", "9", "-L", "77", "-a", "2", "src/main.py"],
      cwd: "/repo",
    },
  ]);
  expect(result).toEqual({ code: 1, stdout: "out", stderr: "err" });
});
