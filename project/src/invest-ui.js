const el=id=>document.getElementById(id);
const set=(id,html)=>el(id).innerHTML=html;
const num=(n,d=0)=>n.toLocaleString('ru-RU',{maximumFractionDigits:d});
const cash=(v,d=2)=>num(v/100,d)+' $';
const own=()=>el('plant').value==='own';
const code=x=>own()?x:x.slice(-2);
const names=s=>s.ids.map(code).join(' + ')||'Без вложений';
const row=(items,t='td')=>'<tr>'+items.map(x=>'<'+t+'>'+x+'</'+t+'>').join('')+'</tr>';
const table=(head,body)=>'<table>'+row(head,'th')+body.map(x=>row(x)).join('')+'</table>';
const summary=s=>[names(s),cash(s.cost),cash(s.value),cash(s.risk),s.time];
const settings=[['budget','Бюджет, $',20000,60000,500],['limit','Лимит риска, $',8000,20000,100],['months','Окупаемость, мес.',24,60,1]];
set('controls',settings.map(([k,label,v,max,step])=>
  '<label><span id="'+k+'Label">'+label+'</span><input type="number" min="0" step="'+(k==='months'?1:.01)+'" id="'+k+'" value="'+v+'"></label>'+
  '<input type="range" aria-label="'+label+'" id="'+k+'Range" min="0" value="'+v+'" step="'+step+'" max="'+max+'">').join(''));
const start=investments(data.iac.cases.WM0121,data);
el('csv').value=start.map(p=>[p.id.slice(-2),p.cost/100,p.value/100,p.risk/100,p.time].join(';')).join('\n');
function draw(front,best,cfg){
  const maxR=Math.max(100,...front.map(p=>p.risk)),maxV=Math.max(100,best.value,front[0].value);
  const x=p=>50+330*p.risk/maxR,y=p=>222-184*p.value/maxV;
  let svg='<svg viewBox="0 0 410 276"><text x="5" y="17">NPV, $</text>';
  for(const f of [0,.5,1]){
    const h=222-f*184;
    svg+='<path stroke="#dce8df" d="M50 '+h+'H380"/><text x="44" y="'+(h+5)+'" text-anchor="end">'+num(f*maxV/100)+'</text><text x="'+(50+330*f)+'" y="246" text-anchor="middle">'+num(f*maxR/100)+'</text>';
  }
  if(cfg.limit*100<maxR)svg+='<path stroke="#c4592e" stroke-dasharray="5 3" d="M'+x({risk:cfg.limit*100})+' 30v192"/>';
  front.forEach((s,i)=>svg+='<circle class="point" role="button" aria-label="'+names(s)+'" tabindex="0" data-i="'+i+'" cx="'+x(s)+'" cy="'+y(s)+'" r="5" fill="'+(s.risk>cfg.limit*100?'#899897':'#00796c')+'"/>');
  set('chart',svg+'<circle pointer-events="none" fill="none" stroke="#bb4a19" stroke-width="3" cx="'+x(best)+'" cy="'+y(best)+'" r="9"/><text x="216" y="272" text-anchor="middle">Риск, $</text></svg>');
  function show(p){set('tip','<b>'+names(p)+'</b> · '+p.time+' мес. · NPV '+cash(p.value)+' · риск '+cash(p.risk)+(p.risk>cfg.limit*100?' выше лимита':''));}
  show(best);
  el('chart').querySelectorAll('circle[data-i]').forEach(c=>{
    c.onfocus=c.onclick=c.onmouseenter=()=>show(front[c.dataset.i]);
  });
}
function display(){
  const custom=own(),rows=data.iac.cases[el('plant').value];
  el('custom').hidden=!custom;
  for(const k of ['more','test','tariff','check'])el(k).hidden=custom;
  el('monthsRange').setAttribute('aria-label',custom?'Завершение, мес.':'Окупаемость, мес.');
  set('monthsLabel',custom?'Завершение, мес.':'Окупаемость, мес.');
  const cfg={scenario:el('scenario').value};
  for(const k of ['budget','limit','months','rate','performance','overrun']){
    const input=el(k);
    if(!input.value||!input.validity.valid||+input.value>1e10)throw Error('Проверьте значения ограничений и ставки.');
    cfg[k]=+input.value;
    if(el(k+'Range'))el(k+'Range').value=input.value;
  }
  const ps=custom?parseProjects(el('csv').value):investments(rows,data,cfg);
  const front=portfolios(ps,cfg),best=pick(front,cfg.limit),selected=ps.filter(p=>best.ids.includes(p.id));
  const title=p=>code(p.id)+(custom?'':' · '+data.names[data.arc[p.id]]);
  const colors=['#dff59f','#72d8c0','#f1b870','#92cafa'];
  set('answer','<small>Выбранный портфель</small><h3>'+names(best)+'</h3><div class="stats">'+
    [['Ожидаемая NPV',cash(best.value)],['Риск',cash(best.risk)],['Срок',best.time+' мес.']].map(([a,b])=>'<span>'+a+'<b>'+b+'</b></span>').join('')+'</div>'+
    selected.map((p,i)=>'<div class="row"><span style="color:'+colors[i%4]+'">'+title(p)+'</span><b>'+cash(p.cost)+'</b></div>').join('')+
    '<div id="mix">'+selected.map((p,i)=>'<i style="background:'+colors[i%4]+';width:'+p.cost/cfg.budget+'%"></i>').join('')+'</div>Вложения '+cash(best.cost)+' · остаток '+cash(Math.round(cfg.budget*100)-best.cost)+
    '<small>'+(best.ids.length?'При равной выгоде выбираем меньший риск, затем меньший срок.':'В заданных пределах нет набора с положительной выгодой.')+'</small>');
  set('definition',custom?'Складываем введённые NPV и денежные риски. Проекты стартуют вместе, поэтому срок равен максимальному.':
    'Риск — разница между средней NPV и нижним 5-м процентилем при колебаниях тарифа. Это недобор выгоды в долларах. Срок — самая долгая окупаемость среди выбранных проектов. Сроков монтажа в данных нет.');
  draw(front,best,cfg);
  const variants=[['Сейчас',best],['Без лимита риска',front[0]],['Меньше риска',front.find(s=>s.risk<best.risk)],['Быстрее',front.find(s=>s.time<best.time&&s.risk<=cfg.limit*100)]];
  set('compare',table(['Условие','Набор','NPV, $','Риск, $','Мес.'],variants.filter(([,p])=>p).map(([k,p])=>[k,names(p),num(p.value/100,2),num(p.risk/100,2),p.time])));
  set('why',best===front[0]?'Лимит риска не уменьшает выгоду. Для этого набора нужен лимит от '+cash(best.risk)+'.':
    'До максимальной NPV не хватает '+cash(front[0].value-best.value)+'. Для неё нужен лимит риска от '+cash(front[0].risk)+'.');
  const head=['Набор','Затраты','NPV','Риск','Мес.'];
  set('count','Все варианты Парето до ограничения риска ('+front.length+')');
  set('all',table(head,front.map(summary)));
  set('inputs',table(['Проект',...head.slice(1)],ps.map(p=>[title(p),cash(p.cost),cash(p.value),cash(p.risk),isFinite(p.time)?p.time:'∞'])));
  if(custom)return;
  set('scenarioGrid',['low','base','high'].map((scenario,i)=>{
    const alt={...cfg,scenario},s=pick(portfolios(investments(rows,data,alt),alt),cfg.limit);
    return '<div class="'+(scenario===cfg.scenario?'active':'')+'">'+['Низкая','Базовая','Высокая'][i]+'<strong>'+names(s)+'</strong>NPV '+cash(s.value)+'<p>Риск '+cash(s.risk)+' · '+s.time+' мес.</p></div>';
  }).join(''));
  const factor=shocks(data.macro)[cfg.scenario];
  const stress=evaluate(prepare(rows,data.electric,{...cfg,factor}),best.ids,1).stress;
  set('stress',selected.length?'Отдельная проверка при неизменной стартовой цене. Если пропадёт самая крупная экономия, затраты сохранятся и NPV составит '+cash(stress)+'. Вероятность такого отказа неизвестна.':'Нет вложений и денежных потоков.');
  const g=factors(data.macro,cfg.rate);
  const flows=selected.map(p=>[rows.find(x=>x.id===p.id).saving-data.electric[p.id],data.electric[p.id]*factor,p.cost]);
  function below(v){
    let l=0,r=g.sorted.length;
    while(l<r){
      const m=(l+r)>>1;
      const val=flows.reduce((s,[a,b,c])=>s+Math.round(cfg.performance*(a*g.constant+b*g.sorted[m]))-c,0);
      if(val<v)l=m+1;else r=m;
    }
    return num(100*l/g.sorted.length,2)+'%';
  }
  set('prob','Среди 59 049 путей цены недобор больше '+cash(Math.round(cfg.limit*100))+' встречается в '+below(best.value-Math.round(cfg.limit*100))+' случаев. Доля отрицательной NPV — '+below(0)+'. Здесь меняется только цена электроэнергии.');
}
function update(){
  try{display();el('details').hidden=false;}
  catch(e){el('answer').textContent=e.message;el('details').hidden=true;}
}
el('conditions').oninput=e=>{
  if(e.target.type==='range')el(e.target.id.replace('Range','')).value=e.target.value;
  update();
};
el('reset').onclick=()=>{
  for(const x of el('conditions').querySelectorAll('input'))x.value=x.defaultValue;
  el('plant').value='WM0121';el('scenario').value='base';update();
};
update();
