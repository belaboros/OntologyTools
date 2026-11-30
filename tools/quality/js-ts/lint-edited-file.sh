#!/usr/bin/env bash
# Claude Code PostToolUse hook (ADR-0019): lints a js-ts file right after Claude writes or edits it,
# and exits 2 with the findings so Claude fixes them straight away. Other files pass through.
set -uo pipefail

root="${CLAUDE_PROJECT_DIR:-$(pwd)}"
file=$(jq -r '.tool_input.file_path // empty' 2>/dev/null)
[ -z "$file" ] && exit 0
case "$file" in
  *.ts|*.tsx|*.mts|*.cts|*.js|*.jsx|*.mjs|*.cjs) ;;
  *) exit 0 ;;
esac
[ -f "$file" ] || exit 0
[ -x "$root/node_modules/.bin/eslint" ] || { echo "js-ts lint skipped: run 'npm install' at the repo root" >&2; exit 0; }

cd "$root" || exit 0
if ! out=$("$root/node_modules/.bin/eslint" --no-warn-ignored --max-warnings=-1 "$file" 2>&1); then
  printf 'ESLint found problems in %s (fix them before continuing):\n%s\n' "$file" "$out" >&2
  exit 2
fi
[ -n "$out" ] && printf 'ESLint warnings in %s:\n%s\n' "$file" "$out" >&2
exit 0
