#!/usr/bin/env bash
# Starts the ontology-diagram-editor app with live reload: a saved code change shows at once (spec 0027).
#
# Usage: ./12_dev_OntologyEditor.sh [<file.ttl>] [--root <dir>]
# All arguments are passed to the app. The port is 5173 or the next free one. Settings (browser, design guide) come from
# apps/ontology-diagram-editor/.env and the root .env; see apps/ontology-diagram-editor/.env.example.
set -euo pipefail

# npm runs the app from its own folder, so make path arguments absolute first.
args=()
for arg in "$@"; do
  if [[ "$arg" != -* && -e "$arg" ]]; then
    arg="$(cd "$(dirname "$arg")" && pwd)/$(basename "$arg")"
  fi
  args+=("$arg")
done

cd "$(dirname "$0")"

if [ ! -d node_modules ]; then
  npm install
fi

exec tools/env/with-env.sh ontology-diagram-editor -- \
  npm run dev -w apps/ontology-diagram-editor -- ${args[@]+"${args[@]}"}
