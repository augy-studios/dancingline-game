cd /tmp/claude-0/s/189119938073/scratchpad; F=$PWD/wt/skyline/main-site/js/levels/skyline-ground.js
ROOT=$PWD/wt/skyline/main-site ./b node sky-ground.cjs $F $F && cd wt/skyline && node --test --test-name-pattern="skyline" tests/levels.test.mjs 2>&1 | grep -E "^not ok|^# (pass|fail)|actual|expected"
