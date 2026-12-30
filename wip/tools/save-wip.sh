#!/bin/bash
# Saves each helper's work into wip/patches and pushes the working branch only
S=/tmp/claude-0/s/758853651028/scratchpad; R=/home/user/dancingline-game
for d in $S/wt/*/; do n=$(basename $d); [ $n = main ] && continue
  T=$(mktemp); (cd $d; GIT_INDEX_FILE=$T git read-tree HEAD; GIT_INDEX_FILE=$T git add -A; GIT_INDEX_FILE=$T git diff --cached --binary HEAD > $R/wip/patches/$n.patch); rm -f $T
done
cd $R; git add -A; git diff --cached --quiet || git commit -q -m "${1:-Saved work in progress}"; git push -q origin HEAD:claude/brave-archimedes-ata18k; git log -1 --format='%h %an %s'
