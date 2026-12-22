"""Run from project after node src/project.mjs."""
import json
from pathlib import Path
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

data=json.loads(Path('results/results.json').read_text())
green,blue,orange='#007568','#346389','#bd572d'
plt.rcParams.update({'font.size':11,'axes.spines.top':False,'axes.spines.right':False,
                     'axes.titleweight':'bold','axes.titlepad':13,'axes.axisbelow':True})
def save(name):
    plt.tight_layout(pad=1.6)
    plt.savefig('figures/'+name+'.png',dpi=150)
    plt.close()

fig,ax=plt.subplots(figsize=(8,5))
case=next(r for r in data['series'] if r['id']=='WM0121' and r['B']==40)
for p in case['front']:
    x,y=p['risk']/100000,p['value']/100000
    label='+'.join(code[-2:] for code in p['ids'])
    ax.scatter(x,y,s=65,color=orange if x>8 else green)
    if label in ['02','05+07','07','07+09']:
        ax.annotate(f"{label} ({p['time']} мес.)",(x,y),
                    xytext=(-85 if label=='02' else -45,10 if label!='05+07' else -20),
                    textcoords='offset points')
ax.axvline(8,ls='--',color=blue)
ax.set(xlabel='Ожидаемые потери, тыс. $',ylabel='Ожидаемая NPV, тыс. $',
       xlim=(-.4,11),ylim=(-2,54),title='WM0121 при бюджете 20 000 $')
ax.grid(alpha=.22)
save('pareto')

runs=data['series']
def matrix(key):
    return np.array([[m.get(key,np.nan) for m in r['rows']] for r in runs])
times=matrix('ms')
labels=['Перебор','Динамика','Точная ДП','Луч 2','Луч 8']
idx=[0,1,2,4,6]
fig,axes=plt.subplots(1,2,figsize=(11,3.8))
for ax,cols,title in zip(axes,([0,1],[2,4,6]),('Максимум NPV','Фронт Парето')):
    ax.boxplot(times[:,cols],showfliers=True,medianprops={'color':orange,'linewidth':3})
    ax.set(xticks=range(1,len(cols)+1),xticklabels=labels[:2] if len(cols)==2 else labels[2:],
           ylabel='Время, мс',title=title,ylim=(0,None))
    ax.grid(axis='y',alpha=.25)
save('runtime')
fig,axes=plt.subplots(1,2,figsize=(10,4))
for ax,cols,names in zip(axes,([0,1],[2,4,6]),(labels[:2],labels[2:])):
    ax.bar(names,times[:,cols].mean(0),color=green)
    ax.set(ylabel='Среднее время, мс')
save('means')
fig,axes=plt.subplots(1,3,figsize=(13,4))
for ax,key,title in zip(axes,['hvRatio','igd','ms'],['HV / HV*','IGD','Время, мс']):
    v=matrix(key)[:,3:].mean(0)
    ax.plot(range(6),v,'o-',color=green)
    ax.set(title=title,xlabel='Ширина луча W',xticks=range(6),xticklabels=[1,2,4,8,16,32])
    ax.ticklabel_format(axis='y',useOffset=False)
    ax.grid(alpha=.2)
save('width')
fig,axes=plt.subplots(1,2,figsize=(11,4))
for ax,key,title in zip(axes,['hvRatio','igd'],['Потеря гиперобъёма, %','IGD']):
    values=matrix(key)[:,3:].mean(0)
    ax.bar(['1','2','4','8','16','32'],100*(1-values) if key=='hvRatio' else values,color=green)
    ax.set(title=title,xlabel='Ширина луча W')
save('quality')
sc=data['simulation']['WM0121']
sample=sc['base']
values,freq=np.unique(sample['values'],return_counts=True)
fig,axes=plt.subplots(1,2,figsize=(11,4))
axes[0].bar([f'{v:,.0f}'.replace(',',' ') for v in values],freq/len(sample['values']),color=[orange,green,green,green])
axes[0].set(title='05 + 07 в базовом сценарии',xlabel='Итоговая NPV, $',ylabel='Доля испытаний',ylim=(0,1))
names=['Оптимистичный','Базовый','Пессимистичный']
axes[1].bar(names,[x['probability'] for x in sc.values()],color=blue)
axes[1].set(title='Потери свыше 8 000 $',ylabel='Доля испытаний',ylim=(0,1))
save('monte-carlo')
fig,axes=plt.subplots(1,2,figsize=(11,4))
for ax,key,title in zip(axes,['value','risk'],['Ожидаемая NPV, тыс. $','Средние потери, тыс. $']):
    plans=[x['plan'] for x in sc.values()]
    labels=[name+'\n'+' + '.join(i[-2:] for i in p['ids']) for name,p in zip(names,plans)]
    ax.bar(labels,[p[key]/100000 for p in plans],color=green)
    ax.set(title=title)
axes[1].axhline(8,ls='--',color=orange,label='Лимит 8 000 $')
axes[1].legend()
save('scenarios')
