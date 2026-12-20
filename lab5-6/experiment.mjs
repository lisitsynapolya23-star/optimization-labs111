import {knapsack,solve,enumerate,metrics} from './portfolio.mjs';
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
const demo={B:10,T:6,projects:[
  ['A',6,12,6,6],['B',5,9,2,4],['C',5,9,3,4],['D',4,5,1,2],['E',3,15,4,8]
].map(([id,cost,value,risk,time])=>({id,cost,value,risk,time}))};
const demoFront=solve(demo);
const choices=[5,4,3].map(limit=>demoFront.filter(p=>p.risk<=limit).at(-1).ids.join(''));
assert.deepEqual(choices,['BC','BD','BD']);
assert.equal(demoFront.at(-1).time,4);
assert(!enumerate(demo).some(s=>s.ids.includes('E')));
function instance(n,seed) {
  let x=seed;
  function draw(k){x=(Math.imul(x,1664525)+1013904223)>>>0;return 1+Math.floor(x/2**32*k);}
  return {B:n,T:8,projects:Array.from({length:n},(_,i)=>({id:i+1,cost:draw(8),value:draw(20),risk:draw(8),time:draw(10)}))};
}
const keys=f=>f.map(s=>[s.value,s.risk,s.time].join()).sort();
const cases=[demo,...Array.from({length:20},(_,i)=>instance(10,12345+i*7919)),
  ...Array.from({length:8},(_,i)=>instance(26,54321+i*7919))];
const runs=[];
for(const [i,m] of cases.entries()){
  const exact=solve(m);
  if(i<=20) assert.deepEqual(keys(exact),keys(enumerate(m)));
  assert.equal(knapsack(m).value,Math.max(...exact.map(s=>s.value)));
  const methods=[['exact',Infinity],['beam2',2],['beam8',8]];
  for(let j=0;j<3;j++){
    const [method,width]=methods[(j+i)%3];
    solve(m,width);
    const samples=[];
    let found;
    for(let k=0;k<5;k++){
      const start=performance.now();found=solve(m,width);samples.push(performance.now()-start);
    }
    for(const s of found){
      const ps=m.projects.filter(p=>s.ids.includes(p.id));
      assert.equal(ps.length,s.ids.length);
      for(const key of ['cost','risk','value']) assert.equal(ps.reduce((sum,p)=>sum+p[key],0),s[key]);
      assert.equal(Math.max(0,...ps.map(p=>p.time)),s.time);
      assert(s.cost<=m.B && s.time<=m.T);
    }
    runs.push({case:i,n:m.projects.length,method,ms:samples.sort((a,b)=>a-b)[2],...metrics(found,exact)});
  }
}
const summary=[];
for(const n of [10,26]) for(const method of ['exact','beam2','beam8']){
  const rs=runs.filter(r=>r.n===n&&r.method===method);
  const mean=k=>+(rs.reduce((a,r)=>a+r[k],0)/rs.length).toFixed(4);
  summary.push({n,method,hv:mean('hvRatio'),igd:mean('igd'),ms:mean('ms')});
}
console.table(summary);
console.log(solve(demo));
writeFileSync(new URL('./results.json',import.meta.url),JSON.stringify({demo,front:solve(demo),summary,runs},null,2)+'\n');
