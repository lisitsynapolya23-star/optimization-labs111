"""Время построения фронта на одних и тех же 18 задачах."""
from pathlib import Path
import json
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

root=Path(__file__).resolve().parents[1]
runs=json.loads((root/'results/times.json').read_text())['rows']
fig,ax=plt.subplots(figsize=(8,4))
ax.boxplot([[r[k] for r in runs] for k in ('full','dp')],
           medianprops={'color':'#b44120','linewidth':3}, widths=.45)
ax.set_xticks([1,2],['Без отсечения','Динамика'])
ax.set_ylabel('Время, мс',fontsize=16)
ax.tick_params(labelsize=15)
ax.set_ylim(bottom=0)
ax.grid(axis='y',alpha=.25)
fig.tight_layout()
(root/'figures').mkdir(exist_ok=True)
fig.savefig(root/'figures/runtime.png',dpi=150)
