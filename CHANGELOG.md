## [Unreleased]

### Features

- **semgrep**: Add Bene rule directory candidates
- **semgrep**: Resolve customized rule directories
- **semgrep**: Add global rule directory resolver
- **semgrep**: Extract shared isDirectory helper

### Bug Fixes

- **semgrep**: Make rule loading race-safe

### Refactor

- **semgrep**: Centralize global path probing
- **semgrep**: Use shared isDirectory helper

### Documentation

- **semgrep**: Document rule directory precedence

### Testing

- **semgrep**: Update repository rule path expectation
- **semgrep**: Cover repository rule destinations
- **semgrep**: Cover Bene repository paths
- **semgrep**: Cover global rule precedence
- **semgrep**: Cover global Bene precedence
- **semgrep**: Cover race-safe customized rules
## [0.3.0] - 2026-12-25

### Bug Fixes

- **installer**: Remove stale service entrypoint
- **installer**: Remove all stale root hooks
- **semgrep**: Pass bundled rules path explicitly

### Testing

- **settings**: Mirror quality settings test path
- **repository**: Mirror repository test layout
- **installer**: Cover all stale root modules
- **quality**: Group service test

### Miscellaneous Tasks

- **changelog**: Update generated changelog
- **changelog**: Update generated changelog
- **changelog**: Update generated changelog
## [0.2.2] - 2026-12-10

### Features

- **external-tools**: Add Lizard executor
- **presentation**: Define shared quality menu contract
- **presentation**: Add Pi and OMP menu projections

### Bug Fixes

- **semgrep**: Update bundled rule paths

### Refactor

- **external-tools**: Add Semgrep path module
- **external-tools**: Add Semgrep validation module
- **external-tools**: Add Semgrep rule store module
- **external-tools**: Update entrypoint imports
- **external-tools**: Delegate Lizard execution
- **external-tools**: Update repository rule imports
- **external-tools**: Remove old Semgrep index
- **external-tools**: Remove old Semgrep paths
- **external-tools**: Remove old Semgrep validation
- **external-tools**: Remove old Semgrep test
- **menu**: Consume shared presentation items
- **menu**: Use shared runtime provider
- **menu**: Remove unused Pi projection
- **menu**: Remove unused OMP projection
- **external-tools**: Add grouped Semgrep resolver
- **external-tools**: Add grouped repository rules
- **external-tools**: Update Semgrep entrypoint imports
- **external-tools**: Update Semgrep service imports
- **external-tools**: Remove old Semgrep resolver
- **external-tools**: Remove old repository rules
- **external-tools**: Remove old resolver test
- **external-tools**: Remove old repository test
- **semgrep**: Move bundled rules batch one
- **semgrep**: Move bundled rules batch two
- **semgrep**: Move bundled rules batch three
- **circuit-breaker**: Add grouped options module
- **circuit-breaker**: Add grouped record module
- **circuit-breaker**: Point root store at grouped values
- **circuit-breaker**: Export grouped values
- **circuit-breaker**: Remove old options path
- **circuit-breaker**: Remove old record path
- **semgrep**: Remove redundant resolver prefixes
- **quality**: Group host contracts
- **quality**: Preserve grouped contract files
- **settings**: Group quality configuration
- **quality**: Group source path policy
- **circuit-breaker**: Group store implementation
- **repository**: Group repository modules
- **external-tools**: Group availability checks
- **quality**: Group hook service

### Testing

- **external-tools**: Cover Lizard executor
- **external-tools**: Cover grouped Semgrep rule store
- **external-tools**: Update service imports
- **presentation**: Cover ordered menu contract
- **presentation**: Prove host menu parity
- **menu**: Verify shared labels reach host UI
- **menu**: Exercise both host entrypoints
- **external-tools**: Cover grouped Semgrep resolver
- **external-tools**: Cover grouped repository rules
- **external-tools**: Update Semgrep test imports

### Miscellaneous Tasks

- **changelog**: Update generated changelog
- **changelog**: Update generated changelog
- **changelog**: Update generated changelog
- **changelog**: Update generated changelog
- **changelog**: Update generated changelog
- **changelog**: Update generated changelog
- **changelog**: Update generated changelog
## [0.2.1] - 2026-12-09

### Bug Fixes

- Dispatch release workflows after tagging

### Miscellaneous Tasks

- **changelog**: Update generated changelog
## [0.2.0] - 2026-12-09

### Features

- **hook**: Add shared Pi and OMP code-quality extension
- **install**: Add installer for shared quality hook
- Enforce Lizard and Semgrep quality checks (#3)
- Select Semgrep rules by source language (#4)
- **settings**: Add persistent code-quality configuration
- **entrypoint**: Add command-only dev entrypoint
- **circuit-breaker**: Move state namespace to Bene
- **settings**: Move config namespace to Bene
- **installer**: Add isolated development install
- **package**: Expose Pi and OMP manifests
- Publish bene hook under scoped package
- **quality**: Use direct lizard and semgrep checks
- **command**: Add Semgrep rule customization commands
- **service**: Use customized Semgrep fallback rules
- **resolver**: Resolve customized Semgrep fallbacks
- **store**: Add Semgrep rule store facade
- **store**: Add Semgrep rule paths
- **settings**: Define dynamic quality setting entries
- **settings**: Render all settings dynamically
- **rules**: List bundled rule files
- **menu**: Add code quality rule customization
- **rules**: Discover repository rule directories
- **rules**: Persist selected repository rules
- **menu**: Persist selected repository rules
- Add disposable dev toggle
- Detect rules from extensionless scripts
- Add repository quality settings store
- Resolve repository roots
- Resolve rules from repository roots
- Resolve quality settings per repository
- Add repository settings commands
- Add repository Lizard menu

### Bug Fixes

- **install**: Bundle a single host extension
- **dev**: Tolerate existing hook path configuration
- **package**: Use planned Bene package name
- **ci**: Create releases without runner gh
- **ci**: Preserve release note content
- **ci**: Read release notes with jq
- **ci**: Avoid actionlint self-install
- **runtime**: Remove Bun-only tool lookup
- **store**: Validate rules on destination filesystem
- **release**: Run notes generation from repo root
- **ci**: Push changelog updates to main
- Target dev bundles for Node
- Require shebangs for script detection

### Refactor

- Split quality hook modules (#1)
- **entrypoint**: Rename quality entrypoint
- **rules**: Rename Bash rule identifiers
- **rules**: Rename C++ rule identifiers
- **rules**: Rename C# rule identifiers
- **rules**: Rename default rule identifiers
- **rules**: Rename Go rule identifiers
- **rules**: Rename Haskell rule identifiers
- **rules**: Rename Java rule identifiers
- **rules**: Rename JavaScript rule identifiers
- **rules**: Rename Kotlin rule identifiers
- **rules**: Rename Lua rule identifiers
- **rules**: Rename PHP rule identifiers
- **rules**: Rename Python rule identifiers
- **rules**: Rename Ruby rule identifiers
- **rules**: Rename Rust rule identifiers
- **rules**: Rename Scala rule identifiers
- **rules**: Rename Swift rule identifiers
- **rules**: Rename TypeScript rule identifiers
- **test**: Rename quality entrypoint tests
- **command**: Rename public rules command

### Documentation

- Document installation and testing
- Add contributor workflow guide
- **contributing**: Update Bene smoke commands
- **readme**: Document Bene development install
- Document GitHub release and Bene usage
- Document quality tool prerequisites
- Split usage and release guides
- Add initial changelog
- **changelog**: Complete v0.1.0
- Update Forgejo documentation (CONTRIBUTING.md)
- Update Forgejo documentation (docs/RELEASE.md)
- Update Forgejo documentation (docs/USAGE.md)
- Update Forgejo documentation (README.md)
- **semgrep**: Document customized fallback rules
- **rules**: Document repository persistence
- Clarify Bene quick start
- Restructure Bene usage guide

### Testing

- **hook**: Cover path filtering and circuit breaker
- Mirror tests to source paths (#2)
- Cover bundled Semgrep installation (#5)
- **e2e**: Protect installed hook acceptance tests
- **circuit-breaker**: Cover Bene state namespace
- **installer**: Cover development installation
- **service**: Update Bene temporary paths
- **settings**: Cover Bene config namespace
- **semgrep**: Update Bene temporary paths
- **e2e**: Update installed Bene hook
- Co-locate e2e coverage with test suite
- Update relocated e2e manifest path
- **install**: Isolate concurrent temp homes
- **install**: Inject available tools in fixture
- **e2e**: Isolate installed hook fixture
- **e2e**: Update guarded source hash
- **command**: Cover Semgrep command completion
- **service**: Cover customized Semgrep rules
- **resolver**: Cover customized fallback precedence
- **store**: Cover rule persistence and reset
- **settings**: Cover dynamic setting entries
- **rules**: Cover bundled rule listing
- **menu**: Expose bundled rule customization
- **command**: Cover agnostic rules completion
- **rules**: Cover repository directory discovery
- **rules**: Cover selected rule persistence
- **menu**: Cover confirmed repository persistence
- Cover Node extension loading
- Cover disposable dev toggle
- Cover shebang rule detection
- Reject non-shebang language matches
- Cover repository settings persistence
- Cover repository root resolution
- Cover nested repository rule lookup
- Cover repository quality resolution
- Cover repository settings commands

### Continuous Integration

- **release**: Validate release pull requests
- **release**: Create tags for merged releases
- **release**: Publish npm release tarballs
- **release**: Create GitHub releases
- Generate GitHub release notes with git-cliff
- Add Forgejo automation file (.actionlint.yaml)
- Add Forgejo automation file (.forgejo/actions/create-forge-release/action.yml)
- Add Forgejo automation file (.forgejo/actions/generate-release-notes/action.yml)
- Add Forgejo automation file (.forgejo/actions/package-npm-release/action.yml)
- Add Forgejo automation file (.forgejo/actions/push-release-tag/action.yml)
- Add Forgejo automation file (.forgejo/actions/upload-forge-release-asset/action.yml)
- Add Forgejo automation file (.forgejo/actions/validate-npm-release/action.yml)
- Add Forgejo automation file (.forgejo/actions/validate-release-branch/action.yml)
- Add Forgejo automation file (.forgejo/workflows/ci.yml)
- Add Forgejo automation file (.forgejo/workflows/create-codeberg-release.yml)
- Add Forgejo automation file (.forgejo/workflows/create-github-release.yml)
- Add Forgejo automation file (.forgejo/workflows/create-release-tag.yml)
- Add Forgejo automation file (.forgejo/workflows/publish-npm.yml)
- Add Forgejo automation file (.forgejo/workflows/release-pr.yml)
- Add Forgejo automation file (.forgejo/workflows/update-changelog.yml)
- Add release helper script (scripts/ensure-git-cliff.sh)
- Add release helper script (scripts/release-notes.sh)

### Miscellaneous Tasks

- Add manifest and test script
- **hooks**: Run protected e2e tests before push
- **dev**: Add contributor setup recipes
- **package**: Publish package to npm
- **e2e**: Refresh test hash manifest
- Move e2e guidance with test
- Automate changelog updates
- **ci**: Use local runner for GitHub releases
- **ci**: Use local runner for release tags
- **ci**: Use local runner for npm publishing
- **ci**: Use local runner for release validation
- **ci**: Use local runner for changelog updates
- **changelog**: Update generated changelog
- Remove obsolete GitHub workflow (.github/workflows/create-github-release.yml)
- Remove obsolete GitHub workflow (.github/workflows/create-release-tag.yml)
- Remove obsolete GitHub workflow (.github/workflows/publish-npm.yml)
- Remove obsolete GitHub workflow (.github/workflows/release-pr.yml)
- Remove obsolete GitHub workflow (.github/workflows/update-changelog.yml)
- **changelog**: Update generated changelog
- **changelog**: Update generated changelog
- **changelog**: Update generated changelog
- **changelog**: Update generated changelog
- **changelog**: Update generated changelog
- **changelog**: Update generated changelog
- **changelog**: Update generated changelog
- **changelog**: Update generated changelog
- Ignore node modules
- **changelog**: Update generated changelog
