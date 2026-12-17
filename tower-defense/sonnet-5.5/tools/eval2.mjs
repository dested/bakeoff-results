import { runPolicy } from './lib.mjs';
import { thoughtful, novice } from './bots.mjs';
for (const seed of [1, 2, 3, 4, 5]) {
  const a = runPolicy(seed, thoughtful()), b = runPolicy(seed, novice());
  console.log('seed', seed, 'thoughtful', JSON.stringify(a.result), 'novice', JSON.stringify(b.result));
}
