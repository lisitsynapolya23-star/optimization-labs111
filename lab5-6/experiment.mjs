import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {model, exact, beam, valid} from './mapf.mjs';

const cases = [
  ['tradeoff',model(['....','....','....'],[6,0,4],[9,1,2],6)],
  ['corridor',model(['...'],[0,2],[2,0],5)],
  ['passing_bay',model(['...','#.#'],[0,2],[2,0],5)],
  ['warehouse',model(['.......','.##.##.','.......','.##.##.','.......'],
    [0,6,28,34,3,31],[34,28,6,0,31,3],18)]
];
assert(!valid(model(['..'],[0,1],[1,0],1),[[0,1],[1,0]]));
assert(!valid(model(['...'],[0,2],[1,0],2),[[0,1],[2,1,0]]));
assert(!valid(model(['....'],[0,3],[1,0],3),[[0,1],[3,2,1,0]]));
const results=[];
for (const [name,m] of cases) {
  for (const method of [...(name==='warehouse'?[]:['lab5','exact']), 'beam1','beam4','beam16']) {
    const start=performance.now();
    const result=method.startsWith('beam')?beam(m,Number(method.slice(4))):exact(m,method==='lab5');
    const ms=+(performance.now()-start).toFixed(2);
    if (method==='exact' && name==='tradeoff')
      assert.deepEqual(result.front.map(p=>p.f),[[3,6,2],[4,7,1]]);
    if (name==='corridor') assert.equal(result.front.length,0);
    if (name==='passing_bay' && method==='exact') assert.equal(result.front[0].f[0],4);
    results.push({name,method,ms,...result});
    console.log(name,method,ms,result.front.map(x=>x.f));
  }
}
writeFileSync(new URL('./results.json',import.meta.url),JSON.stringify(results,null,2)+'\n');
