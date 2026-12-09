import { afterEach, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const projectRoot = resolve(import.meta.dir, "..");
const scriptPath = join(projectRoot, "scripts", "dev.sh");
const testDirectories: string[] = [];

async function runDevScript(
  directory: string,
  home: string,
  cache: string,
  state: string,
  command: string,
): Promise<{ code: number; stdout: string; stderr: string }> {
  const process = Bun.spawn(["bash", scriptPath, command], {
    cwd: directory,
    env: {
      ...globalThis.process.env,
      HOME: home,
      XDG_CACHE_HOME: cache,
      XDG_STATE_HOME: state,
    },
    stdout: "pipe",
    stderr: "pipe",
  });
  const [code, stdout, stderr] = await Promise.all([
    process.exited,
    new Response(process.stdout).text(),
    new Response(process.stderr).text(),
  ]);
  return { code, stdout, stderr };
}

afterEach(async () => {
  await Promise.all(
    testDirectories.splice(0).map((directory) =>
      rm(directory, { recursive: true, force: true }),
    ),
  );
});

describe("scripts/dev.sh", () => {
  test("installs once and uninstalls only its disposable development directory", async () => {
    const root = await mkdtemp(join(tmpdir(), "bene-dev-toggle-"));
    testDirectories.push(root);
    const home = join(root, "home");
    const cache = join(root, "cache");
    const state = join(root, "state");
    const unrelated = join(cache, "unrelated.txt");
    await mkdir(cache, { recursive: true });
    await writeFile(unrelated, "leave me\n", { encoding: "utf8" });

    const install = await runDevScript(root, home, cache, state, "install");
    expect(install.code).toBe(0);
    const stateFile = join(state, "bene", "dev-install-path");
    const developmentDirectory = (await readFile(stateFile, "utf8")).trim();
    expect(await Bun.file(join(developmentDirectory, "bene-quality-dev.ts")).exists()).toBe(true);
    expect(await Bun.file(join(developmentDirectory, ".bene-dev-toggle")).exists()).toBe(true);

    const repeatedInstall = await runDevScript(root, home, cache, state, "install");
    expect(repeatedInstall.code).toBe(0);
    expect((await readFile(stateFile, "utf8")).trim()).toBe(developmentDirectory);
    expect((await readdir(join(cache, "bene"))).filter((entry) => entry.startsWith("dev.")).length).toBe(1);

    const uninstall = await runDevScript(root, home, cache, state, "uninstall");
    expect(uninstall.code).toBe(0);
    expect(await Bun.file(developmentDirectory).exists()).toBe(false);
    expect(await Bun.file(stateFile).exists()).toBe(false);
    expect(await Bun.file(unrelated).exists()).toBe(true);

    const repeatedUninstall = await runDevScript(root, home, cache, state, "uninstall");
    expect(repeatedUninstall.code).toBe(0);
  });
});
