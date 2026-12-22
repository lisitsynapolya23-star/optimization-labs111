"""Графики строятся только по сохранённому запуску из results.json."""
from pathlib import Path
import json
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np

root=Path(__file__).resolve().parents[1]
r=json.loads((root/'results/results.json').read_text())
out=root/'figures'
out.mkdir(exist_ok=True)
green,blue,orange='#006b5b','#366797','#ad4321'
plt.rcParams.update({'font.size':13,'axes.spines.top':False,'axes.spines.right':False,
                     'axes.axisbelow':True,'axes.titleweight':'bold','axes.titlepad':14})
def save(name):
    plt.tight_layout(pad=1.3)
    plt.savefig(out/(name+'.png'),dpi=160)
    plt.close()

base=next(s for s in r['series'] if s['id']=='WM0121' and s['scenario']=='base'
          and s['k']==1 and s['budget']==20000 and s['months']==24)
fig,ax=plt.subplots(figsize=(8,5))
for p in base['front']:
    x,y=p['loss']/100000,p['value']/100000
    name=' + '.join(i[-2:] for i in p['ids']) or '∅'
    ax.scatter(x,y,s=85,color=orange if x>8 else green)
    ax.annotate(f"{name} · {p['time']} мес.",(x,y),xytext=(-8 if x>8 else 9,5),
                textcoords='offset points',ha='right' if x>8 else 'left',fontsize=13)
ax.set(xlabel='Убыток при одном отказе, тыс. $',ylabel='NPV за 5 лет, тыс. $',xlim=(-1,21),ylim=(-5,130))
ax.grid(alpha=.21)
save('pareto')

records=[x['records'] for x in r['bench']]
def matrix(key):
    return np.array([[m.get(key,np.nan) for m in row] for row in records])
ms=matrix('ms')
groups=[([0,1],['Перебор','ДП по бюджету'],'Одна цель · без луча'),([2,4,6],['Точная ДП','Луч 2','Луч 8'],'Три цели · фронт Парето')]
for bars in [False,True]:
    fig,axes=plt.subplots(1,2,figsize=(11,4.4))
    for ax,(ix,names,title) in zip(axes,groups):
        if bars:
            ax.bar(names,ms[:,ix].mean(0),color=[green,blue,orange][:len(ix)])
        else:
            ax.boxplot(ms[:,ix],medianprops={'color':orange,'linewidth':2.5})
            ax.set_xticks(range(1,len(ix)+1),names)
            if ix[0]==0: ax.set_yscale('log')
        ax.set_title(title)
        ax.set_ylabel('Время, мс'+(' · лог. шкала' if not bars and ix[0]==0 else ''))
        ax.grid(axis='y',alpha=.2)
    save('means' if bars else 'runtime')

fig,axes=plt.subplots(1,3,figsize=(13,4))
for ax,key,title in zip(axes,['hvRatio','igd','ms'],['HV / HV* ↑','IGD ↓','Время, мс']):
    values=matrix(key)[:,3:].mean(0)
    ax.plot(range(6),values,'o-',color=green,lw=2,label='Луч')
    ax.axhline(matrix(key)[:,2].mean(),ls='--',color=orange,label='Точная ДП')
    ax.set_xticks(range(6),[1,2,4,8,16,32])
    ax.set(title=title,xlabel='Ширина луча W',ylim=(-max(values)*.04,None))
    ax.grid(alpha=.2)
axes[1].legend(frameon=False)
save('width')

wm=[s for s in r['study'] if s['id']=='WM0121']
fig,axes=plt.subplots(1,2,figsize=(12,4.5))
for ax,study in zip(axes,wm):
    v=[s['best']['value']/100000 for s in study['results']]
    ax.plot(range(3),v,'o-',lw=2.5,color=green)
    for i,s in enumerate(study['results']):
        name='+'.join(code[-2:] for code in s['best']['ids'])
        ax.annotate(name,(i,v[i]),xytext=(0,10),textcoords='offset points',ha='center')
    ax.set_xticks(range(3),['−7,19%','База','+7,29%'])
    ax.set(title=f"Окупаемость до {study['months']} мес.",xlabel='Изменение реального тарифа',
           ylabel='NPV, тыс. $',ylim=(0,110),xlim=(-.48,2.48))
    ax.grid(axis='y',alpha=.2)
save('scenarios')

short,long,strict=[s for s in r['simulation'] if s['id']=='WM0121']
exact=long['exact']
fig,axes=plt.subplots(1,2,figsize=(12,4.35))
bins=np.linspace(np.floor(exact['min']),np.ceil(exact['max']),17)/1000
axes[0].bar(bins[:-1],exact['histogram'],width=np.diff(bins),align='edge',color=green,edgecolor='white')
axes[0].set(title='Где сосредоточена выгода?',xlabel='NPV, тыс. $',ylabel='Доля путей',ylim=(0,1))
x,y=np.array(exact['curve']).T
axes[1].step(x/1000,y,where='post',color=blue,lw=2.5)
axes[1].scatter([80],[exact['atLeast80000']],color=orange,s=60,zorder=3)
axes[1].set(title='Как часто NPV не ниже порога?',xlabel='Порог, тыс. $',ylabel='Доля путей',ylim=(0,1))
for ax in axes: ax.grid(axis='y',alpha=.2)
save('distribution')

fig,ax=plt.subplots(figsize=(11,4.1))
for i,(entry,key) in enumerate([(long,'excess'),(strict,'excess'),(short,'late')]):
    event=entry[key]
    p=event['p']*100
    lo,hi=np.array(event['ci'])*100
    truth=entry['exact'][key]['p']*100
    ax.errorbar(p,i+.11,xerr=[[max(0,p-lo)],[max(0,hi-p)]],fmt='o',color=blue,capsize=5)
    ax.scatter(truth,i-.11,marker='D',color=green)
    ax.text(hi+.25,i+.11,f'{p:.2f}%',va='center',color=blue)
    ax.text(truth+.25,i-.11,f'{truth:.2f}%',va='center',color=green)
ax.set_yticks(range(3),['Убыток > 8 000 $ при 1 отказе','Убыток > 0 $ при 2 отказах','Срок > 10 мес. для 07 + 09'])
ax.set(xlim=(-.35,16.5),ylim=(-.5,2.5),xlabel='Доля нарушений, %')
ax.grid(axis='x',alpha=.25)
save('probabilities')

# Синтетика изолирована от аудитов IAC.
syn=json.loads((root/'results/synthetic/times.json').read_text())['rows']
sizes=sorted({x['n'] for x in syn})
fig,ax=plt.subplots(figsize=(11.4,4.1))
for offset,k,c,desc in [(-.19,'exhaustive',blue,'Перебор'),(.19,'knapsack',green,'ДП по бюджету')]:
    vals=[[x[k] for x in syn if x['n']==n] for n in sizes]
    parts=ax.boxplot(vals,positions=np.arange(len(sizes))+offset,widths=.32,patch_artist=True,
        boxprops={'facecolor':c,'edgecolor':c},medianprops={'color':'#f0aa44','linewidth':2},
        flierprops={'markersize':3,'markeredgecolor':c})
    parts['boxes'][0].set_label(desc)
ax.legend(frameon=False,ncol=2,loc='upper left')
ax.set(yscale='log',xlabel='Число мер',ylabel='Время, мс · лог. шкала')
ax.set_xticks(range(len(sizes)),sizes)
ax.grid(axis='y',alpha=.2)
(out/'synthetic').mkdir(exist_ok=True)
save('synthetic/runtime')
