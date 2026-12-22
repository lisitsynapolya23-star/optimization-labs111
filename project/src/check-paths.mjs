import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {paths,distribution,histogram,survival} from './distribution.mjs';
import {shocks,prepare,optimize,choose} from './model.mjs';
const read=p=>JSON.parse(readFileSync(new URL('../'+p+'.json',import.meta.url)));
const r=read('results/results'),macro=read('data/macro'),electric=read('data/electric');
const {cases}=read('data/iac');
const full=paths(macro),sample=paths(macro,417);
assert.equal(full.length,59049);
assert.equal(new Set(full.map(x=>x.join(','))).size,59049);
assert.equal(full[0][1],shocks(macro).history[0].factor**2);
assert.equal(survival([1,1,2],1),1);
assert.equal(survival([1,1,2],2),1/3);
assert.deepEqual(histogram([0,1,2,3],0,3,2),[.5,.5]);
for(const mc of r.simulation){
  const selected=cases[mc.id].filter(p=>mc.fixed.includes(p.id));
  const check=distribution(selected,electric,mc.settings,sample);
  assert.deepEqual(check.values,mc.values);
  assert.deepEqual(check.late,mc.late);
  assert.deepEqual(check.excess,mc.excess);
  const {values,...summary}=distribution(selected,electric,mc.settings,full,true);
  mc.exact=summary;
  if(mc.id==='WM0121'&&mc.settings.months===24&&mc.settings.k===1){
    const freq=histogram(values,Math.floor(values[0]),Math.ceil(values.at(-1)),16);
    assert(Math.abs(freq.reduce((a,b)=>a+b)-1)<1e-10);
    summary.atLeast80000=survival(values,80000);
    summary.min=values[0];summary.max=values.at(-1);
    summary.histogram=freq;
    summary.curve=Array.from({length:121},(_,i)=>{
      const x=values[0]+(values.at(-1)-values[0])*i/120;
      return [x,survival(values,x)];
    });
  }
}
for(const [months,factor,names] of [[24,1,'05+07+09'],[10,1,'07+09'],[10,r.macro.low,'07']]){
  const front=optimize(prepare(cases.WM0121,electric,{factor}),{months,budget:20000}).front;
  const best=choose(front,8000);
  assert.equal(best.ids.map(i=>i.slice(-2)).join('+'),names);
  if(months===24)assert.deepEqual([best.cost,best.value,best.stress],[1941500,8677304,3236216]);
}
writeFileSync(new URL('../results/results.json',import.meta.url),JSON.stringify(r)+'\n');
console.log('Full paths and sample verified for',r.simulation.length,'cases');
