import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {solve,knapsack,enumerate,metrics} from '../portfolio.mjs';
import {exhaustive} from './exhaustive.mjs';

const data=JSON.parse(readFileSync(new URL('../data/iac.json',import.meta.url)));
const annuity=Array.from({length:5},(_,i)=>1.05**(-i-1)).reduce((a,b)=>a+b);
const factors={optimistic:0.75,base:1,pessimistic:1.25};
let seed=417;
function random(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  return seed/2**32;
}
function model(rows,B,factor){
  const projects=rows.map(p=>{
    const [yes,no]=data.counts[p.bucket];
    const q=Math.min(1,factor*(no+1)/(yes+no+2));
    return {...p,q,cost:Math.ceil(p.cost/500),usd:p.cost,
      value:Math.round(100*((1-q)*annuity*p.saving-p.cost)),
      risk:Math.round(100*q*p.cost)};
  });
  return {projects,B,T:24};
}
function verify(m,s){
  const chosen=m.projects.filter(p=>s.ids.includes(p.id));
  const sum=k=>chosen.reduce((v,p)=>v+p[k],0);
  assert.equal(chosen.length,s.ids.length);
  assert(sum('cost')<=m.B && chosen.every(p=>p.time<=m.T));
  assert.equal(sum('value'),s.value);
  if(s.time!==undefined){
    assert.equal(s.time,Math.max(0,...chosen.map(p=>p.time)));
    assert.equal(s.risk,sum('risk'));
    assert.equal(s.cost,sum('cost'));
  }
}
function greedy(m){
  const eligible=m.projects.filter(p=>p.time<=m.T && p.value>0)
    .sort((a,b)=>b.value/b.cost-a.value/a.cost);
  const s={ids:[],value:0,cost:0};
  for(const p of eligible) if(s.cost+p.cost<=m.B){
    s.ids.push(p.id);
    s.cost+=p.cost;
    s.value+=p.value;
  }
  return s;
}
function benchmark(m){
  const ref=enumerate(m);
  ref.forEach(s=>verify(m,s));
  const rows=[];
  const methods={exhaustive,knapsack,exact:solve};
  for(const w of [1,2,4,8,16,32]) methods['W'+w]=x=>solve(x,w);
  for(const [name,fn] of Object.entries(methods)){
    const samples=[];
    let result=fn(m);
    for(let i=0;i<7;i++){
      const start=performance.now();
      result=fn(m);
      samples.push(performance.now()-start);
    }
    const row={name,ms:samples.sort((a,b)=>a-b)[3]};
    if(Array.isArray(result)){
      result.forEach(s=>verify(m,s));
      const keys=f=>f.map(s=>[s.value,s.risk,s.time].join()).sort();
      if(name==='exact') assert.deepEqual(keys(result),keys(ref));
      Object.assign(row,metrics(result,ref));
    }else{
      verify(m,result);
      assert.equal(result.value,Math.max(...ref.map(s=>s.value)));
    }
    rows.push(row);
  }
  const quick=greedy(m);
  verify(m,quick);
  return {rows,quick,optimum:knapsack(m),front:ref};
}
// Wilson score interval for a binomial exceedance probability.
function wilson(rate,n){
  const z=1.96, den=1+z*z/n;
  const mid=(rate+z*z/(2*n))/den;
  const half=z*Math.sqrt(rate*(1-rate)/n+z*z/(4*n*n))/den;
  return [Math.max(0,mid-half),Math.min(1,mid+half)];
}
function simulate(m,draws){
  const cap=0.4*m.B*500;
  const plan=solve(m).filter(s=>s.risk<=100*cap).at(-1);
  verify(m,plan);
  const values=[];
  let excess=0,oracle=0;
  for(const u of draws){
    // Commit capital first. A failed implementation yields zero savings.
    const projects=m.projects.map((p,i)=>{
      const failed=u[i]<p.q;
      return {...p,value:Math.round(100*((failed?0:p.saving*annuity)-p.usd)),
        risk:failed?100*p.usd:0};
    });
    const fixed=projects.filter(p=>plan.ids.includes(p.id));
    values.push(fixed.reduce((v,p)=>v+p.value,0)/100);
    if(fixed.reduce((v,p)=>v+p.risk,0)>100*cap) excess++;
    // Hindsight upper bound, never used to choose the fixed plan.
    const sample={...m,projects};
    const best=knapsack(sample);
    verify(sample,best);
    oracle+=best.value/100;
  }
  values.sort((a,b)=>a-b);
  const n=values.length,mean=values.reduce((a,b)=>a+b)/n;
  const se=Math.sqrt(values.reduce((a,x)=>a+(x-mean)**2,0)/(n*(n-1)));
  return {cap,plan,mean,meanCI:[mean-1.96*se,mean+1.96*se],oracleMean:oracle/n,
    quantiles:[.05,.5,.95].map(q=>values[Math.ceil(q*n)-1]),
    probability:excess/n,probabilityCI:wilson(excess/n,n),values};
}
const results={seed,unitUSD:500,factors,series:[],simulation:{}};
for(const [id,rows] of Object.entries(data.cases)){
  assert.equal(new Set(rows.map(p=>p.id)).size,rows.length);
  for(const B of [12,20,30,40,50,60]){
    const m=model(rows,B,1);
    for(const p of m.projects){
      assert(Math.abs(p.value/100-p.npv)<0.011);
      assert(Math.abs(p.risk/100-rows.find(a=>a.id===p.id).risk)<0.011);
    }
    results.series.push({id,B,...benchmark(m)});
  }
  const draws=Array.from({length:2000},()=>rows.map(random));
  results.simulation[id]={};
  for(const [name,factor] of Object.entries(factors)){
    results.simulation[id][name]=simulate(model(rows,40,factor),draws);
  }
}
assert.deepEqual(knapsack(model([],0,1)).ids,[]);
assert.deepEqual(solve(model([],0,1))[0].ids,[]);
assert.deepEqual(wilson(0,100).map(x=>+x.toFixed(3)),[0,.037]);
// A–E retain their original units. These are policy limits, not IAC estimates.
const demo=JSON.parse(readFileSync(new URL('../data/demo.json',import.meta.url)));
results.demo=solve(demo);
results.demoChoices=[5,4,3].map(limit=>({limit,choice:results.demo.filter(p=>p.risk<=limit).at(-1)}));
assert.deepEqual(results.demoChoices.map(s=>s.choice.ids.join('')),['BC','BD','BD']);
const edge={B:10,T:6,projects:demo.projects};
assert.deepEqual(exhaustive(edge).ids,['B','C']);
assert.deepEqual(exhaustive({...edge,B:0}).ids,[]);
assert.equal(solve(edge).at(-1).time,4);
assert(!enumerate(edge).some(s=>s.ids.includes('E')));
writeFileSync(new URL('../results/results.json',import.meta.url),JSON.stringify(results)+'\n');
for(const r of results.series) console.log(r.id,r.B,r.quick.value,r.optimum.value,r.rows[4].hvRatio,r.rows[6].hvRatio);
for(const [k,v] of Object.entries(results.simulation)) console.log(k,Object.values(v).map(s=>[s.plan.ids,s.mean,s.probability]));
