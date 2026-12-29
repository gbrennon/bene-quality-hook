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
test("does not overwrite a customized rule when it already exists", async () => {
  const directory = await mkdtemp(join(tmpdir(), "bene-semgrep-store-"));
  temporaryDirectories.push(directory);
  const installed = join(directory, "installed");
  const config = join(directory, "config");
  await mkdir(installed);
  await mkdir(join(config, ".bene", "ast"), { recursive: true });
  await writeFile(join(installed, "python.yml"), "rules: [installed]");
  await writeFile(join(config, ".bene", "ast", "python.yml"), "rules: [customized]");
  const store = new SemgrepRuleStore({ installedRulesPath: installed, configRoot: config });

  const path = await store.loadOrCopy("python.yml");

  expect(path).toBe(join(config, ".bene", "ast", "python.yml"));
  await expect(readFile(path, "utf8")).resolves.toBe("rules: [customized]");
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

test("prefers the .bene global namespace over neutral global directories", async () => {
  const directory = await mkdtemp(join(tmpdir(), "bene-semgrep-store-"));
  temporaryDirectories.push(directory);
  const installed = join(directory, "installed");
  const config = join(directory, "config");
  await mkdir(installed);
  await mkdir(join(config, ".bene", "ast"), { recursive: true });
  await mkdir(join(config, "ast"), { recursive: true });
  await writeFile(join(installed, "python.yml"), "rules: []");
  await writeFile(join(config, ".bene", "ast", "python.yml"), "rules: [.bene]");
  await writeFile(join(config, "ast", "python.yml"), "rules: [neutral]");
  const store = new SemgrepRuleStore({ installedRulesPath: installed, configRoot: config });

  expect(store.getCustomizedRulesPath()).toBe(join(config, ".bene", "ast"));
  await expect(store.read("python.yml")).resolves.toBe("rules: [.bene]");
});

test("prefers the Bene global ast directory over lower-precedence directories", async () => {
  const directory = await mkdtemp(join(tmpdir(), "bene-semgrep-store-"));
  temporaryDirectories.push(directory);
  const installed = join(directory, "installed");
  const config = join(directory, "config");
  await mkdir(installed);
  await mkdir(join(config, "code-quality-rules"), { recursive: true });
  await mkdir(join(config, "ast"), { recursive: true });
  await mkdir(join(config, "semgrep-rules"), { recursive: true });
  await writeFile(join(installed, "python.yml"), "rules: []");
  await writeFile(join(config, "code-quality-rules", "python.yml"), "rules: [code-quality]");
  await writeFile(join(config, "ast", "python.yml"), "rules: [ast]");
  await writeFile(join(config, "semgrep-rules", "python.yml"), "rules: [legacy]");
  const store = new SemgrepRuleStore({ installedRulesPath: installed, configRoot: config });

  expect(store.getCustomizedRulesPath()).toBe(join(config, "ast"));
  await expect(store.read("python.yml")).resolves.toBe("rules: [ast]");
});

test("uses the legacy global semgrep-rules directory when preferred directories are absent", async () => {
  const directory = await mkdtemp(join(tmpdir(), "bene-semgrep-store-"));
  temporaryDirectories.push(directory);
  const installed = join(directory, "installed");
  const config = join(directory, "config");
  await mkdir(installed);
  await mkdir(join(config, "semgrep-rules"), { recursive: true });
  await writeFile(join(installed, "python.yml"), "rules: []");
  const store = new SemgrepRuleStore({ installedRulesPath: installed, configRoot: config });

  await store.saveValidated("python.yml", "rules: [legacy]\n", async () => ({
    code: 0,
    stdout: "",
    stderr: "",
  }));

  expect(await readFile(join(config, "semgrep-rules", "python.yml"), "utf8")).toBe(
    "rules: [legacy]\n",
  );
});

test("caches the resolved customized rules directory", async () => {
  const directory = await mkdtemp(join(tmpdir(), "bene-semgrep-store-"));
  temporaryDirectories.push(directory);
  const installed = join(directory, "installed");
  const config = join(directory, "config");
  await mkdir(installed);
  const store = new SemgrepRuleStore({ installedRulesPath: installed, configRoot: config });
  const initialPath = store.getCustomizedRulesPath();
  await mkdir(join(config, ".bene", "code-quality-rules"), { recursive: true });

  expect(store.getCustomizedRulesPath()).toBe(initialPath);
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
test("lists customized YAML files from the resolved directory", async () => {
  const directory = await mkdtemp(join(tmpdir(), "bene-semgrep-store-"));
  temporaryDirectories.push(directory);
  const installed = join(directory, "installed");
  const config = join(directory, "config");
  await mkdir(installed);
  await mkdir(join(config, ".bene", "ast"), { recursive: true });
  await writeFile(join(config, ".bene", "ast", "python.yml"), "rules: []");
  await writeFile(join(config, ".bene", "ast", "rust.yaml"), "rules: []");
  await writeFile(join(config, ".bene", "ast", "README.md"), "ignored");
  const store = new SemgrepRuleStore({ installedRulesPath: installed, configRoot: config });

  await expect(store.listCustomized()).resolves.toEqual(["python.yml", "rust.yaml"]);
});

test("lists no customized files when the resolved directory is absent", async () => {
  const directory = await mkdtemp(join(tmpdir(), "bene-semgrep-store-"));
  temporaryDirectories.push(directory);
  const installed = join(directory, "installed");
  await mkdir(installed);
  const store = new SemgrepRuleStore({ installedRulesPath: installed, configRoot: join(directory, "config") });

  await expect(store.listCustomized()).resolves.toEqual([]);
});
