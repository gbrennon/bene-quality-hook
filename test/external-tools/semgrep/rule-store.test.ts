import { afterEach, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { SemgrepRuleStore } from "../../../src/external-tools/semgrep/rule-store/index.ts";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((directory) => rm(directory, { recursive: true })));
});

test("copies an installed rule into the user config directory on first read", async () => {
  const directory = await mkdtemp(join(tmpdir(), "bene-semgrep-store-"));
  temporaryDirectories.push(directory);
  const installed = join(directory, "installed");
  await mkdir(installed);
  await writeFile(join(installed, "python.yml"), "rules: []");
  const store = new SemgrepRuleStore({ installedRulesPath: installed, configRoot: join(directory, "config") });

  const path = await store.loadOrCopy("python.yml");

  expect(await readFile(path, "utf8")).toBe("rules: []");
});

test("does not replace the existing customized rule after a failed validation", async () => {
  const directory = await mkdtemp(join(tmpdir(), "bene-semgrep-store-"));
  temporaryDirectories.push(directory);
  const installed = join(directory, "installed");
  await mkdir(installed);
  await writeFile(join(installed, "python.yml"), "rules: []");
  const store = new SemgrepRuleStore({ installedRulesPath: installed, configRoot: join(directory, "config") });
  const path = await store.loadOrCopy("python.yml");

  await expect(
    store.saveValidated("python.yml", "invalid", async () => ({ code: 1, stdout: "", stderr: "invalid" })),
  ).rejects.toThrow("invalid");
  expect(await readFile(path, "utf8")).toBe("rules: []");
});

test("persists a validated customized rule", async () => {
  const directory = await mkdtemp(join(tmpdir(), "bene-semgrep-store-"));
  temporaryDirectories.push(directory);
  const installed = join(directory, "installed");
  await mkdir(installed);
  await writeFile(join(installed, "python.yml"), "rules: []");
  const store = new SemgrepRuleStore({ installedRulesPath: installed, configRoot: join(directory, "config") });

  await store.saveValidated("python.yml", "rules: []\n", async () => ({
    code: 0,
    stdout: "",
    stderr: "",
  }));

  expect(await readFile(store.getCustomizedPath("python.yml"), "utf8")).toBe("rules: []\n");
});

test("resets one customized rule", async () => {
  const directory = await mkdtemp(join(tmpdir(), "bene-semgrep-store-"));
  temporaryDirectories.push(directory);
  const installed = join(directory, "installed");
  await mkdir(installed);
  await writeFile(join(installed, "python.yml"), "rules: []");
  const store = new SemgrepRuleStore({ installedRulesPath: installed, configRoot: join(directory, "config") });
  await store.loadOrCopy("python.yml");

  await store.reset("python.yml");

  expect(await Bun.file(store.getCustomizedPath("python.yml")).exists()).toBe(false);
});
test("lists installed rule files in stable order", async () => {
  const directory = await mkdtemp(join(tmpdir(), "bene-semgrep-store-"));
  temporaryDirectories.push(directory);
  const installed = join(directory, "installed");
  await mkdir(installed);
  await writeFile(join(installed, "typescript.yml"), "rules: []");
  await writeFile(join(installed, "bash.yml"), "rules: []");
  await writeFile(join(installed, "README.md"), "ignored");
  const store = new SemgrepRuleStore({ installedRulesPath: installed, configRoot: join(directory, "config") });

  expect(await store.listInstalled()).toEqual(["bash.yml", "typescript.yml"]);
});
