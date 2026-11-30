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

## Prerequisites

Configure `NPM_TOKEN` as a repository secret. Do not publish manually from a
workstation.

After publication, verify both installation paths:

```sh
pi install npm:bene-code-quality-hook
omp install bene-code-quality-hook
```
