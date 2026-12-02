#!/usr/bin/env bash
# Builds and starts the ontology-diagram-editor app with the layered environment (ADR-0012).
#
# Usage: ./10_run_OntologydiagramEditor.sh [<file.ttl>] [--root <dir>]
# All arguments are passed to the app. Settings (port, browser, design guide) come from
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
  npm start -w apps/ontology-diagram-editor -- ${args[@]+"${args[@]}"}
