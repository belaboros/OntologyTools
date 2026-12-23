#!/usr/bin/env bash
# Starts the domain-ai-expert app with the layered environment (ADR-0012).
#
# Usage: ./11_run_DomainAiExpert.sh [no-live-reload] [<file.ttl>] [--root <dir>]
#
# The optional word no-live-reload turns live reload off. It can stand before or after the other arguments.
#   (without it)    for working on the code: a saved code change shows at once.
#                   Port 5174 or the next free one. A change of the server code ends the open chats.
#   no-live-reload  builds the app once and runs that build. A code change shows after a new start.
#
# All other arguments are passed to the app. Without a file, the app lists the .ttl files under the start
# folder to choose from. Settings (Claude API key and model, port with no-live-reload, browser, tool-call cap) come from
# apps/domain-ai-expert/.env and the root .env; see apps/domain-ai-expert/.env.example.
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
  exec tools/env/with-env.sh domain-ai-expert -- \
    npm start -w apps/domain-ai-expert -- ${args[@]+"${args[@]}"}
fi
exec tools/env/with-env.sh domain-ai-expert -- \
  npm run dev -w apps/domain-ai-expert -- ${args[@]+"${args[@]}"}
