"""Из папки lab5-6 после node experiment.mjs запустите python boxplot.py."""
import json
from pathlib import Path
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

runs = json.loads(Path('results.json').read_text(encoding='utf-8'))['runs']
fig, axes = plt.subplots(1, 2, figsize=(10, 4))
for ax, n in zip(axes, (10, 26)):
    times = [[r['ms'] for r in runs if r['n'] == n and r['method'] == method]
             for method in ('exact', 'beam2', 'beam8')]
    ax.boxplot(times, medianprops={'color': '#b44120', 'linewidth': 2})
    ax.set(xticks=[1, 2, 3], xticklabels=['Точная ДП', 'Луч 2', 'Луч 8'],
           title=f'{n} проектов, задач в серии — {len(times[0])}',
           ylim=(0, None), ylabel='Время, мс')
    ax.grid(axis='y', alpha=.2)
fig.tight_layout()
fig.savefig('synthetic-runtime.png', dpi=150)
