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
groups=[([0,1],['Перебор','ДП бюджета'],'Максимум NPV'),([2,4,6],['Точная ДП','W = 2','W = 8'],'Фронт Парето')]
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
fig,ax=plt.subplots(figsize=(8,4.4))
ax.hist(np.array(long['values'])/1000,bins=32,color=green,edgecolor='white')
for q in long['quantiles']:
    ax.axvline(q/1000,color=orange,ls='--')
ax.set(xlabel='NPV набора 05 + 07 + 09, тыс. $',ylabel='Число испытаний')
save('distribution')

fig,ax=plt.subplots(figsize=(9,4))
for i,event in enumerate([long['excess'],strict['excess'],short['late']]):
    p=event['p']*100
    lo,hi=np.array(event['ci'])*100
    ax.errorbar(p,i,xerr=[[max(0,p-lo)],[max(0,hi-p)]],fmt='o',color=green,capsize=6)
    ax.text(hi+.25,i,f'{p:.2f}%',va='center')
ax.set_yticks(range(3),['Убыток > 8 000 $ при 1 отказе','Убыток > 0 $ при 2 отказах','Срок > 10 мес. для 07 + 09'])
ax.set(xlim=(-.2,16),ylim=(-.5,2.5),xlabel='Доля испытаний, % и 95%-й интервал Уилсона')
ax.grid(axis='x',alpha=.25)
save('probabilities')
