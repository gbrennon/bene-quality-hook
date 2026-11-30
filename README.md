# Bene Code Quality Hook

This project installs the shared Bene quality hook for Pi and OMP.

## What it does

Bene is a shared quality hook for Pi and OMP. It observes completed tool
results, runs `check-code-quality` for modified source files, and applies the
configured Lizard and Semgrep rules before the next write or edit continues.
The `/bene` command lets you inspect and change those settings without editing
configuration files by hand.

## Why Bene

“Bene” is a short reference to the Bene Gesserit in David Lynch's 1984 film
*Dune*. David Lynch is the author's favorite cinema director, and the name also
fits the hook's disciplined, rule-driven behavior.

## Prerequisites

The hook invokes `check-code-quality` after Pi or OMP completes a source-file
write or edit. Ensure `check-code-quality`, `lizard`, and `semgrep` are
installed and available on `PATH`:

```bash
check-code-quality --help
lizard --version
semgrep --version
```

The installer does not install these quality tools. Bun is required only when
using the repository's local installer or contributor test commands.

## Install

```bash
./scripts/install.sh
```

Installation requires Bun for this local installer. Set `BUN_COMMAND` to the
Bun executable when it is not available on the default `PATH`.

The installer updates only the quality hook files. It does not install or modify
notification hooks.

For published package installation, use the host package manager:

```bash
pi install npm:bene-code-quality-hook
omp install bene-code-quality-hook
```

The package manifest exposes `src/bene-quality.ts` to both Pi and OMP. The
installer above remains available for replacing loose local files in the Pi
and OMP hook directories.

For manual command testing without activating the tool-result hook, run:

```bash
./scripts/install.sh --dev
```

This installs the command-only entrypoint at
`${BENE_DEV_INSTALL_DIR:-${XDG_CACHE_HOME:-$HOME/.cache}/bene/dev}/bene-quality-dev.ts`
and the bundled rules beside it. Set `BENE_DEV_INSTALL_DIR` to choose another
development directory. The development entrypoint registers `/bene` but does
not register `tool_result`, so it cannot run quality checks automatically.
The installer prints the entrypoint path. To verify it manually, replace the
placeholder path in this command:

```bash
dev_entrypoint="/path/from-installer-output/bene-quality-dev.ts"
bun -e '
const m = await import(process.argv[1]);
const names = [];
m.default({ registerCommand(name) { names.push(name); }, on() {
  throw new Error("unexpected tool_result registration");
} });
console.log(JSON.stringify(names));
' "$dev_entrypoint"
```

The command should print `["bene"]` and fail if the development entrypoint
registers `tool_result`.

## Test

```bash
bun test
```


## Settings

The hook stores settings in
`$XDG_CONFIG_HOME/bene/code-quality-hook.json`, or
`$HOME/.config/bene/code-quality-hook.json` when `XDG_CONFIG_HOME` is
unset.

Available settings and defaults:

- `max-complexity=5`
- `max-function-length=50`
- `max-arguments=5`
- `circuit-breaker-threshold=3`
- `circuit-breaker-state-path` unset, using existing environment/default resolution

Use the shared command in Pi or OMP:

```text
/bene menu
/bene show
/bene set max-complexity 9
/bene reset max-complexity
/bene reset
```

In an interactive TUI, `/bene` or `/bene menu` opens a settings
menu. Successful `show`, `set`, and `reset` commands display the resolved
settings in the same read-only panel; it is display-only and not sent to the
model. Editing a setting opens a prefilled editor with its current value.
Without an interactive UI, the bare command shows the current settings. The
`show`, `set`, and `reset` forms remain available for scripting and
non-interactive sessions. While typing `/bene`, the TUI offers
completions for `menu`, `show`, `set`, `reset`, and setting keys.

Successful changes apply to the next write or edit event in the current session
and persist for later sessions. Semgrep repository discovery is unchanged.
Circuit-breaker state uses `$XDG_STATE_HOME/bene/hook-circuit-breaker.json`, or
`$HOME/.local/state/bene/hook-circuit-breaker.json` when `XDG_STATE_HOME` is
unset. `BENE_CIRCUIT_BREAKER_THRESHOLD` and `BENE_CIRCUIT_BREAKER_STATE`
remain fallbacks when no persisted override exists.

## Quality checks

For each modified source file, the hook runs `check-code-quality` with Lizard
limits of cyclomatic complexity 5, function length 50, and 5 arguments.
Semgrep configuration is selected in this order:

1. the repository's `.semgrep` directory or config file;
2. the repository's `semgrep` directory or config file;
3. the bundled rules installed alongside the hook.

Repository rules therefore take precedence, while repositories without Semgrep
configuration still receive language-specific hook defaults. Bundled rules are
selected from the modified file extension for Python, Rust, Scala, Go, Java,
Kotlin, Haskell, TypeScript, JavaScript, Swift, C/C++, C#, Ruby, PHP, Lua, and
Bash; unsupported extensions use the default rules.
