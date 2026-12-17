#!/bin/sh
# spread arch.ts over 4 processes: sh dev/balance/all.sh arch 6
cd "$(dirname "$0")"; for i in 0 1 2 3; do bun arch.ts "$1" "$2" $i 4 & done; wait
