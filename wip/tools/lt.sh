#!/bin/bash
# lt.sh <level>/<beats>/<graphics> ...: pictures of the Light line
S=/tmp/claude-0/s/189119938073/scratchpad; cd $S; export ROOT=$S/wt/light/main-site
for a in "$@"; do IFS=/ read l b g <<< "$a"; GFX=$g ./b timeout 100 node look.cjs $l light 390 844 $b lt$l 0 & done; wait
