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
labels=['Перебор','Рюкзак','DP','W=2','W=8']
idx=[0,1,2,4,6]
fig,axes=plt.subplots(1,2,figsize=(12,4))
axes[0].boxplot(times[:,idx],showfliers=True,medianprops={'color':orange,'linewidth':2})
axes[0].set(xticks=range(1,6),xticklabels=labels,yscale='log',ylabel='мс, логарифмическая шкала',title='Разброс по 18 задачам')
axes[1].bar(labels,times[:,idx].mean(0),color=[blue,blue,green,green,green])
axes[1].set(title='Среднее время решения',ylabel='мс')
save('runtime')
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
names=['Оптимистичный','Базовый','Пессимистичный']
colors=[green,blue,orange]
fig,axes=plt.subplots(1,2,figsize=(12,4.6))
for i,(k,sc) in enumerate(data['simulation'].items()):
    axes[0].hist(np.array(sc['base']['values'])/1000,bins=23,alpha=.55,color=colors[i],label=k)
    rates=[s['probability']*100 for s in sc.values()]
    bounds=np.array([s['probabilityCI'] for s in sc.values()]).T*100
    axes[1].bar(np.arange(3)+.25*(i-1),rates,.24,color=colors[i],label=k,
                yerr=[rates-bounds[0],bounds[1]-rates],capsize=3)
axes[0].set(title='Базовый сценарий',xlabel='NPV, тыс. $',ylabel='Число реализаций')
axes[0].legend()
axes[1].set(title='Потери свыше 8 тыс. $, 95% ДИ',ylabel='Вероятность, %',xticks=range(3),xticklabels=names)
save('monte-carlo')
fig,axes=plt.subplots(1,2,figsize=(12,4.5))
for k,sc in data['simulation'].items():
    axes[0].plot(names,[s['plan']['value']/100000 for s in sc.values()],'o-',label=k)
axes[0].set(title='Ожидаемая NPV выбранных наборов',ylabel='тыс. $')
axes[0].legend()
plans=list(data['simulation']['WM0121'].values())
axes[1].bar(names,[s['plan']['risk']/100000 for s in plans],color=colors)
axes[1].axhline(8,ls='--',color=blue)
axes[1].set(title='WM0121. Ожидаемые потери',ylabel='тыс. $')
save('scenarios')
