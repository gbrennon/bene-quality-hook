import { describe, expect, test } from "bun:test";
import { join } from "node:path";

const packageManifestPath = join(import.meta.dir, "..", "package.json");

type PackageManifest = {
  readonly name: string;
  readonly files: readonly string[];
  readonly pi: { readonly extensions: readonly string[] };
  readonly omp: { readonly extensions: readonly string[] };
  readonly peerDependencies: Record<string, string>;
  readonly peerDependenciesMeta: Record<string, { readonly optional: boolean }>;
};

describe("package manifest", () => {
  test("declares Pi and OMP extension entrypoints and host API peers", async () => {
    const manifest = (await Bun.file(packageManifestPath).json()) as PackageManifest;
    const hostApiPackages = [
      "@earendil-works/pi-coding-agent",
      "@oh-my-pi/pi-coding-agent",
    ];

    expect(manifest.name).toBe("bene-code-quality-hook");
    expect(manifest.files).toContain("src");
    expect(manifest.pi.extensions).toEqual(["./src/bene-quality.ts"]);
    expect(manifest.files).toContain("docs");
    expect(manifest.omp.extensions).toEqual(["./src/bene-quality.ts"]);

    for (const packageName of hostApiPackages) {
      expect(manifest.peerDependencies[packageName]).toBe("*");
      expect(manifest.peerDependenciesMeta[packageName]).toEqual({ optional: true });
    }
  });
});
