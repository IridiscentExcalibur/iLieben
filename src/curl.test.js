import assert from 'node:assert';
import {curl, N} from './curl.js';
for (let t = 0; t <= 1; t += 0.01) {
  const {start, step} = curl(t);
  for (const a of [start, start + step * (N - 1)]) assert(a > -0.001 && a < 180.001, `paper clips through at t=${t}`);
}
console.log('curl ok');
