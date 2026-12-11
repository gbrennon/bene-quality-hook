import { describe, expect, test } from "bun:test";
import { getQualityMenuItems } from "../../src/presentation/quality-menu.ts";

describe("quality menu provider", () => {
  test("provides the complete ordered host-neutral menu contract", () => {
    expect(getQualityMenuItems()).toEqual([
      {
        id: "show-current-settings",
        label: "Show current settings",
        description: "Show resolved settings",
        action: { kind: "show-settings" },
      },
      {
        id: "customize-code-quality-rules",
        label: "Customize code quality rules",
        description: "Customize bundled code quality rules",
        action: { kind: "customize-rules" },
      },
      {
        id: "persist-code-quality-rules",
        label: "Persist code quality rules in this repository",
        description: "Persist selected code quality rules in this repository",
        action: { kind: "persist-repository-rules" },
      },
      {
        id: "customize-quality-settings-in-repository",
        label: "Customize quality settings in this repository",
        description: "Customize repository settings interactively",
        action: { kind: "customize-repository-settings" },
      },
      {
        id: "set-max-complexity",
        label: "Set max-complexity",
        description: "Change max-complexity",
        action: { kind: "set-setting", key: "max-complexity" },
      },
      {
        id: "set-max-function-length",
        label: "Set max-function-length",
        description: "Change max-function-length",
        action: { kind: "set-setting", key: "max-function-length" },
      },
      {
        id: "set-max-arguments",
        label: "Set max-arguments",
        description: "Change max-arguments",
        action: { kind: "set-setting", key: "max-arguments" },
      },
      {
        id: "set-circuit-breaker-threshold",
        label: "Set circuit-breaker-threshold",
        description: "Change circuit-breaker-threshold",
        action: { kind: "set-setting", key: "circuit-breaker-threshold" },
      },
      {
        id: "set-circuit-breaker-state-path",
        label: "Set circuit-breaker-state-path",
        description: "Change circuit-breaker-state-path",
        action: { kind: "set-setting", key: "circuit-breaker-state-path" },
      },
      {
        id: "reset-setting",
        label: "Reset a setting",
        description: "Reset one setting",
        action: { kind: "reset-setting" },
      },
      {
        id: "reset-all-settings",
        label: "Reset all settings",
        description: "Reset all settings",
        action: { kind: "reset-all-settings" },
      },
    ]);
  });
});
