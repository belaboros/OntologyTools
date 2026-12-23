#!/usr/bin/env bash
# Starts the UserManual2Ontology prototype with the layered environment (ADR-0012).
#
# Usage: ./12_run_UserManual2Ontology.sh [no-live-reload] [<folder with .md manuals>]
#
# The optional word no-live-reload turns live reload off. It can stand before or after the other arguments.
#   (without it)    for working on the code: a saved code change shows at once.
#   no-live-reload  starts the server only. A code change shows after a new start and a reload of the page.
#
# Both modes use http://127.0.0.1:5190 and the same saved decisions, so only one can run at a time.
# Without a folder, it reads data/user-manuals-maple-court/manuals. See prototypes/usermanual2ontology-workbench/README.md.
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
  exec tools/env/with-env.sh - -- \
    node prototypes/usermanual2ontology-workbench/src/server.ts ${args[@]+"${args[@]}"}
fi
exec tools/env/with-env.sh - -- \
  node prototypes/usermanual2ontology-workbench/src/dev.ts ${args[@]+"${args[@]}"}
