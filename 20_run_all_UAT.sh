#!/usr/bin/env bash
# Runs every UAT set under data/<ontology-*>/UAT/ through the domain-ai-expert eval command (ADR-1022) and
# prints, per UAT, how many questions passed and failed out of the total.
#
# Usage: ./20_run_all_UAT.sh [--offline]
#   (default)  live against Claude, every item must pass (--pass-rate 100). Costs money; needs
#              ANTHROPIC_API_KEY in the root .env (run through tools/env/with-env.sh domain-ai-expert).
#   --offline  free: the reasoner checks each item's IRIs and reference verdicts, no Claude, no key.
#
# Each UAT file names its ontology, in the same folder as UAT/, on a header line:
#   # ontology: <file.owl.ttl>
# Exit codes: 0 every UAT passed, 1 a UAT failed or could not run, 2 no ANTHROPIC_API_KEY, 64 bad usage.
set -euo pipefail

mode=live
case "${1:-}" in
  "") ;;
  --offline) mode=offline ;;
  -h | --help) sed -n '2,12p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
  *) echo "unknown option: $1 (use --offline or --help)" >&2; exit 64 ;;
esac

cd "$(dirname "$0")"

if [ ! -d node_modules ]; then
  npm install
fi

EVAL=apps/domain-ai-expert/src/eval/main.ts
log="$(mktemp -t uat-run.XXXXXX)"
trap 'rm -f "$log"' EXIT

shopt -s nullglob
uats=(data/*/UAT/*.yaml data/*/UAT/*.yml)
if [ ${#uats[@]} -eq 0 ]; then
  echo "No UAT files found under data/*/UAT/."
  exit 0
fi

echo "Running ${#uats[@]} UAT set(s), mode: $mode"
summary=()
failed_uats=0

for uat in "${uats[@]}"; do
  dataset_dir="$(dirname "$(dirname "$uat")")"
  ontology_name="$(sed -n 's/^# ontology:[[:space:]]*//p' "$uat" | head -n 1 | tr -d '[:space:]')"
  echo
  echo "=== $uat"
  if [ -z "$ontology_name" ]; then
    echo "SKIPPED: no '# ontology: <file>' header line"
    summary+=("ERROR    $uat  (no '# ontology:' header)")
    failed_uats=$((failed_uats + 1))
    continue
  fi
  ontology="$dataset_dir/$ontology_name"
  echo "    ontology: $ontology"

  status=0
  if [ "$mode" = offline ]; then
    node "$EVAL" --offline --golden "$uat" --ontology "$ontology" 2>&1 | tee "$log" || status=$?
  else
    tools/env/with-env.sh domain-ai-expert -- \
      node "$EVAL" --golden "$uat" --ontology "$ontology" --pass-rate 100 2>&1 | tee "$log" || status=$?
  fi
  if [ "$status" -eq 2 ]; then
    echo "ANTHROPIC_API_KEY is not set; put it in the root .env, or run with --offline." >&2
    exit 2
  fi

  passed="$(grep -c '^PASS ' "$log" || true)"
  failed="$(grep -c '^FAIL ' "$log" || true)"
  total=$((passed + failed))
  if [ "$status" -eq 0 ] && [ "$total" -gt 0 ]; then
    result=PASSED
  else
    result=FAILED
    failed_uats=$((failed_uats + 1))
  fi
  [ "$total" -eq 0 ] && result="ERROR "
  summary+=("$(printf '%-8s %s  %d passed, %d failed, %d questions' "$result" "$uat" "$passed" "$failed" "$total")")
done

echo
echo "=== UAT summary ($mode)"
printf '%s\n' "${summary[@]}"
if [ "$failed_uats" -gt 0 ]; then
  echo "$failed_uats of ${#uats[@]} UAT set(s) did not pass."
  exit 1
fi
echo "All ${#uats[@]} UAT set(s) passed."
