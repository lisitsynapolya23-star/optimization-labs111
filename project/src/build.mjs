import {readFileSync,writeFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const data=Object.fromEntries(['iac','electric','macro','arc'].map(key=>[key,JSON.parse(read('../data/'+key+'.json'))]));
// Демо открывается и с диска, и на Pages. Вставляем проверенный модуль без копирования формул.
const page=read('demo.html').replace('/*MODEL*/',()=>read('model.mjs').replaceAll('export function','function'))
  .replace('/*DATA*/',()=>JSON.stringify(data));
writeFileSync(new URL('../portfolio-live.html',import.meta.url),page);
