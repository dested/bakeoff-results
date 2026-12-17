#!/usr/bin/env bash
# The numbers quoted in RULES.md.  tools/experiments.sh  (takes some minutes)
cd "$(dirname "$0")/.."
run() { echo "== $1"; shift; node tools/run-seeds.mjs "$@" | tail -1; }
run "ten seeds" 1 10
run "seeds 100-299" 100 200
run "seeds 5000-5099" 5000 100
for n in 15 30 60 100 200; do run "colony $n" 100 40 colony.ants=$n; done
run "scent only" 100 40 ant.freshMin=100000 ant.freshMax=100000 ant.flowGain=0 ant.wallGain=0 ant.patienceMin=100000 ant.patienceMax=100000 ant.fidget=0 ant.stay=100000
run "no scent (G2 off)" 100 40 ant.freshGain=0 ant.walkSmell=0
run "no going with the flow (G3 off)" 100 40 ant.flowGain=0
run "no wall feeling (G5 off)" 100 40 ant.wallGain=0
run "never gives up (G6 off)" 100 40 ant.patienceMin=100000 ant.patienceMax=100000
