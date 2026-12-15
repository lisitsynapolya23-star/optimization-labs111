import {model, exact, beam, valid} from './mapf.mjs';
import assert from 'node:assert/strict';

// Fixed seed, no rejection sampling. One connected map from each pair has a wall.
let seed = 20261215;
function shuffle(items) {
  for (let i = items.length-1; i > 0; i--) {
    seed = (Math.imul(1664525,seed)+1013904223) >>> 0;
    const j = Math.floor(seed / 2**32 * (i+1));
    [items[i],items[j]] = [items[j],items[i]];
  }
  return items;
}
const stats = [1,4,16].map(width => ({width, solved:0, full:0, hits:0}));
let feasible=0, points=0, baseline=0;
for(let trial=0; trial<80; trial++) {
  const rows=['....', trial%2 ? '.#..' : '....', '....'];
  const ids=shuffle(Array.from(rows.join(''),(v,i)=>v==='.'?i:-1).filter(i=>i>=0));
  const m=model(rows,ids.slice(0,3),ids.slice(3,6),6);
  const truth=exact(m).front;
  const optimum=exact(m,true).front;
  assert.equal(optimum[0]?.f[0],truth[0]?.f[0]);
  if(valid(m,m.base)) baseline++;
  if(truth.length) feasible++;
  points+=truth.length;
  for(const stat of stats) {
    const found=beam(m,stat.width).front;
    for(const p of found) {
      assert(valid(m,p.paths));
      assert(truth.some(q=>q.f.every((v,i)=>v<=p.f[i])));
    }
    const keys=new Set(found.map(p=>p.f.join()));
    const hits=truth.filter(p=>keys.has(p.f.join())).length;
    stat.hits+=hits;
    if(found.length) stat.solved++;
    if(truth.length && hits===truth.length && found.length===truth.length) stat.full++;
  }
}
console.log({cases:80,feasible,points,baseline});
console.table(stats);
