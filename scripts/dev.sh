#!/usr/bin/env bash

set -euo pipefail

script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
project_root="$(cd -- "$script_dir/.." && pwd)"
installer_path="$project_root/scripts/install.sh"
cache_root="${XDG_CACHE_HOME:-${HOME}/.cache}/bene"
state_root="${XDG_STATE_HOME:-${HOME}/.local/state}/bene"
state_file="$state_root/dev-install-path"
marker_name=".bene-dev-toggle"
created_dev_dir=""

cleanup_failed_install() {
  if [[ -n "$created_dev_dir" ]]; then
    rm -rf -- "$created_dev_dir"
  fi
}

trap cleanup_failed_install EXIT

usage() {
  printf 'Usage: %s {install|uninstall|status}\n' "${BASH_SOURCE[0]}" >&2
}

read_install_path() {
  local install_path

  [[ -f "$state_file" ]] || return 1
  IFS= read -r install_path < "$state_file" || true
  [[ -n "$install_path" ]] || return 1
  printf '%s\n' "$install_path"
}

is_owned_install() {
  local install_path="$1"
  local marker_value

  [[ -f "$install_path/$marker_name" ]] || return 1
  IFS= read -r marker_value < "$install_path/$marker_name" || true
  [[ "$marker_value" == "$state_file" ]]
}

install_dev() {
  local existing_path

  if existing_path="$(read_install_path 2>/dev/null)" && is_owned_install "$existing_path"; then
    printf 'Bene development hook already installed:\n  Entrypoint: %s/bene-quality-dev.ts\n' "$existing_path"
    return 0
  fi

  rm -f -- "$state_file"
  mkdir -p -- "$cache_root" "$state_root"
  created_dev_dir="$(mktemp -d "$cache_root/dev.XXXXXX")"
  BENE_DEV_INSTALL_DIR="$created_dev_dir" "$installer_path" --dev
  printf '%s\n' "$state_file" > "$created_dev_dir/$marker_name"
  printf '%s\n' "$created_dev_dir" > "$state_file"
  created_dev_dir=""
}

uninstall_dev() {
  local install_path

  if ! install_path="$(read_install_path 2>/dev/null)"; then
    rm -f -- "$state_file"
    printf 'Bene development hook is not installed.\n'
    return 0
  fi

  if ! is_owned_install "$install_path"; then
    printf 'Refusing to remove unowned development directory: %s\n' "$install_path" >&2
    return 1
  fi

  rm -rf -- "$install_path"
  rm -f -- "$state_file"
  printf 'Removed Bene development hook: %s\n' "$install_path"
}

status_dev() {
  local install_path

  if install_path="$(read_install_path 2>/dev/null)" && is_owned_install "$install_path"; then
    printf 'Bene development hook is installed:\n  Entrypoint: %s/bene-quality-dev.ts\n' "$install_path"
    return 0
  fi

  printf 'Bene development hook is not installed.\n'
}

main() {
  case "${1:-}" in
    install)
      install_dev
      ;;
    uninstall)
      uninstall_dev
      ;;
    status)
      status_dev
      ;;
    *)
      usage
      return 2
      ;;
  esac
}

main "$@"
