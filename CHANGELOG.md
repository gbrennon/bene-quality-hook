## [Unreleased]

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

### Bug Fixes

- **install**: Bundle a single host extension
- **dev**: Tolerate existing hook path configuration
- **package**: Use planned Bene package name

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

### Documentation

- Document installation and testing
- Add contributor workflow guide
- **contributing**: Update Bene smoke commands
- **readme**: Document Bene development install
- Document GitHub release and Bene usage
- Document quality tool prerequisites
- Split usage and release guides
- Add initial changelog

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

### Continuous Integration

- **release**: Validate release pull requests
- **release**: Create tags for merged releases
- **release**: Publish npm release tarballs
- **release**: Create GitHub releases
- Generate GitHub release notes with git-cliff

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
