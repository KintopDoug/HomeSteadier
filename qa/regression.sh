#!/usr/bin/env bash
# Run the regression suite locally against a stack that is already up (Aspire, or qa/stack.sh start-api +
# start-web). See qa/regression/README.md.
#
#   bash qa/regression.sh [filter] [extra playwright args...]
#   bash qa/regression.sh                  all cases
#   bash qa/regression.sh smoke            by tag / area / id / priority; "-tag" excludes
#   bash qa/regression.sh AUTH-003 --headed
#
# Environment (optional): QA_WEB_URL (default http://localhost:5173), QA_API_URL (default http://localhost:5128),
# QA_CHROME_CHANNEL=chrome to use installed Chrome instead of Playwright's Chromium.
set -euo pipefail
cd "$(dirname "$0")"

filter="${1:-all}"
[ $# -gt 0 ] && shift

node regression/regression.mjs check
echo
node regression/regression.mjs list "$filter"
echo

[ -d node_modules/@playwright/test ] || npm install --no-audit --no-fund

export QA_REGRESSION_FILTER="$filter"
npx playwright test -c playwright.regression.config.ts "$@"
