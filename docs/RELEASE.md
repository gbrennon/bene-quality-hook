# Release

Bene releases are automated through GitHub Actions. The workflow publishes the
npm package consumed by both Pi and OMP and creates a GitHub Release with the
same tarball.

## Release process

1. Create a branch named `release/vX.Y.Z` or `release/vX.Y.Z-rc.N`.
2. Update `package.json` to the matching version.
3. Open a pull request from the release branch to `main`.
4. GitHub validates the version, tag availability, and the repository
   `NPM_TOKEN` secret.
5. Merge the release pull request. GitHub Actions creates the matching tag.
6. The tag triggers GitHub Release creation and npm publication.

Stable releases use the npm `latest` dist-tag. Release candidates use `next`.
The publication workflow runs `bun run test:all`, including the installed
Pi/OMP acceptance test, before publishing.

## Changelog automation

Merged pull requests to `main` trigger `.github/workflows/update-changelog.yml`.
That workflow runs `orhun/git-cliff-action@v4` with the repository's
`cliff.toml`, then opens or updates `chore/changelog/main` with the generated
`CHANGELOG.md`. Merge that changelog pull request before preparing a release.

The initial `0.1.0` changelog was generated with:

```sh
git-cliff --config cliff.toml --tag v0.1.0 --output CHANGELOG.md
```

`cliff.toml` follows the project's conventional commit categories and Ephact's
style: release headings, `Features`, `Bug Fixes`, `Refactor`, `Documentation`,
and other groups, with scoped entries such as `**package**: Add Pi manifest`.

## Prerequisites

Configure `NPM_TOKEN` as a repository secret. Do not publish manually from a
workstation.

After publication, verify both installation paths:

```sh
pi install npm:@gbrennon/bene-code-quality-hook
omp install @gbrennon/bene-code-quality-hook
```
