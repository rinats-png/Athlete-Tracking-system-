#!/bin/bash
# lauf.sh <name> <port> <wiederholungen> <arbeiter> <argumente…>
cd ${BAUM:-/home/user/Athlete-Tracking-system-}; . /root/kydon-stack/env.sh
n=$1; export REAL_APP_URL=http://127.0.0.1:$2 REAL_OUT=/root/kydon-stack/laeufe/$1; r=$3; w=$4; shift 4; mkdir -p $REAL_OUT
npx playwright test -c tests/real/playwright.real.config.ts "$@" --fully-parallel --workers=$w --repeat-each=$r > $REAL_OUT/lauf.log 2>&1
grep -E "✓|✘|[0-9]+ (passed|failed)" $REAL_OUT/lauf.log | cut -c1-190; grep -E "^\s+(Error|Test timeout)" $REAL_OUT/lauf.log | grep -v Context | sort | uniq -c | cut -c1-260; uptime
