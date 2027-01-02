# Usage

Bene observes completed Pi and OMP tool results. For a successful write or
edit of a source file, it runs Lizard and Semgrep from the current repository
before the next write or edit continues.

## 1. Install and verify prerequisites

Bene needs these commands on `PATH`:

```bash
lizard --version
semgrep --version
```

If a command is missing, install it manually and restart Pi or OMP:

```bash
python3 -m pip install --user lizard
python3 -m pip install --user semgrep
```

Bun is needed only for the checkout installer and contributor test commands.

### Published package

```bash
pi install npm:@gbrennon/bene-code-quality-hook
omp install @gbrennon/bene-code-quality-hook
```

### Checkout installation

```bash
./scripts/install.sh
```

This replaces the Bene files in `~/.pi/agent/extensions` and
`~/.omp/agent/hooks/post`. It does not install or modify notification hooks.
Set `BUN_COMMAND` when Bun is not available on the usual `PATH`.

For a disposable `/bene` command without automatic quality checks:

```bash
./scripts/dev.sh install
./scripts/dev.sh status
./scripts/dev.sh uninstall
```

The development toggle records and removes only the directory it owns. It is
safe to run `install` or `uninstall` repeatedly.

## 2. Configuration scopes

Bene resolves settings from two scopes:

| Scope | File | Purpose |
| --- | --- | --- |
| Global | `$XDG_CONFIG_HOME/bene/code-quality-hook.json` | Personal defaults |
| Repository | `<repository>/.bene/code-quality-hook.json` | Project-specific Lizard limits |

When `XDG_CONFIG_HOME` is unset, Bene uses `$HOME/.config/bene`. Repository
settings are found from nested directories and worktrees by locating the Git
root. Repository values override only the global values they define; circuit
breaker settings remain global.

Default Lizard settings are:

| Setting | Default |
| --- | ---: |
| `max-complexity` | `5` |
| `max-function-length` | `50` |
| `max-arguments` | `5` |
| `circuit-breaker-threshold` | `3` |
| `circuit-breaker-state-path` | unset |

### Interactive commands

Run `/bene` or `/bene menu` to open the settings menu. It can show global
settings, edit global settings, customize repository Lizard settings, and reset
values. The repository action writes only the selected Lizard limit to the
repository file.

The command forms are useful for scripts and non-interactive sessions:

```text
/bene show
/bene set max-complexity 5
/bene reset max-complexity
/bene reset
/bene repo menu
/bene repo show
/bene repo set max-complexity 8
/bene repo reset max-complexity
/bene repo reset
```

The repository file is ordinary JSON and can be reviewed with the rest of the
project configuration. Writes are validated and replaced atomically.

Circuit-breaker state is stored at
`$XDG_STATE_HOME/bene/hook-circuit-breaker.json`, or
`$HOME/.local/state/bene/hook-circuit-breaker.json` when `XDG_STATE_HOME` is
unset. `BENE_CIRCUIT_BREAKER_THRESHOLD` and `BENE_CIRCUIT_BREAKER_STATE` remain
fallbacks when no persisted override exists.

## 3. Semgrep rule selection

Bene uses the first matching source in this order:

1. explicit repository `.semgrep` or `semgrep` configuration;
2. repository rule directories, in this exact precedence order:
   `.bene/ast/`, `.bene/code-quality-rules/`, `.ast/rules/`,
   `.semgrep-rules/`, `.code-quality-rules/`;
3. global customized rule directories under `$XDG_CONFIG_HOME/bene/`, in this
   exact precedence order: `.bene/ast/`, `.bene/code-quality-rules/`, `ast/`,
   `code-quality-rules/`, `.ast/rules/`, `.semgrep-rules/`,
   `.code-quality-rules/`, and the legacy `semgrep-rules/`;
4. the bundled rule file installed with Bene.

The first matching repository rule directory is used for both Semgrep
execution and persisted selected rules. The first matching global customized
directory is used for both Semgrep execution and global rule persistence. When
no supported repository rule directory exists, Bene creates `.bene/ast/` from
selected bundled rules. When no global customized directory exists, Bene
creates `$XDG_CONFIG_HOME/bene/ast/`. The interactive action `Persist code
quality rules in this repository` requires confirmation and validates generated
files with `semgrep --validate` before replacing them.

### Repository architecture policy

This repository tracks `.bene/ast/` as its Semgrep configuration. Because `.bene/ast/`
has higher precedence than lower-priority repository rule directories, it replaces
the bundled fallback for this repository rather than augmenting it.
`.bene/ast/typescript.yml` intentionally carries the existing TypeScript security
rules, while new architecture checks live in `.bene/ast/architecture.yml`.

The architecture policy uses these layer and filename conventions:

- domain code lives under `src/domain/` and may contain only domain dependencies;
- application code lives under `src/application/`;
- inbound and outbound ports live under
  `src/application/ports/inbound/` and `src/application/ports/outbound/`;
- application services live under `src/application/services/`;
- infrastructure adapters live under `src/infrastructure/adapters/`;
- the infrastructure DI container lives under `src/infrastructure/di/`;
- the presentation composition root is the `CompositionRoot` class in the
  kebab-case `composition-root.ts` convention;
- a source file containing one class uses the class name converted to kebab-case
  for its filename.

The enforced dependency and construction rules are:

- domain and application code do not import outer layers or frameworks;
- port modules contain interfaces and imports only;
- each application service implements the single inbound port it imports;
- application services depend only on application outbound-port interfaces;
- inbound-port implementations are application services;
- outbound-port implementations are infrastructure adapters;
- application service and adapter construction occurs in the infrastructure DI
  container;
- presentation consumes ready-to-use services through `CompositionRoot` or the
  DI container, rather than constructing services or adapters;
- composition-root wiring cannot pass raw literal constructor arguments; and
- each source file contains one class.

These checks are single-file and syntactic. Semgrep cannot prove a complete
repository dependency graph, runtime object graph, cross-file interface
conformance, or side-effect freedom. Path aliases, generated files, and
unrecognized import forms may require additional rules. Run
`bash scripts/verify-architecture-rules.sh` to validate the YAML and both the
positive and negative architecture fixtures.

Use the neutral `rules` command for global rule customization:

```text
/bene rules show python
/bene rules edit python
/bene rules reset python
/bene rules reset
```

## 4. Automatic language detection

Bene selects the bundled rule file from the modified path when no custom
repository or global rules apply:

- known extensions map directly to a bundled language file (`.py`, `.rs`,
  `.ts`, `.js`, `.go`, and the other supported extensions);
- extensionless files are inspected for a shebang, including Python, shell,
  JavaScript runtimes, Ruby, PHP, and Lua;
- unknown extensions and extensionless files without a recognized shebang use
  `default.yml`.

Custom configurations always take precedence over this detector. Bundled rules
cover Python, Rust, Scala, Go, Java, Kotlin, Haskell, TypeScript, JavaScript,
Swift, C/C++, C#, Ruby, PHP, Lua, and Bash.

## 5. When a check fails

Bene appends the failed tool output to the tool result. Fix the reported source
or configuration and retry the write. Repeated failures for the same file open
the circuit breaker; reading the file or passing a successful check resets it.

If Bene reports missing commands, install them as described in
[Prerequisites](#1-install-and-verify-prerequisites), then restart Pi or OMP.

## 6. Codeberg Actions

Codeberg is the authoritative repository and runs CI and release automation
from `.forgejo/workflows/`. Enable Actions and register a Forgejo Runner with
the `codeberg-small` or `codeberg-medium` label.

Release credentials are repository secrets:

- `NPM_TOKEN` for npm publication;
- `GH_RELEASE_TOKEN` for the mirrored GitHub release.

See [Release](RELEASE.md) for the release sequence. The mirrored GitHub
repository does not need its own workflow files.
