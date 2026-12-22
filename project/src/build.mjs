import {readFileSync,writeFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const data=Object.fromEntries(['iac','electric','macro','arc','names'].map(key=>[key,JSON.parse(read('../data/'+key+'.json'))]));
data.example=JSON.parse(read('../results/results.json')).series.find(x=>x.id==='WM0121'&&x.scenario==='base'&&x.k===1&&x.budget===15000&&x.months===24);
data.bench=JSON.parse(read('../results/results.json')).bench;
data.synthetic=JSON.parse(read('../results/synthetic/times.json')).rows;
const core=['model','scenarios','distribution'].map(file=>read(file+'.mjs').replace(/^import .*$/gm,'').replaceAll('export function','function')).join('\n');
const page=read('demo.html').replace('/*CORE*/',()=>core).replace('/*DATA*/',()=>JSON.stringify(data))
  .replace('/*UI*/',()=>read('ui.js'));
writeFileSync(new URL('../portfolio-live.html',import.meta.url),page);
