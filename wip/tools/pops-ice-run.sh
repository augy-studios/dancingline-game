#!/bin/sh
# usage: pops-ice-run.sh <tag> <lvl> <w> <h>
S=/tmp/claude-0/s/189119938073/scratchpad; cd $S
: > pops-ice-$1.txt
if [ $2 = 2 ]; then R="-99:47 47:94 94:141 141:188 188:235 235:999"; else R="-99:9999"; fi
for r in $R; do ROOT=$S/wt/pop-ice/main-site PICS=${PICS:-10} node pops.cjs $2 ${r%:*} ${r#*:} $3 $4 >> pops-ice-$1.txt; done
