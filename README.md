# Bene Code Quality Hook

This project installs the shared Bene quality hook for Pi and OMP.

## What it does

Bene is a shared quality hook for Pi and OMP. It observes completed tool
results, runs Lizard and Semgrep for modified source files, and applies the
configured rules before the next write or edit continues.
The `/bene` command lets you inspect and change those settings without editing
configuration files by hand.

## Why Bene

“Bene” is a short reference to the Bene Gesserit in David Lynch's 1984 film
*Dune*. David Lynch is the author's favorite cinema director, and the name also
fits the hook's disciplined, rule-driven behavior.

## Prerequisites

The hook requires `lizard` and `semgrep` on `PATH`. It detects missing commands
but never installs them automatically. If either is missing, Bene explains what
to install and leaves quality enforcement disabled.
Python 3 with pip is needed for the manual Lizard and Semgrep setup. Bun is
required only for the repository's local installer and contributor test
commands.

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

## Install

Published package:

```bash
pi install npm:@gbrennon/bene-code-quality-hook
omp install @gbrennon/bene-code-quality-hook
```

From a checkout, `./scripts/install.sh` replaces the loose hook files for both
hosts. See [Usage](docs/USAGE.md) for local installation, configuration, and
quality-check details.

## Development and releases

Run `bun run test:all` before opening a pull request. Codeberg is the
authoritative repository and runs the workflows in `.forgejo/workflows/`.
Codeberg Actions must be enabled for the repository and require a registered
runner labeled `codeberg-small` or `codeberg-medium`.

Release workflows create the Codeberg release, publish the npm package, and
create the mirrored GitHub release using the `GH_RELEASE_TOKEN` secret. See
[Contributing](CONTRIBUTING.md) for development conventions and
[Usage](docs/USAGE.md) for release configuration.
