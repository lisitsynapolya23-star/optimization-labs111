import assert from 'node:assert/strict';
import {knapsack} from './portfolio.mjs';
import {writeFileSync} from 'node:fs';

// Both solvers return one feasible portfolio of maximum NPV.
function exhaustive({projects,B,T}) {
  const eligible=projects.filter(p=>p.time<=T);
  let best={value:0,ids:[]};
  const ids=[];
  function visit(i,cost,value) {
    if(i===eligible.length) {
      if(value>best.value) best={value,ids:[...ids]};
      return;
    }
    visit(i+1,cost,value);
    const p=eligible[i];
    if(cost+p.cost<=B) {
      ids.push(p.id);
      visit(i+1,cost+p.cost,value+p.value);
      ids.pop();
    }
  }
  visit(0,0,0);
  return best;
}
function instance(n,seed) {
  let state=seed;
  function draw(k){state=(Math.imul(state,1664525)+1013904223)>>>0;return 1+Math.floor(state/2**32*k);}
  return {B:n,T:6,projects:Array.from({length:n},(_,id)=>({id,cost:draw(8),value:draw(20),time:draw(7),risk:draw(6)}))};
}
const rows=[];
for(const n of [12,18,24]) for(let i=0;i<8;i++){
  const seed=42+i*7919, m=instance(n,seed);
  const row={n,seed};
  for(const solve of i%2?[knapsack,exhaustive]:[exhaustive,knapsack]){
    solve(m);
    const times=[];
    for(let r=0;r<5;r++){
      const start=performance.now(), s=solve(m);
      times.push(performance.now()-start);
      const selected=m.projects.filter(p=>s.ids.includes(p.id));
      assert(selected.every(p=>p.time<=m.T));
      assert(selected.reduce((a,p)=>a+p.cost,0)<=m.B);
      assert.equal(selected.reduce((a,p)=>a+p.value,0),s.value);
      if(row.value!==undefined) assert.equal(s.value,row.value);
      row.value=s.value;
    }
    row[solve.name]=times.sort((a,b)=>a-b)[2];
  }
  rows.push(row);
}
const summary=[12,18,24].map(n=>{
  const cases=rows.filter(r=>r.n===n);
  const mean=k=>+(cases.reduce((a,r)=>a+r[k],0)/cases.length).toFixed(4);
  return {n,exhaustive:mean('exhaustive'),knapsack:mean('knapsack')};
});
console.table(summary);
writeFileSync(new URL('./single-results.json',import.meta.url),JSON.stringify({summary,rows},null,2)+'\n');
