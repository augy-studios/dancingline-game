#!/bin/bash
# ship-main.sh "message": commit in the main worktree as Augy, push main, merge it into the working branch
S=/tmp/claude-0/s/189119938073/scratchpad; cd $S/wt/main
if ! git diff --quiet HEAD -- main-site || [ -n "$(git ls-files -o --exclude-standard main-site)" ]; then
  git fetch -q origin main; v=$(git show origin/main:main-site/sw.js | grep -oP 'dancingline-v\K[0-9]+' | head -1)
  sed -i "s/dancingline-v[0-9]*/dancingline-v$((v+1))/" main-site/sw.js
fi
T=$(mktemp -d); n=0
for f in tests/*.test.mjs; do
  case $f in *levels*) for q in "first-steps|dazzling|the-piano" "the-chaos|the-journey" "the-racing" "^(?!first|dazzling|the-)"; do n=$((n+1)); nice -n -10 timeout 1200 node --test --test-name-pattern="$q" $f > $T/$n 2>&1 & done;; *) n=$((n+1)); nice -n -10 timeout 1200 node --test $f > $T/$n 2>&1 &;; esac
done; wait
grep -hE "^not ok" $T/* && exit 1
[ $(grep -l "^# fail 0" $T/* | wc -l) = $n ] || { echo "a test file did not finish"; exit 1; }
git add -A && git commit -q -m "$1" || exit 1
git log -1 --format='%B%an%cn' | grep -qi "claude\|anthropic\|co-authored" && { echo "attribution found"; exit 1; }
git fetch -q origin main && git merge-base --is-ancestor origin/main HEAD || { echo "main has moved on"; exit 1; }
git push -q origin HEAD:main || exit 1; git log -1 --format='%h %an %s' origin/main
cd /home/user/dancingline-game; git add -A; git diff --cached --quiet || git commit -q -m "Saved work in progress"
git merge -q -m "Merged main into the working branch" origin/main || { echo "merge conflicts:"; git diff --name-only --diff-filter=U; exit 2; }
git push -q origin HEAD:claude/brave-archimedes-ata18k; git log -1 --format='%h %an %s'
