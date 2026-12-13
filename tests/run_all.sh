#!/bin/bash
# Needs: python3 + playwright (pip install playwright && playwright install chromium) and three (cd tests && npm i three@0.149.0)
set -e
cd "$(dirname "$0")"
python3 make_site.py
for t in test_revive test_revive_flow test_carry test_effects test_items test_anticheat; do echo "=== $t"; timeout 240 python3 $t.py | tail -60; done
