#!/bin/bash
# usage: start.sh <port> <datadir> <logfile>
cd /w/project
CANDLEWICK_STATS=1 nohup node server/main.mjs --port $1 --data $2 > $3 2>&1 &
echo $! > /tmp/t/cheat/server_$1.pid
sleep 1.2
curl -s localhost:$1/healthz; echo
