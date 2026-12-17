// window.__swarm — headless access for tests and judges. Loaded first and independent of any rendering code.
import { play, createMatch, stepMatch } from './match.js';
import { genMap, handMap, listMaps } from './maps.js';

const api = window.__swarm || (window.__swarm = {});
api.play = (seed, sides, opts) => play(seed, Array.isArray(sides) ? sides : ['hard', 'random'], opts);
api.createMatch = createMatch;
api.stepMatch = stepMatch;
api.genMap = genMap;
api.handMap = handMap;
api.listMaps = listMaps;
api.version = '1.0';
