import { describe, expect, test } from "bun:test";
import { registerBeneCommand } from "../../src/bene-quality.ts";
import { getQualityMenuItems, type QualityMenuItem } from "../../src/presentation/quality-menu.ts";

type MenuContext = {
  readonly cwd: string;
  readonly ui: {
    readonly notify: (message: string, type?: string) => void;
    readonly select: (title: string, options: string[]) => Promise<string | undefined>;
  };
};

type RegisteredCommand = {
  readonly handler: (args: string, context: MenuContext) => Promise<void>;
};

type HostSurface = {
  readonly host: "pi" | "omp";
  readonly commands: Map<string, RegisteredCommand>;
  registerCommand(name: string, command: RegisteredCommand): void;
};

type PiEntrypointSurface = HostSurface & { readonly host: "pi" };
type OmpEntrypointSurface = HostSurface & { readonly host: "omp" };

function createHostSurface<T extends "pi" | "omp">(host: T): HostSurface & { readonly host: T } {
  const commands = new Map<string, RegisteredCommand>();
  return {
    host,
    commands,
    registerCommand(name, command) {
      commands.set(name, command);
    },
  };
}

async function captureSelectionOptions(host: HostSurface): Promise<string[]> {
  const command = host.commands.get("bene");
  if (!command) throw new Error("bene command was not registered");

  let capturedOptions: string[] | undefined;
  await command.handler("", {
    cwd: process.cwd(),
    ui: {
      notify: () => undefined,
      select: async (_title, options) => {
        capturedOptions = options;
        return undefined;
      },
    },
  });
  if (!capturedOptions) throw new Error("menu selection options were not captured");
  return capturedOptions;
}

function resolveMenuItems(
  options: readonly string[],
  sharedItems: readonly QualityMenuItem[],
): QualityMenuItem[] {
  return options.map((label) => {
    const item = sharedItems.find((candidate) => candidate.label === label);
    if (!item) throw new Error(`Unknown shared menu item: ${label}`);
    return item;
  });
}

describe("quality menu host entrypoints", () => {
  test("passes the complete ordered shared menu contract through Pi and OMP runtime entrypoints", async () => {
    const pi: PiEntrypointSurface = createHostSurface("pi");
    const omp: OmpEntrypointSurface = createHostSurface("omp");

    registerBeneCommand(pi as unknown as Parameters<typeof registerBeneCommand>[0]);
    registerBeneCommand(omp as unknown as Parameters<typeof registerBeneCommand>[0]);

    const sharedItems = getQualityMenuItems();
    const [piOptions, ompOptions] = await Promise.all([
      captureSelectionOptions(pi),
      captureSelectionOptions(omp),
    ]);

    expect(resolveMenuItems(piOptions, sharedItems)).toEqual([...sharedItems]);
    expect(resolveMenuItems(ompOptions, sharedItems)).toEqual([...sharedItems]);
    expect(ompOptions).toEqual(piOptions);
  });
});
