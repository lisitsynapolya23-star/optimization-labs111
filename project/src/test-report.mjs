import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {prepare,choose,optimize,greedy,shocks} from './model.mjs';
import {evaluate,pathProjects} from './scenarios.mjs';
import {survival} from './distribution.mjs';
const read=p=>JSON.parse(readFileSync(new URL('../'+p+'.json',import.meta.url)));
const {cases}=read('data/iac'),ec=read('data/electric'),arc=read('data/arc'),names=read('data/names');
const report=read('results/results');
const sample=report.simulation.find(s=>s.id==='WM0121'&&s.settings.k===1&&s.settings.months===24);
assert.equal(Math.round(sample.exact.mean),84500);
assert.equal(Math.round(sample.mean),84445);
assert.deepEqual(sample.exact.quantiles,[79320.5,84013.12,91110.74]);
assert.equal(report.simulation.find(s=>s.id==='WM0121'&&s.settings.months===10).exact.late.hits,6561);
assert.equal(survival([0,5,5,10],11),0);
const wm=cases.WM0121;
const two=prepare(wm,ec).find(x=>x.id==='WM012102');
assert.equal(two.value,11440111);
assert.equal(evaluate([two],[two.id],1).stress,-2000000);
const {low,high}=shocks(read('data/macro'));
for(const rows of Object.values(cases)){
  rows.forEach(p=>assert(names[arc[p.id]]));
  for(const factor of [low,1,high]){
    const projects=prepare(rows,ec,{factor});
    const path=pathProjects(rows,ec,Array(5).fill(factor));
    assert.deepEqual(projects.map(p=>[p.time,p.value]),path.map(p=>[p.time,p.value]));
    for(const k of [1,2])for(const months of [1,10,24,60])for(const budget of [0,15000,20000,30000]){
      const cfg={budget,k,months};
      const exact=optimize(projects,cfg).front;
      const brute=optimize(projects,cfg,false).front;
      const vec=f=>f.map(p=>[p.value,p.loss,p.time]);
      assert.deepEqual(vec(exact),vec(brute));
      for(const width of [2,8,Infinity]){
        const front=optimize(projects,{...cfg,width}).front;
        for(const limit of [0,8000,20000]){
          for(const plan of [choose(front,limit),greedy(projects,cfg,limit)]){
            assert(plan.cost<=100*budget&&plan.loss<=100*limit&&plan.time<=months);
            assert(plan.value<=choose(exact,limit).value);
          }
        }
      }
    }
  }
}
for(const {id,budget,records} of report.bench){
  const ps=prepare(cases[id],ec);
  for(const {best} of records){
    const plan=evaluate(ps,best.ids,1);
    assert(plan.value===best.value&&plan.loss<=800000&&plan.time<=24);
    assert(ps.filter(p=>best.ids.includes(p.id)).reduce((a,p)=>a+p.cost,0)<=budget*100);
  }
}
const synthetic=read('results/synthetic/times').rows,lab=read('../lab5-6/single-results').rows;
for(const item of lab)assert.equal(synthetic.find(s=>s.n===item.n&&s.seed===item.seed).value,item.value);
console.log('Portfolio constraints, names, sample, full distribution and 24 lab optima verified');
