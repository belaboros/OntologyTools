#!/usr/bin/env bash
# Runs the end-to-end tests of the ontology-editor app in Chromium and WebKit.
#
# Usage: ./scripts/21_run_all_E2E.sh
set -euo pipefail

cd "$(dirname "$0")/.."

npm run e2e -w apps/ontology-editor -- --project=all
