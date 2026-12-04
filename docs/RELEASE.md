# Release

Bene releases are automated through Codeberg Actions in
`.forgejo/workflows/`. The workflow publishes the npm package consumed by both
Pi and OMP, creates the Codeberg release, and mirrors the release to GitHub.

## Release process

1. Create a branch named `release/vX.Y.Z` or `release/vX.Y.Z-rc.N`.
2. Update `package.json` to the matching version.
3. Open a pull request from the release branch to `main`.
4. Codeberg Actions validates the version, tag availability, and the repository
   `NPM_TOKEN` and `GH_RELEASE_TOKEN` secrets.
5. Merge the release pull request. Codeberg Actions creates the matching tag.
6. The tag triggers Codeberg release creation, GitHub release mirroring, and npm
   publication.

Stable releases use the npm `latest` dist-tag. Release candidates use `next`.
The publication workflow runs `bun run test:all`, including the installed
Pi/OMP acceptance test, before publishing.

## Changelog automation

Merged pull requests to `main` trigger `.forgejo/workflows/update-changelog.yml`.
That workflow installs the pinned `git-cliff` binary with
`scripts/ensure-git-cliff.sh`, then opens or updates `chore/changelog/main`
with the generated `CHANGELOG.md`. Merge that changelog pull request before
preparing a release.

The initial `0.1.0` changelog was generated with:

```sh
git-cliff --config cliff.toml --tag v0.1.0 --output CHANGELOG.md
```

`cliff.toml` follows the project's conventional commit categories and Ephact's
style: release headings, `Features`, `Bug Fixes`, `Refactor`, `Documentation`,
and other groups, with scoped entries such as `**package**: Add Pi manifest`.

Configure `NPM_TOKEN` and `GH_RELEASE_TOKEN` as repository secrets. Enable
Codeberg Actions and register a runner labeled `codeberg-small` or
`codeberg-medium`. Do not publish manually from a workstation.

After publication, verify both installation paths:

```sh
pi install npm:@gbrennon/bene-code-quality-hook
omp install @gbrennon/bene-code-quality-hook
```
