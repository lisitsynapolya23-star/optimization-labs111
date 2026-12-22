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


wm=[s for s in r['series'] if s['id']=='WM0121' and s['limit']==6000]
base=next(s for s in wm if s['scenario']=='base' and s['months']==24)
fig,ax=plt.subplots(figsize=(9,4.7))
for s in base['front']:
    x,y=s['risk']/1e5,s['value']/1e5
    label='+'.join(k[-2:] for k in s['ids'])
    ax.scatter(x,y,color=orange if x>6 else green,s=48)
    if label in ['02','05+07+09','07','08']:
        ax.annotate(f"{label} · {s['time']} мес.",(x,y),xytext=(-8,6) if x>4 else (8,-4),
                    ha='right' if x>4 else 'left',textcoords='offset points')
ax.set(xlabel='Тарифный риск, тыс. $',ylabel='Ожидаемая NPV, тыс. $',ylim=(-6,128))
ax.grid(alpha=.21)
save('pareto')
fig,ax=plt.subplots(figsize=(9,4.6))
f=base['front']
limits=sorted({0,800000,*[s['risk'] for s in f]})
ax.step(np.array(limits)/1e5,[next(s['value']/1e5 for s in f if s['risk']<=l) for l in limits],where='post',color=green,lw=3)
for l in [6,8]:
    ax.scatter(l,next(s['value']/1e5 for s in f if s['risk']<=l*1e5),s=90,color=orange,zorder=3)
ax.set(xlabel='Допустимый риск, тыс. $',ylabel='Лучшая NPV, тыс. $')
ax.grid(alpha=.2)
save('limits')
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
    values=matrix(key)[:,9:].mean(0)
    ax.plot(range(6),values,'o-',color=green,lw=2,label='По диапазонам')
    ax.axhline(matrix(key)[:,2].mean(),ls='--',color=orange,label='Точная ДП')
    ax.set_xticks(range(6),[1,2,4,8,16,32])
    ax.set(title=title,xlabel='Ширина луча W',ylim=(0,1.05) if key=='hvRatio' else (0,None))
    ax.grid(alpha=.2)
axes[1].legend(frameon=False)
save('width')


fig,ax=plt.subplots(figsize=(9,4.5))
for m,c in [(24,green),(10,orange)]:
    group=[s['best'] for s in wm if s['months']==m]
    y=[s['value']/1e5 for s in group]
    ax.plot(range(3),y,'o-',color=c,label=str(m)+' мес.',lw=3)
    for i,s in enumerate(group):
        ax.annotate('+'.join(x[-2:] for x in s['ids']),(i,y[i]),xytext=(0,9),ha='center',textcoords='offset points')
ax.set_xticks(range(3),['−7,19%','База','+7,29%'])
ax.set(xlim=(-.28,2.28),ylim=(0,108),ylabel='Ожидаемая NPV, тыс. $')
ax.legend(frameon=False,ncol=2,loc='lower right')
ax.grid(alpha=.2)
save('scenarios')
mc=next(s for s in r['simulation'] if s['id']=='WM0121' and s['limit']==6000)
v=np.array(mc['values'])/1000
fig,ax=plt.subplots(figsize=(9,4.5))
ax.hist(v,28,color=green,edgecolor='white')
ax.axvline(mc['fixed']['value']/1e5-6,color=orange,lw=3,label='Недобор 6 тыс. $')
ax.set(xlabel='NPV, тыс. $',ylabel='Число проб')
ax.legend(frameon=False)
save('distribution')
fig,ax=plt.subplots(figsize=(9,4.5))
x=np.linspace(0,12,151)
for s in r['simulation']:
    if s['id']!='WM0121':continue
    shortfall=s['fixed']['value']/1e5-np.array(s['values'])/1000
    ax.plot(x,[np.mean(shortfall>z) for z in x],lw=3,label='+'.join(k[-2:] for k in s['fixed']['ids']))
ax.set(ylim=(0,1),xlabel='Порог недобора, тыс. $',ylabel='Доля проб выше порога')
ax.legend(frameon=False)
ax.grid(alpha=.2)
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
