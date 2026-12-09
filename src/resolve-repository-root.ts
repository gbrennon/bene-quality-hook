import { existsSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

export function resolveRepositoryRoot(cwd: string): string | undefined {
  let current = resolve(cwd);
  try {
    if (!statSync(current).isDirectory()) current = dirname(current);
  } catch {
    return undefined;
  }

  while (true) {
    if (existsSync(join(current, ".git"))) return current;
    const parent = dirname(current);
    if (parent === current) return undefined;
    current = parent;
  }
}
