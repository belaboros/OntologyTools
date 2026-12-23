#!/usr/bin/env bash
# Starts the ontology-editor app with the layered environment (ADR-0012).
#
# Usage: ./10_run_OntologyEditor.sh [no-live-reload] [<file.ttl>] [--root <dir>]
#
# The optional word no-live-reload turns live reload off. It can stand before or after the other arguments.
#   (without it)    for working on the code: a saved code change shows at once.
#                   Port 5173 or the next free one (spec 0027).
#   no-live-reload  builds the app once and runs that build. A code change shows after a new start.
#
# All other arguments are passed to the app. Settings (port with no-live-reload, browser, design guide) come from
# apps/ontology-editor/.env and the root .env; see apps/ontology-editor/.env.example.
set -euo pipefail

# Take no-live-reload out of the arguments, and make paths absolute, because the app runs from another folder.
live_reload=yes
args=()
for arg in "$@"; do
  if [ "$arg" = no-live-reload ]; then
    live_reload=no
    continue
  fi
  if [[ "$arg" != -* && -e "$arg" ]]; then
    arg="$(cd "$(dirname "$arg")" && pwd)/$(basename "$arg")"
  fi
  args+=("$arg")
done

cd "$(dirname "$0")"

if [ ! -d node_modules ]; then
  npm install
fi

if [ "$live_reload" = no ]; then
  exec tools/env/with-env.sh ontology-editor -- \
    npm start -w apps/ontology-editor -- ${args[@]+"${args[@]}"}
fi
exec tools/env/with-env.sh ontology-editor -- \
  npm run dev -w apps/ontology-editor -- ${args[@]+"${args[@]}"}
