// Отдельный эксперимент ЛР5. Распределения и первые 8 входов каждого размера как в lab5-6.
import {knapsack} from '../../lab5-6/portfolio.mjs';
import {exhaustive} from '../legacy/src/exhaustive.mjs';
import {writeFileSync,mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';

function instance(n,seed) {
  let state=seed;
  function draw(k){
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    return 1+Math.floor(state/2**32*k);
  }
  return {B:n,T:6,projects:Array.from({length:n},(_,id)=>({
    id,cost:draw(8),value:draw(20),time:draw(7),risk:draw(6)
  }))};
}
const rows=[],median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
for(const n of [12,14,16,18,20,22,24,26,28]){
  const start=performance.now();
  for(let i=0;i<25;i++){
    const seed=42+7919*i,m=instance(n,seed),row={seed,n};
    for(const fn of i%2?[exhaustive,knapsack]:[knapsack,exhaustive]){
      let sol;
      for(let j=0;j<3;j++)sol=fn(m);
      const samples=[];
      // Пакеты коротких вызовов для устойчивости таймера.
      const count=fn===knapsack||n<=16?20:1;
      for(let j=0;j<7;j++){
        const t=performance.now();
        for(let r=0;r<count;r++)sol=fn(m);
        samples.push((performance.now()-t)/count);
      }
      const selected=m.projects.filter(p=>sol.ids.includes(p.id));
      assert(selected.every(p=>p.time<=m.T));
      assert(selected.reduce((a,p)=>a+p.cost,0)<=m.B);
      assert.equal(selected.reduce((a,p)=>a+p.value,0),sol.value);
      if(row.value!==undefined)assert.equal(sol.value,row.value);
      row.value=sol.value;
      row[fn.name]=median(samples);
    }
    rows.push(row);
  }
  const group=rows.filter(x=>x.n===n);
  console.log(n,median(group.map(x=>x.exhaustive)),median(group.map(x=>x.knapsack)));
  if(performance.now()-start>3000)break;
}
const dir=new URL('../results/synthetic/',import.meta.url);
mkdirSync(dir,{recursive:true});
writeFileSync(new URL('times.json',dir),JSON.stringify({node:process.version,rows})+'\n');
