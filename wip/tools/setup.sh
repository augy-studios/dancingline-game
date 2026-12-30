#!/bin/bash
# setup.sh <scratch dir>: makes the workplace the tools expect. Run it from the repository, on the working branch.
#   <scratch>/wt/main   the worktree ship-main.sh ships from; only put finished work in it
#   <scratch>/wt/work   the worktree to build in
#   <scratch>/*.cjs ... the tools, with their paths set to this place
set -e
S=${1:?"give a scratch directory"}; mkdir -p "$S"; S=$(cd "$S" && pwd); R=$(git rev-parse --show-toplevel); B=$(git -C $R branch --show-current)
[ -n "$B" ] && [ "$B" != main ] || { echo "check out the working branch first"; exit 1; }
mkdir -p $S/shots $S/songs $S/wt; cp -r $R/wip/tools/. $S/
find $S -maxdepth 2 -type f \( -name '*.cjs' -o -name '*.mjs' -o -name '*.sh' -o -name '*.py' -o -name b \) -not -path "$S/wt/*" -print0 |
  xargs -0 sed -i -E "s#/tmp/claude-0/s/[0-9]+/scratchpad#$S#g; s#/tmp/claude-0/-home-user-dancingline-game/[0-9a-f-]+/scratchpad#$S#g; s#@S@#$S#g; s#@R@#$R#g; s#@BRANCH@#$B#g; s#/home/user/dancingline-game#$R#g"
chmod +x $S/*.sh $S/b
git -C $R fetch -q origin main
for n in main work; do [ -d $S/wt/$n ] || git -C $R worktree add -q --detach $S/wt/$n origin/main; done
[ -x $S/v/bin/python ] || { python3 -m venv $S/v && $S/v/bin/pip -q install numpy scipy pillow; }
[ "$(git -C $R config user.name)" = Augy ] || echo "Commits must be by Augy: set user.name and user.email as in 'git log -1 origin/main'"
echo "ready: $S, working branch $B"
