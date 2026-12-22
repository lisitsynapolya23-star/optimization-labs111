import {validated} from './test.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {prepare,optimize,choose} from './model.mjs';
import {evaluate,pathProjects,scenarios,simulate} from './scenarios.mjs';
import {metrics} from '../legacy/portfolio.mjs';
import {exhaustive} from '../legacy/src/exhaustive.mjs';
const read=p=>JSON.parse(readFileSync(new URL('../'+p+'.json',import.meta.url)));
const save=(p,v)=>writeFileSync(new URL('../'+p+'.json',import.meta.url),JSON.stringify(v)+'\n');
const data={electric:read('data/electric'),macro:read('data/macro')};
const {cases}=read('data/iac'),arc=read('data/arc');
const result=validated;
const settings={budget:20000,months:24,k:1,limit:8000};
const clean=[],study=[],simulation=[],bench=[];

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
const vectors=f=>f.map(s=>[s.value,s.loss,s.time].join()).sort();
// Сравнение в общих координатах (-NPV, денежный убыток, срок).
const points=f=>f.map(s=>({...s,risk:s.loss}));
for(const [id,rows] of Object.entries(cases)){
  const ps=prepare(rows,data.electric);
  for(const p of ps)clean.push({id:p.id,arc:arc[p.id],cost:p.cost/100,npv:p.value/100,risk:p.cost/100,time:p.time});
  assert.deepEqual(pathProjects(rows,data.electric,[1,1,1,1,1]).map(p=>p.value),ps.map(p=>p.value));
  for(const months of [10,24]){
    const cfg={...settings,months};
    study.push({id,months,results:scenarios(rows,data,cfg)});
    const mc=simulate(rows,data,cfg);
    assert.equal(Object.values(mc.choices).reduce((a,b)=>a+b),mc.n);
    assert(mc.quantiles[0]<=mc.quantiles[1]&&mc.quantiles[1]<=mc.quantiles[2]);
    for(const {ci,p} of [mc.excess,mc.late]) assert(ci[0]<=p+1e-12 && ci[1]>=p-1e-12);
    simulation.push({id,...mc});
  }
  // Строгий стресс-тест для всех аудитов: при двух отказах NPV должна остаться неотрицательной.
  simulation.push({id,...simulate(rows,data,{...settings,k:2,limit:0})});
  for(const budget of [6000,10000,15000,20000,25000,30000]){
    const cfg={...settings,budget};
    const m={B:budget,T:24,projects:ps.map(p=>({...p,cost:p.cost/100}))};
    const reference=optimize(ps,cfg,false).front;
    const methods={exhaustive:()=>exhaustive(m),single:()=>single(m),exact:()=>optimize(ps,cfg).front};
    for(const width of [1,2,4,8,16,32]) methods['W'+width]=()=>optimize(ps,{...cfg,width}).front;
    const records=[];
    for(const [name,fn] of Object.entries(methods)){
      const answer=fn();
      const multi=Array.isArray(answer);
      for(const s of multi?answer:[answer]){
        const selected=ps.filter(p=>s.ids.includes(p.id));
        const cost=selected.reduce((a,p)=>a+p.cost,0);
        const e=evaluate(ps,s.ids,1);
        assert.equal(selected.length,s.ids.length);
        assert(cost<=budget*100 && e.time<=24 && e.value===s.value);
        if(multi)assert(s.cost===cost && s.time===e.time && s.loss===e.loss);
      }
      if(!multi)assert.equal(answer.value,reference[0].value);
      if(name==='exact')assert.deepEqual(vectors(answer),vectors(reference));
      const row={name};
      if(multi){
        const missing=vectors(reference).filter(x=>!vectors(answer).includes(x));
        Object.assign(row,metrics(points(answer),points(reference)),{missing,best:choose(answer,8000)});
        assert(row.hvRatio<=1.000000001 && row.igd>=0);
       }else{
        // ЛР5 измеряет максимум без риска. За пределом риска его нельзя рекомендовать.
        row.unconstrained=answer;
        const valid=evaluate(ps,answer.ids,cfg.k).loss<=100*cfg.limit;
        row.requiresRiskSearch=!valid;
        row.best=valid?answer:choose(reference,cfg.limit);
      }
      const accepted=evaluate(ps,row.best.ids,cfg.k);
      assert(accepted.loss<=100*cfg.limit && accepted.time<=cfg.months);
      assert(ps.filter(p=>row.best.ids.includes(p.id)).reduce((a,p)=>a+p.cost,0)<=budget*100);
      records.push(row);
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
    bench.push({id,budget,records});
  }
}
const demo=study.find(s=>s.id==='WM0121'&&s.months===10).results;
assert.deepEqual(demo.map(s=>s.best.ids.length),[1,2,2]);
const check=simulate(cases.WM0121,data,settings,100);
assert.deepEqual(check,simulate(cases.WM0121,data,settings,100));
save('data/projects',clean);
save('results/results',{...result,study,simulation,bench,node:process.version});
console.log('Scenarios, beam, simulation and baseline verified');
