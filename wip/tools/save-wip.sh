#!/bin/bash
# Saves the unfinished worktrees, helper notes and pop lists into wip/, and pushes the working branch only
S=/tmp/claude-0/s/758853651028/scratchpad; R=/home/user/dancingline-game; W=$R/wip
for n in accounts air pop-ice pop-sky pop-road pop-india; do d=$S/wt/$n; [ -d $d ] || continue
  T=$(mktemp); (cd $d; GIT_INDEX_FILE=$T git read-tree HEAD; GIT_INDEX_FILE=$T git add -A; GIT_INDEX_FILE=$T git diff --cached --binary HEAD > $W/patches/$n.patch; echo "$n made on $(git rev-parse --short HEAD)"); rm -f $T
done > $W/patches/BASES.txt
F="main-site/js/game/world.js main-site/js/game/post.js main-site/js/game/game.js"
[ -d $S/wt/warm ] && (cd $S/wt/warm; git diff origin/main -- $F > $W/patches/warm.patch; echo "warm made on $(git rev-parse --short origin/main)" >> $W/patches/BASES.txt)
cp $S/pops-[0-9].txt $W/tools/lists/ 2>/dev/null; cp $S/save-wip.sh $W/tools/
cd $R; git add -A; git diff --cached --quiet || git commit -q -m "${1:-Saved work in progress}"; git push -q origin HEAD:claude/brave-archimedes-ata18k; git log -1 --format='%h %an %s'
