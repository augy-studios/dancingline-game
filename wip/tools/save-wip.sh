#!/bin/bash
# save-wip.sh ["message"]: saves each unfinished worktree as wip/patches/<name>.patch, and pushes the working branch only
S=@S@; R=@R@; W=$R/wip; mkdir -p $W/patches
for d in $S/wt/*/; do n=$(basename $d); [ $n = main ] && continue
  T=$(mktemp); (cd $d; GIT_INDEX_FILE=$T git read-tree HEAD; GIT_INDEX_FILE=$T git add -A; GIT_INDEX_FILE=$T git diff --cached --binary HEAD > $W/patches/$n.patch); rm -f $T
  [ -s $W/patches/$n.patch ] && echo "$n made on $(git -C $d rev-parse --short HEAD)" || rm -f $W/patches/$n.patch
done > $W/patches/BASES.txt
cd $R; git add -A wip; git diff --cached --quiet || git commit -q -m "${1:-Saved work in progress}"; git push -q origin HEAD:@BRANCH@; git log -1 --format='%h %an %s'
