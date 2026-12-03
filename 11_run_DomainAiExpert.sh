#!/usr/bin/env bash
# Builds and starts the domain-ai-expert app with the layered environment (ADR-0012).
#
# Usage: ./11_run_DomainAiExpert.sh [<file.ttl>] [--root <dir>]
# All arguments are passed to the app. Without a file, the app lists the .ttl files under the start
# folder to choose from. Settings (Claude API key and model, port, browser, tool-call cap) come from
# apps/domain-ai-expert/.env and the root .env; see apps/domain-ai-expert/.env.example.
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

exec tools/env/with-env.sh domain-ai-expert -- \
  npm start -w apps/domain-ai-expert -- ${args[@]+"${args[@]}"}
