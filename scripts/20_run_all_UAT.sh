#!/usr/bin/env bash
# Runs the UATs of ONTOLOGY_DIRECTORIES (data/ontology-<slug>-v<MAJOR>.<MINOR>/, spec 0015) through the
# domain-ai-expert eval command (ADR-1022, ADR-1024) and prints, per UAT file, how many questions passed
# and failed out of the total. Every UAT file in <dir>/UAT/ runs against <dir>/ontology.owl.ttl.
#
# Usage: ./scripts/20_run_all_UAT.sh [--offline] [--pick] [ONTOLOGY_DIRECTORY ...]
#   (no directory)        run the UATs of every ONTOLOGY_DIRECTORY under data/
#   ONTOLOGY_DIRECTORY    run only the UATs of these, e.g. data/ontology-acme-analytical-platform-v4.0
#   --pick                choose from a numbered list of the directories (one or more numbers, or "all")
#   (default mode)        live against Claude, every item must pass (--pass-rate 100). Costs money; needs
#                         ANTHROPIC_API_KEY in the root .env (run through tools/env/with-env.sh domain-ai-expert).
#   --offline             free: the reasoner checks each item's IRIs and reference verdicts, no Claude, no key.
#                         Combines with every other form.
#
# Files under <dir>/reasoner/ are never run here (npm test runs them, offline).
# Exit codes: 0 every UAT passed, 1 a UAT failed or could not run, or a directory is invalid,
#             2 no ANTHROPIC_API_KEY (live), 64 bad usage, a bad pick, or --pick with directories.
set -euo pipefail

usage() { sed -n '2,17p' "$0" | sed 's/^# \{0,1\}//'; }

mode=live
pick=0
args=()
while [ $# -gt 0 ]; do
  case "$1" in
    --offline) mode=offline ;;
    --pick) pick=1 ;;
    -h | --help) usage; exit 0 ;;
    -*) echo "unknown option: $1 (see --help)" >&2; exit 64 ;;
    *) args+=("${1%/}") ;;
  esac
  shift
done
if [ "$pick" -eq 1 ] && [ ${#args[@]} -gt 0 ]; then
  echo "--pick cannot be combined with directory arguments (see --help)" >&2
  exit 64
fi

cd "$(dirname "$0")/.."

if [ ! -d node_modules ]; then
  npm install
fi

EVAL=apps/domain-ai-expert/src/eval/main.ts
DIRS=tools/ontology/ontology-dirs.mjs
log="$(mktemp -t uat-run.XXXXXX)"
trap 'rm -f "$log"' EXIT

all=()
while IFS= read -r d; do all+=("$d"); done < <(node "$DIRS" list)

# Prints the numbered list, reads one line and sets `selected`; exits 64 on a bad answer.
pick_dirs() {
  local n=${#all[@]} i answer tok seen=" "
  if [ "$n" -eq 0 ]; then
    echo "No ONTOLOGY_DIRECTORY under data/ to pick from." >&2
    exit 64
  fi
  for ((i = 0; i < n; i++)); do printf '%3d) %s\n' $((i + 1)) "${all[$i]}"; done
  printf '%3d) all\n' $((n + 1))
  printf 'Pick one or more numbers, separated by spaces: '
  answer=""
  IFS= read -r answer || true
  echo
  set -f
  # shellcheck disable=SC2086  # word splitting of the answer is intended; globbing is off
  set -- $answer
  set +f
  if [ $# -eq 0 ]; then
    echo "No pick given (expected numbers from 1 to $((n + 1)))." >&2
    exit 64
  fi
  for tok in "$@"; do
    case "$tok" in
      '' | *[!0-9]*) echo "Not a number: $tok (expected 1 to $((n + 1)))." >&2; exit 64 ;;
    esac
    tok=$((10#$tok))
    if [ "$tok" -lt 1 ] || [ "$tok" -gt $((n + 1)) ]; then
      echo "Out of range: $tok (expected 1 to $((n + 1)))." >&2
      exit 64
    fi
    case "$seen" in *" $tok "*) continue ;; esac
    seen="$seen$tok "
    if [ "$tok" -eq $((n + 1)) ]; then
      selected=("${all[@]}")
      return
    fi
    selected+=("${all[$((tok - 1))]}")
  done
}

selected=()
if [ "$pick" -eq 1 ]; then
  pick_dirs
elif [ ${#args[@]} -gt 0 ]; then
  selected=("${args[@]}")
elif [ ${#all[@]} -gt 0 ]; then
  selected=("${all[@]}")
fi
if [ ${#selected[@]} -eq 0 ]; then
  echo "No ONTOLOGY_DIRECTORY found under data/."
  exit 0
fi

echo "Running the UATs of ${#selected[@]} ONTOLOGY_DIRECTORY(ies), mode: $mode"
summary=()
sets=0
failed_sets=0

# Runs one UAT file of directory $1 and adds its summary line.
run_uat() {
  local dir="$1" uat="$2" status=0 passed failed total result
  local ontology="$dir/ontology.owl.ttl"
  echo
  echo "=== $uat"
  echo "    ontology: $ontology"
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
    failed_sets=$((failed_sets + 1))
  fi
  [ "$total" -eq 0 ] && result="ERROR "
  summary+=("$(printf '%-8s %s  %d passed, %d failed, %d questions' "$result" "$uat" "$passed" "$failed" "$total")")
}

shopt -s nullglob
for dir in "${selected[@]}"; do
  sets=$((sets + 1))
  if ! problems="$(node "$DIRS" validate "$dir")"; then
    echo
    echo "=== $dir: not run"
    echo "$problems"
    reasons=""
    while IFS= read -r line; do reasons="${reasons:+$reasons; }${line#"$dir: "}"; done <<<"$problems"
    summary+=("$(printf '%-8s %s  (%s)' ERROR "$dir" "$reasons")")
    failed_sets=$((failed_sets + 1))
    continue
  fi
  sets=$((sets - 1))
  for uat in "$dir"/UAT/*.yaml "$dir"/UAT/*.yml; do
    sets=$((sets + 1))
    run_uat "$dir" "$uat"
  done
done

echo
echo "=== UAT summary ($mode)"
printf '%s\n' "${summary[@]}"
if [ "$failed_sets" -gt 0 ]; then
  echo "$failed_sets of $sets UAT set(s) did not pass."
  exit 1
fi
echo "All $sets UAT set(s) passed."
