import { afterEach, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { resolveRepositoryRoot } from "../src/resolve-repository-root.ts";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  );
});

describe("resolveRepositoryRoot", () => {
  test("finds the repository root from a nested directory", async () => {
    const root = await mkdtemp(join(tmpdir(), "bene-repository-root-"));
    temporaryDirectories.push(root);
    await mkdir(join(root, ".git"));
    const nested = join(root, "src", "nested");
    await mkdir(nested, { recursive: true });

    expect(resolveRepositoryRoot(nested)).toBe(root);
  });

  test("recognizes worktree git files", async () => {
    const root = await mkdtemp(join(tmpdir(), "bene-repository-root-"));
    temporaryDirectories.push(root);
    await writeFile(join(root, ".git"), "gitdir: /tmp/worktree-git\n");

    expect(resolveRepositoryRoot(root)).toBe(root);
  });

  test("returns undefined outside a repository", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-repository-root-"));
    temporaryDirectories.push(directory);

    expect(resolveRepositoryRoot(directory)).toBeUndefined();
  });
});
