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

The hook needs `check-code-quality`, `lizard`, and `semgrep` available on
`PATH`. Bun is required only for the repository's local installer and
contributor test commands.

```bash
check-code-quality --help
lizard --version
semgrep --version
```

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

Run `bun run test:all` before opening a pull request. See
[Contributing](CONTRIBUTING.md) for development conventions and
[Release](docs/RELEASE.md) for the GitHub release process.
