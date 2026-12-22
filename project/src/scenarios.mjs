import {prepare,shocks,optimize,choose} from './model.mjs';

// Для фиксированного портфеля проверяем риск даже при нарушении срока.
export function evaluate(projects,ids,k){
  const ps=projects.filter(p=>ids.includes(p.id));
  const value=ps.reduce((a,p)=>a+p.value,0);
  const stress=value-ps.map(p=>p.pv).sort((a,b)=>b-a).slice(0,k).reduce((a,b)=>a+b,0);
  return {value,loss:Math.max(0,-stress),stress,time:Math.max(0,...ps.map(p=>p.time))};
}
export function scenarios(rows,data,settings){
  const macro=shocks(data.macro);
  const pick=projects=>choose(optimize(projects,settings).front,settings.limit);
  const fixed=pick(prepare(rows,data.electric,settings)).ids;
  return ['low','base','high'].map(name=>{
    const factor=macro[name];
    const projects=prepare(rows,data.electric,{...settings,factor});
    return {name,factor,fixed,...evaluate(projects,fixed,settings.k),best:pick(projects)};
  });
}

// В каждом году общий для всех мер шок к реальной цене кВт·ч.
// Накопленную экономию внутри года интерполируем линейно для срока.
export function pathProjects(rows,electric,factors,rate=5){
  return rows.map(p=>{
    let saved=0,pv=0,time=Infinity;
    factors.forEach((f,i)=>{
      const annual=p.saving+electric[p.id]*(f-1);
      if(saved<p.cost && saved+annual>=p.cost)
        time=i*12+Math.ceil((p.cost-saved)*12/annual);
      saved+=annual;
      pv+=annual/(1+rate/100)**(i+1);
    });
    pv=Math.round(100*pv);
    return {id:p.id,cost:p.cost*100,time,pv,value:pv-p.cost*100};
  });
}
export function wilson(hits,n){
  const p=hits/n,z=1.96,d=1+z*z/n;
  const m=(p+z*z/(2*n))/d,h=z*Math.sqrt(p*(1-p)/n+z*z/(4*n*n))/d;
  return {hits,p,ci:[Math.max(0,m-h),Math.min(1,m+h)]};
}
export function simulate(rows,data,settings,n=2000,seed=417){
  const {history}=shocks(data.macro);
  let state=seed;
  function sample(){
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    return history[Math.floor(state/2**32*history.length)].factor;
  }
  const pick=projects=>choose(optimize(projects,settings).front,settings.limit);
  const fixed=pick(prepare(rows,data.electric)).ids;
  const values=[],choices={};
  let late=0,excess=0;
  for(let i=0;i<n;i++){
    let f=1;
    const path=Array.from({length:5},()=>f*=sample());
    const projects=pathProjects(rows,data.electric,path);
    const plan=evaluate(projects,fixed,settings.k);
    values.push(plan.value/100);
    if(plan.loss>settings.limit*100) excess++;
    if(plan.time>settings.months) late++;
    // Повторный выбор с известной траекторией служит только для оценки чувствительности.
    const best=pick(projects);
    const key=best.ids.join('+')||'empty';
    choices[key]=(choices[key]||0)+1;
  }
  values.sort((a,b)=>a-b);
  const mean=values.reduce((a,b)=>a+b,0)/n;
  const se=Math.sqrt(values.reduce((s,x)=>s+(x-mean)**2,0)/(n*(n-1)));
  return {seed,n,settings,fixed,mean,meanCI:[mean-1.96*se,mean+1.96*se],
    quantiles:[.05,.5,.95].map(q=>values[Math.ceil(q*n)-1]),
    late:wilson(late,n),excess:wilson(excess,n),choices,values};
}
