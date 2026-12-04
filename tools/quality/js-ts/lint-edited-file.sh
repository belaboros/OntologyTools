#!/usr/bin/env bash
# Claude Code PostToolUse hook (ADR-1019): lints a js-ts file right after Claude writes or edits it,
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
# Compare real paths, so a symlinked spelling of either (/tmp vs /private/tmp) doesn't matter.
real_root=$(cd "$root" 2>/dev/null && pwd -P) || exit 0
real_file="$(cd "$(dirname "$file")" 2>/dev/null && pwd -P)/$(basename "$file")" || exit 0
case "$real_file" in
  "$real_root"/*) ;;
  *) exit 0 ;;   # outside the project: no ESLint config applies there (spec 0012, FR-4)
esac
if [ ! -x "$root/node_modules/.bin/eslint" ]; then
  echo "ESLint is not installed, so $file was not linted. Run 'npm ci' at the repo root, then continue." >&2
  exit 2   # never pass silently (template ADR-0019)
fi

cd "$root" || exit 0
if ! out=$("$root/node_modules/.bin/eslint" --no-warn-ignored --max-warnings=-1 "$file" 2>&1); then
  printf 'ESLint found problems in %s (fix them before continuing):\n%s\n' "$file" "$out" >&2
  exit 2
fi
[ -n "$out" ] && printf 'ESLint warnings in %s:\n%s\n' "$file" "$out" >&2
exit 0
