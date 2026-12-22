const el=id=>document.getElementById(id);
const set=(id,html)=>el(id).innerHTML=html;
const num=(n,d=0)=>n.toLocaleString('ru-RU',{maximumFractionDigits:d});
const money=c=>num(c/100)+' $',pct=p=>num(100*p,3)+'%';
const names=p=>p.ids.map(x=>x.slice(-2)).join(' + ')||'∅';
const macro=shocks(data.macro);
const green='#007565',blue='#366799',gray='#75838b',red='#bc482d';
const label=(x,y,v,anchor='middle',color='#29474d')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" style="fill:'+color+'">'+v+'</text>';
const line=(x,y,u,v,c='#dbe4e1',w=1)=>'<line x1="'+x+'" y1="'+y+'" x2="'+u+'" y2="'+v+'" stroke="'+c+'" stroke-width="'+w+'"/>';
const dot=(x,y,c,r=5)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
const rect=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>';
const path=(d,c=green)=>'<path d="'+d+'" stroke="'+c+'" stroke-width="2.6" fill="none"/>';
function table(head,rows){
 const row=(items,tag)=>'<tr>'+items.map(x=>'<'+tag+'>'+x+'</'+tag+'>').join('')+'</tr>';
 return '<table>'+row(head,'th')+rows.map(r=>row(r,'td')).join('')+'</table>';
}
function graph(id,yt,xt,min,max,paint,format=x=>num(x,2),ticks=4,height=265){
 const w=Math.max(260,el(id).clientWidth),a=60,b=w-23,t=39,z=height-58;
 const x=f=>a+(b-a)*f,y=v=>z-(v-min)/(max-min)*(z-t);
 let g=label(0,18,yt,'start')+label(b,height-4,xt,'end');
 for(let i=0;i<=ticks;i++){
   const v=min+(max-min)*i/ticks;
   g+=line(a,y(v),b,y(v))+label(a-7,y(v)+5,format(v),'end');
 }
 const tick=(f,v)=>label(x(f),z+25,v,f===0?'start':f===1?'end':'middle');
 set(id,'<svg viewBox="0 0 '+w+' '+height+'" aria-label="'+yt+', '+xt+'">'+g+paint({x,y,tick,w,a,b,z,t})+'</svg>');
}
const snap=v=>Math.max(1,Math.ceil(v/4)*4);
function historyChart(){
 const rates=macro.history.map(d=>100*(d.factor-1));
 graph('history','Изменение реального тарифа, %','Год',-8,8,({x,y,tick,w})=>{
   const dx=(x(1)-x(0))/9;
   return rates.map((v,i)=>rect(x((i+.15)/9),y(Math.max(0,v)),dx*.7,Math.abs(y(v)-y(0)),v<0?red:green)+
     (w>550||i%2===0?tick((i+.5)/9,macro.history[i].year):'')).join('');
 });
 set('hNote','Крайние изменения за девять лет задают низкий тариф ('+num(100*(macro.low-1),2)+'%'+') и высокий ('+num(100*(macro.high-1),2)+'%'+').');
}
function card(p,best){
 const active=best.ids.includes(p.id);
 return '<article class="card '+(active?'active':'')+'"><div class="row"><span class="badge">Мера '+p.id.slice(-2)+'</span><span class="badge">'+(active?'✓ В наборе':'')+'</span></div><h3>'+data.names[data.arc[p.id]]+'</h3>'+
 [['Затраты',money(p.cost)],['Экономия в год',money(100*p.annual)],['Окупаемость',isFinite(p.time)?p.time+' мес.':'Нет']].map(([k,v])=>'<div>'+k+'<b>'+v+'</b></div>').join('')+'</article>';
}
function drawPareto(front,best,limit){
 const X=snap(front[0].loss/1e5+Math.max(0,...front.map(p=>p.loss/1e5))*.1);
 const maxX=Math.max(X,snap(Math.max(...front.map(p=>p.loss/1e5))));
 const maxY=snap(front[0].value/1e5);
 const reason=p=>p.loss>limit*100?'Выше лимита убытка на '+money(p.loss-limit*100):p===best?'Выбран':p.value===best.value?'При равной выгоде уступает по убытку или сроку':'Меньше NPV на '+money(best.value-p.value);
 const color=p=>p===best?green:p.loss>limit*100?gray:blue;
 function info(i){
   const p=front[i];
   set('tip','<b>'+names(p)+' · '+p.time+' мес.</b> &nbsp; Затраты '+money(p.cost)+', NPV '+money(p.value)+', убыток '+money(p.loss)+'. '+reason(p)+'.');
 }
 graph('pareto','NPV, тыс. $','Убыток при отказе, тыс. $',0,maxY,({x,y,w,tick,z,t})=>{
   let g='';
   for(let j=0;j<=4;j++)g+=tick(j/4,num(maxX*j/4));
   if(limit/1000<=maxX)g+=line(x(limit/1000/maxX),t,x(limit/1000/maxX),z,red,1.5);
   const spots=front.map(p=>({l:x(p.loss/1e5/maxX)-10,r:x(p.loss/1e5/maxX)+10,ly:y(p.value/1e5)+4}));
   // При близких точках выносим подписи в нумерованную легенду.
   const marks=front.map((p,i)=>{
     const cx=x(p.loss/1e5/maxX),cy=y(p.value/1e5),right=cx<x(.54);
     const txt=names(p)+' · '+p.time+' мес.';
     const full=txt.length*9<(right?x(1)-cx:cx-x(0))-25 && front.length<=7;
     let ly=cy+5;
     const lx=cx+(right?13:-13),dir=right?'start':'end';
     const width=full?txt.length*9:24;
     const l=right?lx:lx-width,r=l+width;
     while(spots.some(s=>s.l<r&&s.r>l&&Math.abs(s.ly-ly)<20))ly+=21;
     if(ly>z+7){
       ly=cy-13;
       while(spots.some(s=>s.l<r&&s.r>l&&Math.abs(s.ly-ly)<20))ly-=21;
     }
     const visible=ly>=t-5 && ly<=z+7;
     if(visible)spots.push({l,r,ly});
     return '<g class="point" data-i="'+i+'" tabindex="0" role="button" aria-label="'+txt+'"><title>'+txt+' · '+reason(p)+'</title>'+
      (visible?label(lx,ly,full?txt:i+1,dir,color(p)):'')+dot(cx,cy,color(p),p===best?9:5)+'</g>';
   });
   return g+marks.reverse().join('');
 },v=>num(v),4,340);
 set('points',front.map((p,i)=>'<button data-i="'+i+'" class="'+(p===best?'picked':p.loss>limit*100?'outside':'')+'">'+(i+1)+'. '+names(p)+' · '+p.time+' мес.'+(p.loss>limit*100?' · выше лимита':'')+'</button>').join(''));
 document.querySelectorAll('[data-i]').forEach(node=>{
   node.onpointerenter=node.onfocus=node.onclick=()=>info(+node.dataset.i);
 });
 info(front.indexOf(best));
 set('pNote',best!==front[0]?'Набор '+names(front[0])+' выгоднее, но его убыток '+money(front[0].loss)+' превышает предел '+money(limit*100)+'.':best.ids.length?'При таком бюджете и сроке набор '+names(best)+' даёт максимум NPV даже без лимита убытка.':'При этом бюджете и сроке выгодных работ нет.');
}
function steps(projects,cfg){
 const curve=Array.from({length:61},(_,i)=>choose(optimize(projects,{...cfg,budget:i*500}).front,cfg.limit));
 const second=cfg.months===10?24:10;
 const other=Array.from({length:61},(_,i)=>choose(optimize(projects,{...cfg,months:second,budget:i*500}).front,cfg.limit));
 const max=snap(Math.max(curve.at(-1).value,other.at(-1).value)/1e5);
 graph('steps','Лучшая NPV, тыс. $','Бюджет, тыс. $',0,max,({x,y,tick,w})=>{
   let d='M'+x(0)+' '+y(0),labels='';
   curve.forEach((s,i)=>{
     d+='H'+x(i/60)+'V'+y(s.value/1e5);
     if(i%(w<500?20:10)===0)labels+=tick(i/60,i/2);
   });
   const idx=cfg.budget/500;
   let alt='M'+x(0)+' '+y(0);
   other.forEach((s,i)=>alt+='H'+x(i/60)+'V'+y(s.value/1e5));
   return labels+path(alt,blue).replace('<path','<path stroke-dasharray="6 4"')+path(d)+dot(x(idx/60),y(curve[idx].value/1e5),red,7);
 });
 el('steps').insertAdjacentHTML('beforeend','<small>Зелёная линия — '+cfg.months+' мес., синий пунктир — '+second+' мес. Точка отмечает ваш бюджет. При равной выгоде линии совпадают.</small>');
 const next=curve.findIndex((s,i)=>i>cfg.budget/500&&s.value>curve[cfg.budget/500].value);
 set('stepNote','При сроке до '+cfg.months+' мес. '+(next<0?'увеличение бюджета до 30 000 $ уже не повысит NPV.':'следующий рост NPV на сетке в 500 $ возможен с бюджетом '+money(next*50000)+' при выборе '+names(curve[next])+'.'));
}
function scenarioView(list){
 const base=list[1].best;
 set('scenarios',list.map((s,i)=>'<article class="'+(s.active?'active':'')+'"><h3>'+['Низкий','Базовый','Высокий'][i]+' · '+(i===1?'по аудиту':num(100*(macro[s.key]-1),2)+'%')+'</h3><strong>'+names(s.best)+'</strong>NPV '+money(s.best.value)+' · '+s.best.time+' мес.<p>Набор из базы '+names(base)+' здесь даёт '+money(s.fixed.value)+' за 5 лет. Срок '+s.fixed.time+' мес., убыток '+money(s.fixed.loss)+'.</p></article>').join(''));
 set('scenarioNote',list.every(x=>names(x.best)===names(base))?'При всех трёх тарифах лучший выбор одинаков.':'При смене тарифа меняются экономия и срок, поэтому состав приходится пересматривать.');
}
function render(){
 const cfg=Object.fromEntries(['budget','limit','months','performance','overrun','rate','k'].map(key=>[key,+el(key).value]));
 const {budget,limit,months,k,rate,performance,overrun}=cfg;
 const id=el('plant').value,rows=data.iac.cases[id],key=el('scenario').value;
 const list=['low','base','high'].map(name=>{
   const projects=prepare(rows,data.electric,{...cfg,factor:macro[name]});
   const {front}=optimize(projects,cfg);
   return {projects,front,key:name,active:name===key,best:choose(front,limit)};
 });
 for(const s of list)s.fixed=evaluate(s.projects,list[1].best.ids,k);
 const {projects,front,best}=list.find(s=>s.active);
 for(const [key,v] of Object.entries({b:money(budget*100),r:money(limit*100),t:months+' мес.',a:performance+'%',c:overrun+'%',i:rate+'%'}))set(key,v);
 const cards=projects.slice().sort((a,b)=>Number(['02','05','07','09'].includes(b.id.slice(-2)))-Number(['02','05','07','09'].includes(a.id.slice(-2)))).map(p=>card(p,best));
 set('cards',cards.slice(0,4).join(''));set('other',cards.slice(4).join(''));
 el('more').querySelector('summary').textContent='Ещё 8 мер из аудита · выбрано '+cards.slice(4).filter(x=>x.includes('✓')).length;
 const emptyReason=!projects.some(p=>p.cost<=budget*100)?'Бюджета не хватает ни на одну меру.':
  !projects.some(p=>p.cost<=budget*100&&p.time<=months)?'Ни одна доступная мера не окупается за указанный срок.':
  front[0].value>0?'Все выгодные варианты превышают лимит убытка.':'Вложения не дают положительной NPV.';
 const fail=projects.filter(p=>best.ids.includes(p.id)).sort((a,b)=>b.pv-a.pv).slice(0,k).map(p=>p.id.slice(-2)).join(' и ');
 const bounds=[best.cost===budget*100?'бюджет':'',best.time===months?'срок':'',best.loss===limit*100?'убыток':''].filter(Boolean);
 const metrics=[['Вложения',best.cost],['NPV по плану',best.value],['NPV при отказе',best.stress]];
 set('answer','<small>'+id+' · '+el('scenario').selectedOptions[0].text+' тариф</small><h3>'+(best.ids.length?'Выбрать '+names(best):'Отложить вложения')+'</h3><div class="stats">'+metrics.map(([a,v])=>'<div><small>'+a+'</small><b>'+money(v)+'</b></div>').join('')+'</div><p>'+(fail?'Худший случай — нет экономии от '+fail+'. Затраты остаются.':emptyReason)+'</p><p>Потрачено '+money(best.cost)+' из '+money(budget*100)+'. Срок '+best.time+' из '+months+' мес. Убыток '+money(best.loss)+' из '+money(limit*100)+'.</p><small>'+(bounds.length?'На границе: '+bounds.join(', ')+'.':'По всем трём ограничениям остаётся запас.')+'</small>');
 set('example','Например, у меры 02 в исходном аудите WM0121 плановая NPV равна 114 401 $. При полном отказе теряем 20 000 $. Вероятности отказа в данных нет, поэтому эти исходы не усредняем.');
 steps(projects,cfg);drawPareto(front,best,limit);scenarioView(list);historyChart();
 // Начальный тариф и условия применяются также к фиксированному портфелю в испытаниях.
 const selected=rows.filter(p=>best.ids.includes(p.id)).map(p=>({...p,cost:Math.round(p.cost*(100+overrun))/100,
   saving:(p.saving+data.electric[p.id]*(macro[key]-1))*performance/100}));
 const ec=Object.fromEntries(selected.map(p=>[p.id,data.electric[p.id]*macro[key]*performance/100]));
 run(selected,ec,cfg);
 if(el('methods').open)methods();
}
const workerCode=el('core').textContent+'\n'+`
let all,random;
onmessage=e=>{
 const {id,selected,ec,cfg,macro}=e.data;
 all??=paths(macro);
 random??=paths(macro,417);
 postMessage({id,exact:distribution(selected,ec,cfg,all,true),mc:distribution(selected,ec,cfg,random)});
};`;
const worker=new Worker(URL.createObjectURL(new Blob([workerCode],{type:'text/javascript'})));
let ticket=0,timer;
function run(selected,ec,cfg){
 clearTimeout(timer);
 const id=++ticket;
 el('report').hidden=true;
 set('wait',selected.length?'Считаем все пути цены…':'Нет вложений, поэтому NPV на каждом пути равна нулю.');
 if(selected.length)timer=setTimeout(()=>worker.postMessage({id,selected,ec,cfg,macro:data.macro}),120);
}
worker.onmessage=({data:{id,exact,mc}})=>{
 if(id!==ticket)return;
 el('report').hidden=false;
 set('wait','');
 const dollars=x=>money(x*100);
 const rows=[['Средняя NPV',... [exact,mc].map(s=>dollars(s.mean))],
   ...[5,50,95].map((p,i)=>[p+'%',[exact,mc].map(s=>dollars(s.quantiles[i]))].flat()),
   ['Дольше срока',pct(exact.late.p),pct(mc.late.p)],['Выше убытка',pct(exact.excess.p),pct(mc.excess.p)]];
 set('compare',table(['Показатель','59 049 путей','2 000 проб'],rows));
 const v=exact.values,lo=Math.floor(v[0]/100)*100,hi=Math.max(lo+100,Math.ceil(v.at(-1)/100)*100);
 const freq=histogram(v,lo,hi,16),span=hi-lo;
 const moneyTick=(i,w,tick)=>tick(i/2,num((lo+span*i/2)/1000,2));
 const ticks=(tick,w)=>Array.from({length:3},(_,i)=>moneyTick(i,w,tick)).join('');
 graph('hist','Доля всех путей','NPV, тыс. $',0,1,({x,y,tick,w})=>ticks(tick,w)+freq.map((p,i)=>rect(x(i/16),y(p),(x(1)-x(0))/16-1,y(0)-y(p),green)).join(''));
 set('histNote','В середине распределения лежат 90% результатов от '+dollars(exact.quantiles[0])+' до '+dollars(exact.quantiles[2])+'.');
 graph('curve','Доля путей с NPV ≥ X','Порог X, тыс. $',0,1,({x,y,tick,w})=>{
   let d='M'+x(0)+' '+y(1);
   for(let j=1;j<=300;j++)d+='H'+x(j/300)+'V'+y(survival(v,lo+span*j/300));
   return ticks(tick,w)+path(d,blue);
 });
 const target=lo<80000&&hi>80000?80000:Math.round(exact.mean);
 set('curveNote','NPV достигает '+dollars(target)+' или больше в '+pct(survival(v,target))+' путей.');
 const events=['late','excess'];
 const ceiling=Math.max(0.25,Math.ceil(Math.max(...events.map(k=>Math.max(mc[k].ci[1],exact[k].p)))*400)/4);
 graph('events','Доля нарушений, %','Вид ограничения',0,ceiling,({x,y,tick})=>events.map((k,i)=>{
   const [low,high]=mc[k].ci,cx=x(.25+i/2),cy=y(mc[k].p*100);
   return tick(.25+i/2,['Срок','Убыток'][i])+line(cx,y(low*100),cx,y(high*100),blue,3)+
    [low,high].map(q=>line(cx-7,y(q*100),cx+7,y(q*100),blue,2)).join('')+
    dot(cx,cy,blue,4)+dot(cx-15,y(exact[k].p*100),green)+label(cx,cy+(mc[k].p*100>ceiling*.8?24:-16),pct(mc[k].p));
 }).join(''),x=>num(x,3),4,235);
 el('events').insertAdjacentHTML('beforeend','<small>Зелёный — полный расчёт, синий — 2 000 проб. Отрезки показывают 95%-е доверительные интервалы для выборки.</small><p>'+events.map((k,i)=>['Срок','Убыток'][i]+' — '+mc[k].ci.map(pct).join(' … ')).join('. ')+'.</p>');
 set('eventNote','В выборке срок нарушен '+mc.late.hits+' раз, лимит убытка — '+mc.excess.hits+' раз из 2 000, и даже ноль нарушений не гарантирует безопасность.');
};
function methods(){
 const rows=data.bench;
 const mean=(name,key)=>rows.reduce((s,x)=>s+x.records.find(r=>r.name===name)[key],0)/rows.length;
 const ws=[1,2,4,8,16,32];
 const cards=[['hvRatio','Доля объёма HV/HV*'],['igd','Расстояние IGD'],['ms','Время, мс']];
 set('widths',cards.map(([key,title])=>'<figure><h3>'+title+'</h3><div id="g'+key+'"></div><figcaption id="f'+key+'"></figcaption></figure>').join(''));
 for(const [k,title] of cards){
   const series=ws.map(w=>mean('W'+w,k)),ref=mean('exact',k);
   graph('g'+k,title,'Ширина луча W',0,k==='ms'?Math.ceil(Math.max(ref,...series)*100+1)/100:1,({x,y,tick})=>
    line(x(0),y(ref),x(1),y(ref),red,2)+path(series.map((v,i)=>(i?'L':'M')+x(i/5)+' '+y(v)).join(' '))+
    series.map((v,i)=>tick(i/5,ws[i])+dot(x(i/5),y(v),green,4)).join(''),v=>num(v,3));
   set('f'+k,'При W = 8 получаем '+num(series[3],4)+', у точной динамики (красная линия) — '+num(ref,4)+'.');
 }
 const times=data.synthetic;
 const sizes=[...new Set(times.map(r=>r.n))];
 const stats=(n,key)=>{
   const a=times.filter(r=>r.n===n).map(r=>r[key]).sort((a,b)=>a-b);
   const [q,m,u]=[.25,.5,.75].map(t=>a[Math.floor(t*(a.length-1))]);
   const range=1.5*(u-q),inside=a.filter(v=>v>=q-range&&v<=u+range);
   return [inside[0],q,m,u,inside.at(-1),a.filter(v=>!inside.includes(v))];
 };
 const values=times.flatMap(r=>[r.knapsack,r.exhaustive]);
 const l=Math.floor(Math.log10(Math.min(...values))),h=Math.ceil(Math.log10(Math.max(...values)));
 graph('boxes','Время, мс · лог. шкала','Число мер',l,h,({x,y,tick,w})=>{
   const yy=v=>y(Math.log10(v)),dx=Math.min(10,(x(1)-x(0))/sizes.length*.21);
   return sizes.map((n,i)=>{
     const f=(i+.5)/sizes.length;
     return (w>500||i%2===0?tick(f,n):'')+['exhaustive','knapsack'].map((key,j)=>{
       const [a,b,m,d,e,out]=stats(n,key),cx=x(f)+(j?dx:-dx),color=j?green:blue;
       return line(cx,yy(a),cx,yy(e),color,2)+rect(cx-dx*.8,yy(d),dx*1.6,Math.max(1,yy(b)-yy(d)),color)+
        line(cx-dx,yy(m),cx+dx,yy(m),'#132941',2)+out.map(v=>dot(cx,yy(v),color,2)).join('');
     }).join('');
   }).join('');
 },v=>num(10**v,5),h-l,380);
 const tableRows=sizes.map(n=>[n,...['exhaustive','knapsack'].map(k=>num(stats(n,k)[2],6))]);
 set('times',table(['Мер','Перебор, мс','Динамика, мс'],tableRows));
 const wins=sizes.filter(n=>stats(n,'knapsack')[2]<stats(n,'exhaustive')[2]);
 const near=sizes.filter(n=>Math.abs(stats(n,'knapsack')[2]/stats(n,'exhaustive')[2]-1)<.05);
 set('boxNote',wins.length&&wins.length<sizes.length?'По медиане динамика быстрее при таком числе мер: '+wins.join(', ')+(near.length?', но при '+near.join(', ')+' разница меньше 5%.':'.'):'Пересечения на этих размерах нет.');
 const g=data.example;
 set('greedy','<h3>Почему не брать сначала самую выгодную работу?</h3><p>WM0121, 15 000 $, срок 24 месяца, допустимый убыток 8 000 $. Жадный метод покупает по убыванию NPV на доллар. После 07 и 09 не хватает денег на датчики 06.</p>'+table(['Метод','Меры','NPV'],[['Жадный',names(g.greedy),money(g.greedy.value)],['Точный',names(g.best),money(g.best.value)]])+'<p>Перебор других комбинаций увеличивает NPV на '+pct(g.best.value/g.greedy.value-1)+'.</p>');
}
el('methods').ontoggle=()=>{if(el('methods').open)methods()};
for(const node of document.querySelectorAll('input,select'))node.oninput=render;
el('reset').onclick=()=>{
 for(const node of document.querySelectorAll('input'))node.value=node.defaultValue;
 for(const node of document.querySelectorAll('select'))node.selectedIndex=0;
 el('scenario').value='base';el('more').open=el('conditions').open=el('methods').open=false;
 render();window.scrollTo(0,0);
};
let lastWidth=innerWidth;
window.onresize=()=>{if(lastWidth!==innerWidth){lastWidth=innerWidth;render()}};
render();
