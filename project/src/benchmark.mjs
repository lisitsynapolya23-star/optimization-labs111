import {prepare,optimize} from './model.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
const read=k=>JSON.parse(readFileSync(new URL('../data/'+k+'.json',import.meta.url)));
const electric=read('electric'), rows=[];
for(const [id,items] of Object.entries(read('iac').cases)){
  const projects=prepare(items,electric);
  for(const budget of [6000,10000,15000,20000,25000,30000]){
    const settings={budget,months:24,k:1};
    const samples=[[],[]];
    for(let i=0;i<16;i++){
      for(const mode of (i%2?[1,0]:[0,1])){
        const start=performance.now();
        for(let j=0;j<20;j++) optimize(projects,settings,Boolean(mode));
        if(i>=5) samples[mode].push((performance.now()-start)/20);
      }
    }
    const [full,dp]=samples.map(v=>v.sort((a,b)=>a-b)[5]);
    rows.push({id,budget,full,dp});
  }
}
writeFileSync(new URL('../results/times.json',import.meta.url),JSON.stringify({node:process.version,rows},null,2)+'\n');
console.log(rows.filter(r=>r.dp<r.full).length,'DP wins');
