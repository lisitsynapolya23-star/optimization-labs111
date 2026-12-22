// Проверяем тот же код, который работает без сервера в portfolio-live.html.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import {solve} from '../portfolio.mjs';

const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');
const script = read('portfolio-live.html').split('<script>')[1].split('function table(')[0];
const {data, calculate, tail} = runInNewContext(script+'\n;({data,calculate,tail})');
assert.equal(JSON.stringify(data),JSON.stringify(JSON.parse(read('data/iac.json'))));
const saved = JSON.parse(read('results/results.json'));
const key = (v,r,t) => [v,r,t].join('/');
for (const id of Object.keys(data.cases)) {
  for (const [scenario,factor] of Object.entries(saved.factors)) {
    for (const T of [10,24]) for (const B of [0,12,20,30,40,50,60]) {
      const {projects,front} = calculate(id,factor,B*500,T);
      const exact = solve({projects:Array.from(projects,p=>({
        ...p,cost:p.reserve/500,risk:p.loss
      })),B,T});
      const actual = Array.from(front,p=>key(p.value,p.loss,p.time)).sort();
      assert.deepEqual(actual,exact.map(p=>key(p.value,p.risk,p.time)).sort());
      if (T===24 && B===40) {
        const sample = saved.simulation[id][scenario];
        const best = front.find(p=>p.loss<=100*sample.cap);
        assert.equal(best.value,sample.plan.value);
        if(id==='WM0121' && scenario==='base'){
          assert.equal(best.items.map(p=>p.id.slice(-2)).join('+'),'05+07');
          assert.equal(tail(best.items,sample.cap),6720/13548);
        }
      }
    }
  }
}
console.log('126 demo frontiers match exact DP');
