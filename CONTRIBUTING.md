# Contributing

This repository is a dependency-light Bun/TypeScript hook installed into both Pi
and OMP. Keep changes small, testable, and compatible with both hosts.

## First-time setup

Install [Bun](https://bun.sh/) and ensure `check-code-quality`, `lizard`, and
`semgrep` are available on `PATH`. Then clone the repository and run:

```sh
bun run setup
```

The setup recipe installs the Lefthook pre-push hook. It does not change your
agent credentials or user-level hook configuration.

## Daily checks

Use the package recipes instead of invoking individual tools from memory:

```sh
bun run test:unit  # fast repository tests
bun run test:e2e   # installed Pi/OMP acceptance flow
bun run test:all   # both gates
```

The pre-push hook runs the e2e gate automatically. E2e tests are human-owned:
agents may execute them but must not edit them. A human who intentionally changes
an e2e test must review the change and regenerate its hash manifest explicitly:

```sh
HUMAN_APPROVED_E2E_UPDATE=1 scripts/update-e2e-manifest.sh
```

## Settings smoke check

After installing the hook, open a fresh Pi or OMP session and use:

```text
/bene show
/bene set max-complexity 9
/bene reset max-complexity
```

Successful commands render a read-only panel in interactive sessions. The next
write or edit event uses the new settings; the values persist in the user config.

## Pull requests

1. Create a focused `feat/`, `fix/`, `chore/`, or `docs/` branch.
2. Add tests for behavior changes before implementation changes.
3. Run `bun run test:all`.
4. Push the branch and open a pull request describing scope and validation.
5. Keep unrelated formatting, generated files, and credentials out of commits.

## Release

Releases are automated through GitHub Actions and publish the npm package used
by both Pi and OMP:

1. Create a branch named `release/vX.Y.Z` (or `release/vX.Y.Z-rc.N`).
2. Update `package.json` to the matching version and open a pull request to
   `main`.
3. The release validation workflow checks the version, tag availability, and
   the repository `NPM_TOKEN` secret.
4. Merge the release pull request. GitHub Actions creates the matching `vX.Y.Z`
   tag.
5. The tag workflow creates a GitHub Release with the npm tarball, while the
   npm workflow publishes the same package. Stable releases use the `latest`
   dist-tag; release candidates use `next`.

The release workflows run the complete test gate, including the installed
Pi/OMP acceptance test. After publication, verify both installation paths:

```sh
pi install npm:bene-code-quality-hook
omp install bene-code-quality-hook
```

GitHub Actions requires `NPM_TOKEN` as a repository secret. Do not publish
manually from a workstation.
