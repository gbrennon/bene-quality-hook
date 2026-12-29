# Bene Code Quality Hook

> [!NOTE]
> If you are viewing this repository elsewhere, please be aware that it may be
> a read-only mirror. The original repository lives on Codeberg:
> [https://codeberg.org/gbrennon/bene-quality-hook](https://codeberg.org/gbrennon/bene-quality-hook).

Bene is a shared post-tool quality hook for Pi and OMP. After a successful
write or edit, it checks the modified source file with Lizard and Semgrep
before the next change continues.

## Quick start

Install the published package in the host you use:

```bash
pi install npm:@gbrennon/bene-code-quality-hook
omp install @gbrennon/bene-code-quality-hook
```

Bene requires `lizard` and `semgrep` on `PATH`. Check the tools before starting
Pi or OMP:

```bash
lizard --version
semgrep --version
```

If either command is missing, install the missing tool with Python and restart
the host:

```bash
python3 -m pip install --user lizard
python3 -m pip install --user semgrep
```

See [Usage](docs/USAGE.md) for local installation, configuration scopes,
repository overrides, rule selection, and troubleshooting.

## Install from a checkout

The local installer replaces the Bene files for both hosts:

```bash
./scripts/install.sh
```

For a disposable development entrypoint that registers `/bene` without the
automatic `tool_result` hook, use:

```bash
./scripts/dev.sh install
./scripts/dev.sh status
./scripts/dev.sh uninstall
```

## What Bene checks

- **Lizard** enforces complexity, function length, and argument limits.
- **Semgrep** applies language-specific bundled rules or repository rules.
- **Circuit breaking** stops repeated failures for one file until a read or a
  successful check resets that file's failure state.

Bene chooses repository-local configuration before global configuration. The
`/bene` command exposes both interactive and scriptable forms, so projects can
keep their quality policy in `.bene/code-quality-hook.json` without changing a
user's global defaults.

## Development and releases

Run the complete local gate before opening a pull request:

```bash
bun run test:all
```

Codeberg is the authoritative repository and runs the workflows in
`.forgejo/workflows/`. See [Release](docs/RELEASE.md) for the release process
and required secrets. See [Usage](docs/USAGE.md) for operational configuration.

## Why Bene

“Bene” is a short reference to the Bene Gesserit in David Lynch's 1984 film
*Dune*. The name also fits the hook's disciplined, rule-driven behavior.
