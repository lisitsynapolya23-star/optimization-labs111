import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {prepare,shocks} from './model.mjs';
import {evaluate,pathProjects,wilson} from './scenarios.mjs';
import {metrics,enumerate,solve} from '../legacy/portfolio.mjs';
import {exhaustive} from '../legacy/src/exhaustive.mjs';
const read=p=>JSON.parse(readFileSync(new URL('../'+p+'.json',import.meta.url)));
const save=(p,v)=>writeFileSync(new URL('../'+p+'.json',import.meta.url),JSON.stringify(v)+'\n');
const data={electric:read('data/electric'),macro:read('data/macro')};
const {cases}=read('data/iac'),arc=read('data/arc');
import {paths} from './distribution.mjs';
import {investments,problem,portfolios,pick,total,ratioChoice,parseProjects,rank} from './invest.mjs';
const bench=[],series=[],clean=[],simulation=[];
const settings={budget:20000,months:24,limit:8000,scenario:'base'};
const full=paths(data.macro),sample=paths(data.macro,417);
assert.throws(()=>parseProjects('X;1;2;3;4\nX;1;2;3;4'));
const own=parseProjects('A;5;10;1;2\nB;5;11;2;3');
assert.equal(pick(portfolios(own,{budget:10,months:3}),3).time,3);
assert.equal(pick(portfolios(own,{budget:10,months:2}),1).value,1000);
assert.deepEqual(portfolios(own,{budget:0,months:3}),[total([])]);

// При равенстве границе проект допустим. Любое превышение исключает его.
const exactly=portfolios(own,{budget:10,months:3});
assert.equal(pick(exactly,2.99).value,1100);
assert.deepEqual(pick(exactly,0).ids,[]);
assert.equal(pick(portfolios(own,{budget:9.99,months:3}),3).value,1100);

// F_i(b) = max(F_prev(b), F_prev(b-c_i)+v_i). Стоимости IAC в целых долларах.
// Обход b вниз исключает повторное добавление. Маска восстанавливает состав.
function single({projects,B,T}){
  const v=new Float64Array(B+1),mask=new Uint32Array(B+1);
  projects.forEach((p,i)=>{
    if(p.time>T) return;
    for(let b=B;b>=p.cost;b--){
      const alt=v[b-p.cost]+p.value;
      if(alt>v[b]){v[b]=alt;mask[b]=mask[b-p.cost]|(1<<i);}
    }
  });
  return {value:v[B],ids:projects.filter((_,i)=>mask[B]&(1<<i)).map(p=>p.id)};
}

const vectors=f=>f.map(s=>[s.value,s.risk,s.time].join()).sort();
for(const [id,rows] of Object.entries(cases)){
  const ps=investments(rows,data);
  for(const p of ps)clean.push({id:p.id,arc:arc[p.id],cost:p.cost/100,npv:p.value/100,risk:p.risk/100,time:p.time});
  for(const scenario of ['low','base','high'])for(const months of [10,24]){
    const cfg={...settings,months,scenario},items=investments(rows,data,cfg);
    const front=portfolios(items,cfg);
    assert.deepEqual(vectors(front),vectors(enumerate(problem(items,cfg))));
    for(const limit of [0,4000,6000,8000]){
      const best=pick(front,limit);
      const stress=evaluate(prepare(rows,data.electric,{factor:shocks(data.macro)[scenario]}),best.ids,1).stress;
      series.push({id,...cfg,limit,best,stress,front,greedy:ratioChoice(items,{...cfg,limit})});
    }
  }
  for(const limit of [6000,8000]){
    const fixed=pick(portfolios(ps,settings),limit);
    const selection=rows.filter(p=>fixed.ids.includes(p.id)),choices={};
    function simulatePaths(list,search){
      const values=[];
      let late=0,excess=0,negative=0;
      for(const path of list){
        const realized=pathProjects(search?rows:selection,data.electric,path);
        if(search){
          // Диагностика с известным будущим. Риск сохраняем на дату решения.
          const xs=realized.map((p,i)=>({...p,risk:ps[i].risk}));
          const key=pick(portfolios(xs,settings),limit).ids.join('+');
          choices[key]=(choices[key]??0)+1;
        }
        const plan=total(realized.filter(p=>fixed.ids.includes(p.id)));
        values.push(plan.value/100);
        if(plan.value<0)negative++;
        if(plan.time>settings.months)late++;
        if(fixed.value-plan.value>limit*100)excess++;
      }
      values.sort((a,b)=>a-b);
      const n=list.length,event=hits=>search?wilson(hits,n):{hits,p:hits/n};
      const mean=values.reduce((a,b)=>a+b)/n;
      const quantiles=[.05,.5,.95].map(q=>values[Math.ceil(q*n)-1]);
      return {n,mean,quantiles,negative:event(negative),excess:event(excess),late:event(late),
        ...(search?{values,choices}:{min:values[0],max:values.at(-1)})};
    }
    const exact=simulatePaths(full,false),mc=simulatePaths(sample,true);
    assert(Math.abs(fixed.value/100-exact.mean)<.13);
    assert(Math.abs((fixed.value-fixed.risk)/100-exact.quantiles[0])<.13);
    assert.equal(Object.values(choices).reduce((a,b)=>a+b),2000);
    simulation.push({id,limit,fixed,exact,...mc});
  }
  for(const budget of [6000,10000,15000,20000,25000,30000]){
    const cfg={...settings,budget};
    const m={B:budget,T:24,projects:ps.map(p=>({...p,cost:p.cost/100}))};

    const reference=enumerate(problem(ps,cfg)).sort(rank);
    const methods={exhaustive:()=>exhaustive(m),single:()=>single(m),exact:()=>portfolios(ps,cfg)};
    for(const w of [1,2,4,8,16,32])methods['W'+w]=()=>portfolios(ps,cfg,w);
    for(const w of [1,2,4,8,16,32]){
      methods['band'+w]=()=>solve(problem(ps,cfg),w,budget*10).sort(rank);
    }
    const records=[];
    for(const [name,fn] of Object.entries(methods)){
      const answer=fn(),multi=Array.isArray(answer);
      for(const s of multi?answer:[answer]){
        const v=total(ps.filter(p=>s.ids.includes(p.id)));
        assert(v.cost<=budget*100&&v.time<=24&&v.value===s.value);
        if(multi)assert.deepEqual(v,s);
      }
      if(!multi)assert.equal(answer.value,reference[0].value);
      if(name==='exact')assert.deepEqual(vectors(answer),vectors(reference));
      records.push(multi?{name,...metrics(answer,reference),missing:vectors(reference).filter(x=>!vectors(answer).includes(x)),best:pick(answer,cfg.limit)}:{name,best:answer});
    }
    const functions=Object.values(methods),samples=functions.map(()=>[]);
    // Ротация порядка. Медиана 11 серий после трёх разогревочных.
    for(let i=0;i<14;i++) for(let j=0;j<functions.length;j++){
      const index=(i+j)%functions.length,fn=functions[index];
      const start=performance.now();
      for(let rep=0;rep<10;rep++)fn();
      if(i>=3)samples[index].push((performance.now()-start)/10);
    }
    records.forEach((r,j)=>r.ms=samples[j].sort((a,b)=>a-b)[5]);

    bench.push({id,budget,records,greedy:ratioChoice(ps,cfg),best:pick(reference,cfg.limit)});
  }
}
save('data/projects',clean);
save('results/results',{settings,macro:shocks(data.macro),series,simulation,bench,node:process.version});
console.log('Verified exact fronts, limits, samples and benchmark solutions');
