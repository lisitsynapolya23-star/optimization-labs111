import {shocks} from './model.mjs';
import {pathProjects,evaluate,wilson} from './scenarios.mjs';

// Все последовательности равновероятны. Вариант с seed воспроизводит simulate().
export function paths(macro,seed=null){
  const rates=shocks(macro).history.map(x=>x.factor);
  const count=seed===null?rates.length**5:2000;
  let state=seed;
  return Array.from({length:count},(_,index)=>{
    let f=1;
    return Array.from({length:5},()=>{
      let i;
      if(seed===null){
        i=index%rates.length;
        index=Math.floor(index/rates.length);
      }else{
        state=(Math.imul(state,1664525)+1013904223)>>>0;
        i=Math.floor(state/2**32*rates.length);
      }
      return f*=rates[i];
    });
  });
}
export function distribution(selected,electric,settings,paths,exact=false){
  const ids=selected.map(p=>p.id),values=[];
  let late=0,excess=0,total=0;
  for(const path of paths){
    const projects=pathProjects(selected,electric,path,settings.rate??5);
    const plan=evaluate(projects,ids,settings.k);
    total+=plan.value;
    values.push(plan.value/100);
    if(plan.time>settings.months)late++;
    if(plan.loss>settings.limit*100)excess++;
  }
  values.sort((a,b)=>a-b);
  const n=paths.length;
  const event=hits=>exact?{hits,p:hits/n}:wilson(hits,n);
  return {n,mean:total/(100*n),quantiles:[.05,.5,.95].map(q=>values[Math.ceil(q*n)-1]),
    late:event(late),excess:event(excess),values};
}
export function survival(sorted,x){
  let l=0,r=sorted.length;
  while(l<r){
    const m=(l+r)>>1;
    if(sorted[m]<x)l=m+1;else r=m;
  }
  return (sorted.length-l)/sorted.length;
}
export function histogram(values,min,max,bins){
  const freq=Array(bins).fill(0);
  for(const x of values)freq[Math.max(0,Math.min(bins-1,Math.floor((x-min)*bins/(max-min))))]++;
  return freq.map(n=>n/values.length);
}
