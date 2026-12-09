# Usage

Bene is a shared quality hook for Pi and OMP. It observes completed tool
results and runs Lizard and Semgrep for modified source files before the next
write or edit continues.

## Prerequisites

The hook requires `lizard` and `semgrep` on `PATH`. It detects missing commands
but never installs them automatically. If either is missing, Bene explains what
to install and leaves quality enforcement disabled.
Python 3 with pip is needed for the manual Lizard and Semgrep setup. Bun is
required only for the repository's local installer and contributor test
commands.
For manual diagnostics, verify the required commands with:

```bash
lizard --version
semgrep --version
```

Manual Lizard and Semgrep setup:

```bash
python3 -m pip install --user lizard
python3 -m pip install --user semgrep
```

Ensure Python's user-bin directory is on `PATH` after installation.

## Install the published package

```bash
pi install npm:@gbrennon/bene-code-quality-hook
omp install @gbrennon/bene-code-quality-hook
```

The package manifest exposes the shared entrypoint to both hosts.

## Install loose local files

From a checkout, use:

```bash
./scripts/install.sh
```

This replaces the Bene quality hook in both `~/.pi/agent/extensions` and
`~/.omp/agent/hooks/post`. It does not install or modify notification hooks.
The local installer requires Bun; set `BUN_COMMAND` when Bun is not on the
usual `PATH`.

For manual command testing without activating the tool-result hook:

```bash
./scripts/install.sh --dev
```

The development entrypoint registers `/bene` but not `tool_result`, so it
cannot run quality checks automatically. The installer prints its path and the
bundled rules directory.

## Configure Bene

The hook stores settings in
`$XDG_CONFIG_HOME/bene/code-quality-hook.json`, or
`$HOME/.config/bene/code-quality-hook.json` when `XDG_CONFIG_HOME` is unset.

Available settings and defaults:

- `max-complexity=5`
- `max-function-length=50`
- `max-arguments=5`
- `circuit-breaker-threshold=3`
- `circuit-breaker-state-path` unset, using environment/default resolution

Use the shared command in Pi or OMP:

```text
/bene menu
/bene show
/bene set max-complexity 9
/bene reset max-complexity
/bene reset
```

In an interactive TUI, `/bene` or `/bene menu` opens a settings menu. The
`show`, `set`, and `reset` forms remain available for scripting and
non-interactive sessions. Changes apply to the next write or edit event and
persist for later sessions.

Customize bundled Semgrep rules interactively:

```text
/bene semgrep show
/bene semgrep edit python
/bene semgrep reset python
/bene semgrep reset
```

Repository Semgrep configuration always takes precedence. When no repository
configuration is present, Bene uses a customized copy from
`$XDG_CONFIG_HOME/bene/semgrep-rules/` when available, then the installed
bundled rules. Edits are validated by `semgrep --validate` before they are
saved. Repository rule files are never modified.

Circuit-breaker state uses `$XDG_STATE_HOME/bene/hook-circuit-breaker.json`, or
`$HOME/.local/state/bene/hook-circuit-breaker.json` when `XDG_STATE_HOME` is
unset. `BENE_CIRCUIT_BREAKER_THRESHOLD` and `BENE_CIRCUIT_BREAKER_STATE` remain
fallbacks when no persisted override exists.

## Quality checks

Lizard limits are cyclomatic complexity 5, function length 50, and 5
arguments. Semgrep configuration is selected in this order:

1. the repository's `.semgrep` directory or config file;
2. the repository's `semgrep` directory or config file;
3. a customized bundled rule file in Bene's configuration directory;
4. the bundled rules installed alongside the hook.

Bundled rules cover Python, Rust, Scala, Go, Java, Kotlin, Haskell, TypeScript,
JavaScript, Swift, C/C++, C#, Ruby, PHP, Lua, and Bash. Unsupported extensions
use the default rules.

## Codeberg Actions

Codeberg is the authoritative repository and runs CI and release automation
from `.forgejo/workflows/`. Enable Actions in the repository settings and
register a Forgejo Runner with the `codeberg-small` or `codeberg-medium` label.

Configure these repository secrets before releasing:

- `NPM_TOKEN` for npm publication.
- `GH_RELEASE_TOKEN` for creating and uploading the mirrored GitHub release.

Forgejo creates the Codeberg release with its automatic `github.token`, then
uses `GH_RELEASE_TOKEN` for the GitHub API. The mirrored GitHub repository does
not need its own workflow files.
