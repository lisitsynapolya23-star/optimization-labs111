import {prepare,shocks} from './model.mjs';
import {paths} from './distribution.mjs';
import {solve} from '../legacy/portfolio.mjs';

// Один и тот же индекс реальной цены действует на все проекты.
// При EC >= 0 порядок траекторий одинаков для любой суммы проектов.
const cache=new WeakMap();
export function factors(macro,rate=5){
  if(!cache.has(macro))cache.set(macro,new Map());
  const byRate=cache.get(macro);
  if(!byRate.has(rate)){
    const discount=Array.from({length:5},(_,i)=>(1+rate/100)**(-1-i));
    const g=paths(macro).map(path=>path.reduce((s,f,i)=>s+f*discount[i],0)).sort((a,b)=>a-b);
    byRate.set(rate,{sorted:g,constant:discount.reduce((a,b)=>a+b),
      mean:g.reduce((a,b)=>a+b)/g.length,q05:g[Math.ceil(.05*g.length)-1]});
  }
  return byRate.get(rate);
}
export function investments(rows,{macro,electric},cfg={}){
  const g=factors(macro,cfg.rate),factor=shocks(macro)[cfg.scenario??'base'];
  return prepare(rows,electric,{...cfg,factor}).map((p,i)=>{
    const ec=electric[p.id];
    if(!(ec>=0 && factor>0))throw Error('Проверьте цену и EC');
    const npv=x=>Math.round((cfg.performance??100)*((rows[i].saving-ec)*g.constant+ec*factor*x))-p.cost;
    const value=npv(g.mean);
    return {...p,plan:p.value,value,risk:value-npv(g.q05)};
  });
}
export function rank(a,b){
  return b.value-a.value||a.risk-b.risk||a.time-b.time||a.cost-b.cost;
}
export function problem(projects,{budget,months}){
  return {projects,B:Math.round(budget*100),T:months};
}
export function portfolios(ps,cfg,width=Infinity){
  return solve(problem(ps,cfg),width).sort(rank);
}
export function pick(front,limit){
  return front.find(s=>s.risk<=Math.round(limit*100));
}
export function total(ps){
  return {ids:ps.map(p=>p.id),cost:ps.reduce((a,p)=>a+p.cost,0),
    value:ps.reduce((a,p)=>a+p.value,0),risk:ps.reduce((a,p)=>a+p.risk,0),
    time:Math.max(0,...ps.map(p=>p.time))};
}
export function ratioChoice(ps,cfg){
  let s=total([]);
  for(const p of ps.slice().sort((a,b)=>b.value/b.cost-a.value/a.cost)){
    if(p.value>0&&p.time<=cfg.months&&s.cost+p.cost<=cfg.budget*100&&s.risk+p.risk<=cfg.limit*100)
      s=total(ps.filter(x=>x===p||s.ids.includes(x.id)));
  }
  return s;
}
export function parseProjects(input){
  const seen=new Set(),lines=input.trim().split(/\r?\n/);
  if(lines.length>12)throw Error('Можно сравнить до 12 проектов.');
  return lines.map((line,i)=>{
    const [id,...nums]=line.split(';').map(x=>x.trim());
    const [c,v,r,time]=nums.map(Number);
    if(!/^[а-яёa-z0-9_-]{1,14}$/i.test(id)||seen.has(id)||nums.length!==4||
       !nums.every(x=>/^-?\d{1,9}(\.\d{1,2})?$/.test(x))||c<=0||r<0||!Number.isInteger(time)||time<=0)
      throw Error('Проверьте строку '+(i+1)+' и уникальность кодов.');
    seen.add(id);
    return {id,cost:Math.round(c*100),value:Math.round(v*100),risk:Math.round(r*100),time};
  });
}
