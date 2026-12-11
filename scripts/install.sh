#!/usr/bin/env bash

set -euo pipefail

project_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source_dir="$project_root/src"
pi_dir="${HOME}/.pi/agent/extensions"
omp_dir="${HOME}/.omp/agent/hooks/post"
dev_dir="${BENE_DEV_INSTALL_DIR:-${XDG_CACHE_HOME:-${HOME}/.cache}/bene/dev}"

install_bundled_hook() {
  local destination_dir="$1"
  local source_name="$2"
  local output_name="$3"
  local stale_name
  local resolved_destination
  local owned_entrypoints=(
    bene-quality.ts
    bene-quality-dev.ts
    check-source-code-path.ts
    circuit-breaker-store.ts
    quality-api.ts
    quality-hook-service.ts
    quality-settings.ts
    quality-tool-availability.ts
    repository-quality-settings-store.ts
    resolve-repository-root.ts
    tool-context.ts
    tool-result-event.ts
    ai-toolkit-quality.ts
  )
  

  resolved_destination="$(realpath -m "$destination_dir")"
  case "$resolved_destination" in
    "$project_root"|"$project_root"/*)
      printf 'Refusing installation inside the project directory: %s\n' "$destination_dir" >&2
      return 2
      ;;
  esac
  mkdir -p "$destination_dir"
  for stale_name in "${owned_entrypoints[@]}"; do
    rm -f "$destination_dir/$stale_name"
  done
  bun build "$source_dir/$source_name" \
    --target node \
    --format esm \
    --outfile "$destination_dir/$output_name" >/dev/null
}

install_hook_rules() {
  local destination_dir="$1"
  local source_path
  local relative_path

  while IFS= read -r -d "" source_path; do
    relative_path="${source_path#"$source_dir/"}"
    install -D -m 0644 "$source_path" "$destination_dir/$relative_path"
  done < <(find "$source_dir/external-tools/semgrep/rules" -type f -print0)
}
print_dev_installation() {
  local entrypoint_path="$1"
  local rules_path="$2"

  printf 'Installed Bene development entrypoint:\n'
  printf '  Entrypoint: %s\n' "$entrypoint_path"
  printf '  Rules: %s\n' "$rules_path"
  printf '  Manual import path: %s\n' "$entrypoint_path"
}

case "${1:-}" in
  "")
    install_bundled_hook "$pi_dir" "bene-quality.ts" "bene-quality.ts"
    install_hook_rules "$pi_dir"
    install_bundled_hook "$omp_dir" "bene-quality.ts" "bene-quality.ts"
    install_hook_rules "$omp_dir"
    printf 'Installed Bene quality hook:\n'
    printf '  Pi:  %s\n' "$pi_dir/bene-quality.ts"
    printf '  OMP: %s\n' "$omp_dir/bene-quality.ts"
    ;;
  --dev)
    install_bundled_hook "$dev_dir" "bene-quality-dev.ts" "bene-quality-dev.ts"
    install_hook_rules "$dev_dir"
    print_dev_installation "$dev_dir/bene-quality-dev.ts" "$dev_dir/external-tools/semgrep/rules"
    ;;
  *)
    printf 'Usage: %s [--dev]\n' "${BASH_SOURCE[0]}" >&2
    exit 2
    ;;
esac
