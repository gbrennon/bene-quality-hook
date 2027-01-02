#!/usr/bin/env bash
set -euo pipefail

if ! command -v semgrep >/dev/null 2>&1 || ! semgrep --help >/dev/null 2>&1; then
  echo "Semgrep is required to verify architecture rules; install semgrep and retry." >&2
  exit 1
fi

repo_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
fixture_root="$repo_root/test/fixtures/architecture-rules"
temporary_root=$(mktemp -d)
trap 'rm -rf "$temporary_root"' EXIT

copy_policy() {
  local destination=$1
  mkdir -p "$destination/.bene"
  cp -R "$repo_root/.bene/ast" "$destination/.bene/ast"
}

copy_policy "$temporary_root/policy"
copy_policy "$temporary_root/valid"
copy_policy "$temporary_root/invalid"
cp -R "$fixture_root/valid/src" "$temporary_root/valid/src"
cp -R "$fixture_root/invalid/src" "$temporary_root/invalid/src"

kebab_case() {
  printf '%s' "$1" |
    sed -E 's/([A-Z]+)([A-Z][a-z])/\1-\2/g; s/([a-z0-9])([A-Z])/\1-\2/g' |
    tr '[:upper:]' '[:lower:]'
}

assert_class_filenames() {
  local source_root=$1
  local source_file class_names class_count class_name expected_name actual_name
  while IFS= read -r source_file; do
    class_names=$(grep -Eo 'class[[:space:]]+[A-Za-z_$][A-Za-z0-9_$]*' "$source_file" |
      sed -E 's/^class[[:space:]]+//' || true)
    class_count=$(printf '%s\n' "$class_names" | sed '/^$/d' | wc -l)
    if [[ $class_count -ne 1 ]]; then
      continue
    fi
    class_name=$(printf '%s\n' "$class_names")
    expected_name="$(kebab_case "$class_name").ts"
    actual_name=$(basename "$source_file")
    if [[ $actual_name != "$expected_name" ]]; then
      echo "Class $class_name must be declared in $expected_name, found $actual_name." >&2
      exit 1
    fi
  done < <(find "$source_root/src" -type f -name '*.ts' ! -name '*.d.ts' -print)
}

assert_class_filenames "$temporary_root/valid"
assert_class_filenames "$temporary_root/invalid"

semgrep --validate --config "$temporary_root/policy/.bene/ast" >/dev/null

(
  cd "$temporary_root/valid"
  semgrep --project-root . --config .bene/ast --error --json src
) > "$temporary_root/valid.json"
if grep -q '"check_id"' "$temporary_root/valid.json"; then
  echo "Valid architecture fixtures produced findings:" >&2
  grep '"check_id"' "$temporary_root/valid.json" >&2
  exit 1
fi

set +e
(
  cd "$temporary_root/invalid"
  semgrep --project-root . --config .bene/ast --error --json src
) > "$temporary_root/invalid.json"
invalid_status=$?
set -e
if [[ $invalid_status -eq 0 ]]; then
  echo "Invalid architecture fixtures unexpectedly produced no Semgrep findings." >&2
  exit 1
fi

expected_ids=(
  bene-architecture-typescript-domain-imports-only-domain
  bene-architecture-typescript-application-imports-only-domain-and-ports
  bene-architecture-typescript-ports-are-interfaces
  bene-architecture-typescript-inbound-port-implementation-location
  bene-architecture-typescript-application-service-location
  bene-architecture-typescript-outbound-port-implementation-location
  bene-architecture-typescript-adapter-location
  bene-architecture-typescript-service-instantiation-only-in-di
  bene-architecture-typescript-adapter-instantiation-only-in-di
  bene-architecture-typescript-application-services-depend-on-ports
  bene-architecture-typescript-application-service-outbound-port-provenance
  bene-architecture-typescript-application-service-inbound-port-import
  bene-architecture-typescript-presentation-no-infrastructure-dependency
  bene-architecture-typescript-composition-root-no-literal-constructor-arguments
  bene-architecture-typescript-one-class-per-file
)

for rule_id in "${expected_ids[@]}"; do
  if ! grep -Fq "$rule_id" "$temporary_root/invalid.json"; then
    echo "Missing expected architecture finding: $rule_id" >&2
    exit 1
  fi
done

echo "Architecture Semgrep rules validated: valid fixtures are clean and all expected invalid findings are present."
