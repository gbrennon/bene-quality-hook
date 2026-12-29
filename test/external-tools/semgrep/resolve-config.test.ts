import { afterEach, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  findRepositorySemgrepConfig,
  resolveRepositoryCodeQualityRulesPath,
  resolveSemgrepConfig,
} from "../../../src/external-tools/semgrep/resolve-config.ts";

const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(
    temporaryDirectories.splice(0).map((directory) => rm(directory, { recursive: true })),
  );
});

const bundledRuleCases = [
    ["Python", "src/main.py", "python.yml"],
    ["Python alias", "src/main.pyw", "python.yml"],
    ["Rust", "src/main.rs", "rust.yml"],
    ["Scala", "src/main.scala", "scala.yml"],
    ["Scala alias", "src/main.sc", "scala.yml"],
    ["Go", "src/main.go", "go.yml"],
    ["Java", "src/Main.java", "java.yml"],
    ["Kotlin", "src/Main.kt", "kotlin.yml"],
    ["Kotlin alias", "src/Main.kts", "kotlin.yml"],
    ["Haskell", "src/Main.hs", "haskell.yml"],
    ["Haskell alias", "src/Main.lhs", "haskell.yml"],
    ["TypeScript", "src/main.ts", "typescript.yml"],
    ["TypeScript alias", "src/main.tsx", "typescript.yml"],
    ["JavaScript", "src/main.js", "javascript.yml"],
    ["JavaScript JSX alias", "src/main.jsx", "javascript.yml"],
    ["JavaScript module alias", "src/main.mjs", "javascript.yml"],
    ["JavaScript commonjs alias", "src/main.cjs", "javascript.yml"],
    ["Swift", "Sources/Main.swift", "swift.yml"],
    ["C#", "src/Main.cs", "csharp.yml"],
    ["C", "src/main.c", "cpp.yml"],
    ["C header alias", "src/main.h", "cpp.yml"],
    ["C++", "src/main.cpp", "cpp.yml"],
    ["C++ header alias", "src/main.hpp", "cpp.yml"],
    ["C++ alias", "src/main.cxx", "cpp.yml"],
    ["Ruby", "src/main.rb", "ruby.yml"],
    ["PHP", "src/main.php", "php.yml"],
    ["Lua", "src/main.lua", "lua.yml"],
    ["Bash", "scripts/main.sh", "bash.yml"],
];
describe("resolveSemgrepConfig", () => {
  test("prefers a repository .semgrep directory", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-"));
    temporaryDirectories.push(directory);
    const repositoryRules = join(directory, ".semgrep");
    await mkdir(repositoryRules);
    await writeFile(join(repositoryRules, "rules.yml"), "rules: []");

    expect(resolveSemgrepConfig(directory, "src/main.py", "/hook/semgrep-rules")).toBe(
      repositoryRules,
    );
  });

  test("uses a repository semgrep directory when present", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-"));
    temporaryDirectories.push(directory);
    const repositoryRules = join(directory, "semgrep");
    await mkdir(repositoryRules);
    await writeFile(join(repositoryRules, "rules.yaml"), "rules: []");

    expect(resolveSemgrepConfig(directory, "src/main.py", "/hook/semgrep-rules")).toBe(
      repositoryRules,
    );
  });

  test.each([
    ".bene/ast",
    ".bene/code-quality-rules",
    ".ast/rules",
    ".semgrep-rules",
    ".code-quality-rules",
  ])(
    "recognizes repository code quality rules in %s",
    async (candidate) => {
      const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-"));
      temporaryDirectories.push(directory);
      const rulesDirectory = join(directory, candidate);
      await mkdir(rulesDirectory, { recursive: true });
      await writeFile(join(rulesDirectory, "python.yml"), "rules: []");

      expect(findRepositorySemgrepConfig(directory)).toBe(rulesDirectory);
    },
  );

  test("prefers .bene/ast when multiple repository rule directories exist", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-"));
    temporaryDirectories.push(directory);
    for (const candidate of [".bene/ast", ".bene/code-quality-rules", ".ast/rules"]) {
      const rulesDirectory = join(directory, candidate);
      await mkdir(rulesDirectory, { recursive: true });
      await writeFile(join(rulesDirectory, "python.yml"), "rules: []");
    }

    expect(findRepositorySemgrepConfig(directory)).toBe(join(directory, ".bene", "ast"));
    expect(resolveRepositoryCodeQualityRulesPath(directory)).toBe(join(directory, ".bene", "ast"));
  });

  test("keeps .bene/code-quality-rules ahead of .ast/rules", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-"));
    temporaryDirectories.push(directory);
    for (const candidate of [".bene/code-quality-rules", ".ast/rules"]) {
      const rulesDirectory = join(directory, candidate);
      await mkdir(rulesDirectory, { recursive: true });
      await writeFile(join(rulesDirectory, "python.yml"), "rules: []");
    }

    expect(findRepositorySemgrepConfig(directory)).toBe(
      join(directory, ".bene", "code-quality-rules"),
    );
    expect(resolveRepositoryCodeQualityRulesPath(directory)).toBe(
      join(directory, ".bene", "code-quality-rules"),
    );
  });

  test("uses the first existing repository rules directory for persistence", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-"));
    temporaryDirectories.push(directory);
    const rulesDirectory = join(directory, ".code-quality-rules");
    await mkdir(rulesDirectory);

    expect(resolveRepositoryCodeQualityRulesPath(directory)).toBe(rulesDirectory);
  });

  test("defaults persistence to .bene/ast", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-"));
    temporaryDirectories.push(directory);
    await writeFile(join(directory, ".semgrep-rules"), "not a directory");

    expect(resolveRepositoryCodeQualityRulesPath(directory)).toBe(
      join(directory, ".bene", "ast"),
    );
  });

  test("finds no repository config when candidates are absent", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-"));
    temporaryDirectories.push(directory);

    expect(findRepositorySemgrepConfig(directory)).toBeUndefined();
  });

  test("prefers customized bundled rules when repository config is absent", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-"));
    temporaryDirectories.push(directory);
    const customizedRules = join(directory, "customized");
    await mkdir(customizedRules);
    await writeFile(join(customizedRules, "python.yml"), "rules: []");

    expect(resolveSemgrepConfig(directory, "src/main.py", "/hook/semgrep-rules", customizedRules)).toBe(
      join(customizedRules, "python.yml"),
    );
  });

  test.each(bundledRuleCases)("selects bundled %s rules by extension", async (_language, sourcePath, rulesFile) => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-"));
    temporaryDirectories.push(directory);

    expect(resolveSemgrepConfig(directory, sourcePath, "/hook/semgrep-rules")).toBe(
      join("/hook/semgrep-rules", rulesFile),
    );
  });

  test("uses the default bundled rules for an unsupported extension", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-"));
    temporaryDirectories.push(directory);

    expect(resolveSemgrepConfig(directory, "src/main.txt", "/hook/semgrep-rules")).toBe(
      join("/hook/semgrep-rules", "default.yml"),
    );
  });
  test("detects Python from an extensionless modified file", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-"));
    temporaryDirectories.push(directory);
    await writeFile(join(directory, "script"), "#!/usr/bin/env python3\nprint('ok')\n");

    expect(resolveSemgrepConfig(directory, "script", "/hook/semgrep-rules")).toBe(
      join("/hook/semgrep-rules", "python.yml"),
    );
  });

  test("detects shell from an extensionless modified file", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-"));
    temporaryDirectories.push(directory);
    await writeFile(join(directory, "script"), "#!/bin/sh\necho ok\n");

    expect(resolveSemgrepConfig(directory, "script", "/hook/semgrep-rules")).toBe(
      join("/hook/semgrep-rules", "bash.yml"),
    );
  });
  test("uses default rules when an extensionless file has no shebang", async () => {
    const directory = await mkdtemp(join(tmpdir(), "bene-quality-hook-"));
    temporaryDirectories.push(directory);
    await writeFile(join(directory, "notes"), "python and bash are mentioned here\n");

    expect(resolveSemgrepConfig(directory, "notes", "/hook/semgrep-rules")).toBe(
      join("/hook/semgrep-rules", "default.yml"),
    );
  });
  test("resolves repository rules from the repository root of a nested cwd", async () => {
    const root = await mkdtemp(join(tmpdir(), "bene-quality-hook-"));
    temporaryDirectories.push(root);
    await mkdir(join(root, ".git"));
    const repositoryRules = join(root, ".bene", "code-quality-rules");
    await mkdir(repositoryRules, { recursive: true });
    await writeFile(join(repositoryRules, "python.yml"), "rules: []");
    const nested = join(root, "src", "nested");
    await mkdir(nested, { recursive: true });

    expect(resolveSemgrepConfig(nested, "main.py", "/hook/semgrep-rules")).toBe(
      repositoryRules,
    );
    expect(resolveRepositoryCodeQualityRulesPath(nested)).toBe(
      join(root, ".bene", "code-quality-rules"),
    );
  });
});
