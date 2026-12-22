// Все денежные величины внутри оптимизатора в центах.
export function shocks({years,industrialCentsPerKWh:prices,cpiU}) {
  const real=prices.map((p,i)=>p/cpiU[i]);
  const history=years.slice(1).map((year,i)=>({year,factor:real[i+1]/real[i]}));
  const values=history.map(x=>x.factor);
  return {history,low:Math.min(...values),base:1,high:Math.max(...values)};
}

export function prepare(rows,electric,{factor=1,rate=5,performance=100,overrun=0}={}) {
  const annuity=Array.from({length:5},(_,i)=>(1+rate/100)**(-i-1)).reduce((a,b)=>a+b);
  return rows.map(p=>{
    const cost=Math.round(p.cost*(100+overrun));
    // Изменяем только EC. Прочие компоненты тарифа остаются в ценах аудита.
    const annual=(p.saving+electric[p.id]*(factor-1))*performance/100;
    const pv=Math.round(100*annual*annuity);
    return {id:p.id,cost,pv,annual,value:pv-cost,time:annual>0?Math.ceil(12*cost/(100*annual)):Infinity};
  });
}

const empty={ids:[],cost:0,value:0,time:0,top:[],stress:0,loss:0};
function add(s,p,k) {
  const top=[...s.top,p.pv].sort((a,b)=>b-a).slice(0,k);
  const value=s.value+p.value;
  // В худшем случае пропадают k крупнейших потоков экономии.
  const stress=value-top.reduce((a,b)=>a+b,0);
  return {ids:[...s.ids,p.id],cost:s.cost+p.cost,value,top,stress,
          loss:Math.max(0,-stress),time:Math.max(s.time,p.time)};
}
function dominates(a,b) {
  return a.value>=b.value && a.time<=b.time && a.loss<=b.loss;
}
function order(a,b) {
  return b.value-a.value || a.loss-b.loss || a.time-b.time || a.cost-b.cost || a.ids.join().localeCompare(b.ids.join());
}
export function frontier(states) {
  const out=[];
  for(const s of states.slice().sort(order)) if(!out.some(a=>dominates(a,s))) out.push(s);
  return out;
}
// Для любого продолжения сумма k наибольших потерь равна максимуму
// по j суммы j крупнейших старых и k-j крупнейших новых потоков.
// Сравниваем остатки NPV для каждого j, а не только текущий убыток.
function safe(a,b,k) {
  if(a.cost>b.cost || a.time>b.time || a.value<b.value) return false;
  let x=a.value,y=b.value;
  for(let i=0;i<k;i++) {
    x-=a.top[i]??0;
    y-=b.top[i]??0;
    if(x<y) return false;
  }
  return true;
}
export function optimize(projects,{budget,months,k=1,width=Infinity},prune=true) {
  let states=[empty],visits=0;
  for(const p of projects) {
    if(p.time>months) continue;
    const next=states.slice();
    for(const s of states) if(s.cost+p.cost<=budget*100) next.push(add(s,p,k));
    visits+=next.length;
    if(!prune){states=next;continue;}
    states=[];
    // Сортировка гарантирует, что возможный доминирующий набор идёт раньше.
    next.sort((a,b)=>a.cost-b.cost || b.value-a.value || a.time-b.time || a.top.reduce((v,t)=>v+t,0)-b.top.reduce((v,t)=>v+t,0));
    for(const s of next) if(!states.some(a=>safe(a,s,k))) states.push(s);
    // В проекте расходы точны до цента. Луч глобальный, пустой старт хранится отдельно.
    if(states.length>width+1) states=[empty,...states.filter(s=>s.ids.length).sort(order).slice(0,width)];
  }
  return {front:frontier(states),visits,retained:states.length};
}
export function choose(front,limit) {
  return front.find(s=>s.loss<=limit*100);
}
export function greedy(projects,{budget,months,k=1},limit) {
  let s=empty;
  for(const p of [...projects].sort((a,b)=>b.value/b.cost-a.value/a.cost)){
    if(p.time>months || p.value<=0 || p.cost+s.cost>budget*100) continue;
    const candidate=add(s,p,k);
    if(candidate.loss<=limit*100) s=candidate;
  }
  return s;
}
