#!/usr/bin/env bash

set -euo pipefail

project_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

"$project_root/scripts/verify-e2e-tests.sh"
bun test "$project_root"/test/installed-hook.e2e.ts
"$project_root/scripts/verify-e2e-tests.sh"
