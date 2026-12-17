#!/usr/bin/env bash
# Recreate the local Game-Anything checkout that informs this project's
# package manifest, env schema and accessibility guidance (HKUDS/Game-Anything, MIT).
# vendor/ is gitignored: run this after cloning the repository.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p vendor
if [ ! -d vendor/Game-Anything/.git ]; then
  git clone --depth 1 --filter=blob:none --sparse https://github.com/HKUDS/Game-Anything.git vendor/Game-Anything
fi
git -C vendor/Game-Anything sparse-checkout set modes/guided/skills harness/core/schemas harness/agent-api integrations
git -C vendor/Game-Anything log -1 --format='Game-Anything %H %ci %s'
