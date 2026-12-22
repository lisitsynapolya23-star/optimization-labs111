import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {prepare,shocks,optimize,choose,greedy} from './model.mjs';
const read=name=>JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)));
const {cases}=read('iac'),electric=read('electric'),macro=shocks(read('macro'));

// Независимый эталон. Перебираем подмножества и отказы без функции add.
function oracle(projects,{budget,months,k}) {
  const plans=[];
  for(let mask=0;mask<2**projects.length;mask++){
    const items=projects.filter((_,i)=>mask&(1<<i));
    const cost=items.reduce((a,p)=>a+p.cost,0);
    const time=Math.max(0,...items.map(p=>p.time));
    if(cost>100*budget || time>months) continue;
    const value=items.reduce((a,p)=>a+p.pv,-cost);
    let stress=value;
    for(const a of items){
      stress=Math.min(stress,value-a.pv);
      if(k===2) for(const b of items) if(b!==a) stress=Math.min(stress,value-a.pv-b.pv);
    }
    plans.push({cost,time,value,loss:Math.max(0,-stress)});
  }
  return plans.filter(p=>!plans.some(a=>a.value>=p.value&&a.loss<=p.loss&&a.time<=p.time&&
    (a.value>p.value||a.loss<p.loss||a.time<p.time)));
}
const vectors=f=>[...new Set(f.map(s=>[s.value,s.loss,s.time].join()))].sort();
const series=[];
for(const [id,rows] of Object.entries(cases)){
  for(const scenario of ['low','base','high']) for(const k of [1,2])
  for(const months of [10,24]) for(const budget of [0,6000,10000,15000,20000,25000,30000]){
    const settings={budget,months,k,factor:macro[scenario]};
    const m=prepare(rows,electric,settings);
    const exact=optimize(m,settings),brute=optimize(m,settings,false);
    assert.deepEqual(vectors(exact.front),vectors(oracle(m,settings)));
    for(const limit of [0,8000,20000]){
      const best=choose(exact.front,limit),quick=greedy(m,settings,limit);
      assert(best.loss<=100*limit && best.cost<=budget*100 && best.time<=months);
      assert(quick.value<=best.value);
    }
    series.push({id,scenario,k,months,budget,visits:exact.visits,unpruned:brute.visits,
      best:choose(exact.front,8000),greedy:greedy(m,settings,8000),front:exact.front});
  }
}
for(const rows of Object.values(cases)) for(const k of [1,2]){
  for(const performance of [0,55,90]) for(const overrun of [0,15]){
    const settings={budget:20000,months:24,k,performance,overrun,rate:8};
    const m=prepare(rows,electric,settings);
    assert.deepEqual(vectors(optimize(m,settings).front),vectors(oracle(m,settings)));
  }
}
const audit=prepare(cases.WM0121,electric);
assert.equal(audit[0].cost,2000000);
assert.equal(audit[0].time,8);
assert.equal(optimize([audit[0]],{budget:20000,months:8}).front[0].loss,2000000);
assert.equal(optimize([audit[0]],{budget:19999,months:8}).front.length,1);
assert.deepEqual(choose(optimize([],{budget:0,months:0}).front,0).ids,[]);
writeFileSync(new URL('../results/results.json',import.meta.url),JSON.stringify({macro,series})+'\n');
console.log(series.length+' tariff cases and 36 operational stress cases match enumeration');
