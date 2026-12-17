const {T,D,runBot}=require('./lib.js');const B=require('./bots.js');
for (const s of [1,2,3,4,5]) { const r=runBot(s,B.firstTimer()); console.log('ft seed',s,JSON.stringify(r.res),'leaks',r.hist.join(','), 'coinsLeft', r.S.coins, 'n', r.S.towers.length); }
