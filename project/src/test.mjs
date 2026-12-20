import assert from 'node:assert/strict';
import {solve,enumerate,metrics,knapsack} from '../portfolio.mjs';
import {exhaustive} from './exhaustive.mjs';
import {readFileSync} from 'node:fs';

const sample={B:10,T:6,projects:[
  {id:'late',time:7,cost:1,value:90,risk:0},
  {id:'x',time:6,cost:6,value:7,risk:1},
  {id:'y',time:4,cost:4,value:3,risk:1}
]};
for(const method of [knapsack,exhaustive]){
  assert.equal(method(sample).value,10);
  assert.deepEqual(method({...sample,B:0}).ids,[]);
}
for(const method of [solve,enumerate]){
  const front=method(sample);
  assert.equal(front.find(p=>p.value===10).time,6);
  assert(front.every(p=>!p.ids.includes('late')));
  assert.equal(front.find(p=>!p.ids.length).time,0);
  assert.deepEqual(metrics(front,front),{hvRatio:1,igd:0});
}
const {series,simulation}=JSON.parse(readFileSync(new URL('../results/results.json',import.meta.url)));
assert.equal(series.length,18);
for(const run of series){
  assert(run.optimum.value>=run.quick.value);
  for(const row of run.rows.slice(2)){
    assert(row.hvRatio>=0 && row.hvRatio<=1+1e-10 && row.igd>=0);
  }
}
for(const scenarios of Object.values(simulation)) for(const s of Object.values(scenarios)){
  assert.equal(s.values.length,2000);
  assert(s.plan.risk<=100*s.cap);
  assert(s.oracleMean>=s.mean-1e-6);
  assert(s.probabilityCI[0]<=s.probability && s.probability<=s.probabilityCI[1]);
  assert.deepEqual(s.quantiles,[99,999,1899].map(i=>s.values[i]));
}
console.log('Boundary, frontier and simulation checks passed');
