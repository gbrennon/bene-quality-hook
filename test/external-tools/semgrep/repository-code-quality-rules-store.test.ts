import { afterEach, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  RepositoryCodeQualityRulesStore,
  repositoryRuleKey,
} from "../../../src/external-tools/semgrep/repository-code-quality-rules-store.ts";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((directory) => rm(directory, { recursive: true })));
});

async function createStore(): Promise<{ directory: string; store: RepositoryCodeQualityRulesStore }> {
  const directory = await mkdtemp(join(tmpdir(), "bene-repository-rules-"));
  temporaryDirectories.push(directory);
  const installed = join(directory, "installed");
  await mkdir(installed);
  await writeFile(
    join(installed, "python.yml"),
    "rules:\n  - id: no-eval\n    languages: [python]\n    pattern: eval(...)\n  - id: no-exec\n    languages: [python]\n    pattern: exec(...)\n",
  );
  return { directory, store: new RepositoryCodeQualityRulesStore(installed, validExec) };
}

const validExec = async () => ({ code: 0, stdout: "", stderr: "" });

describe("RepositoryCodeQualityRulesStore", () => {
  test("lists bundled rules with stable keys", async () => {
    const { store } = await createStore();

    await expect(store.listBundledRules()).resolves.toEqual([
      expect.objectContaining({ key: "python.yml:no-eval", id: "no-eval" }),
      expect.objectContaining({ key: "python.yml:no-exec", id: "no-exec" }),
    ]);
  });

  test("persists only confirmed rule IDs in the repository", async () => {
    const { directory, store } = await createStore();

    await store.persist(directory, [repositoryRuleKey("python.yml", "no-exec")]);

    await expect(store.listPersistedRuleKeys(directory)).resolves.toEqual(["python.yml:no-exec"]);
    await expect(readFile(join(directory, ".bene", "ast", "python.yml"), "utf8")).resolves.toContain(
      "id: no-exec",
    );
  });

  test("persists into an existing .ast/rules directory", async () => {
    const { directory, store } = await createStore();
    await mkdir(join(directory, ".ast", "rules"), { recursive: true });

    await store.persist(directory, [repositoryRuleKey("python.yml", "no-exec")]);

    await expect(readFile(join(directory, ".ast", "rules", "python.yml"), "utf8")).resolves.toContain(
      "id: no-exec",
    );
  });

  test("persists into an existing legacy directory", async () => {
    const { directory, store } = await createStore();
    await mkdir(join(directory, ".bene", "code-quality-rules"), { recursive: true });

    await store.persist(directory, [repositoryRuleKey("python.yml", "no-exec")]);

    await expect(
      readFile(join(directory, ".bene", "code-quality-rules", "python.yml"), "utf8"),
    ).resolves.toContain("id: no-exec");
  });

  test("rejects unknown rule IDs without writing", async () => {
    const { directory, store } = await createStore();

    await expect(store.persist(directory, ["python.yml:missing"])).rejects.toThrow(
      "Unknown bundled code quality rule",
    );
    await expect(store.listPersistedRuleKeys(directory)).resolves.toEqual([]);
  });
});
