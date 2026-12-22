"""Extract from the OEDI 2023 workbook. Usage: python src/import.py path.xls"""
import sys, json, math, zipfile
from collections import defaultdict
from pathlib import Path
import xlrd

if zipfile.is_zipfile(sys.argv[1]):
    with zipfile.ZipFile(sys.argv[1]) as z:
        book=xlrd.open_workbook(file_contents=z.read('IAC_Database_20231120.xls'),on_demand=True)
else:
    book=xlrd.open_workbook(sys.argv[1], on_demand=True)
electric, arc = {}, {}

groups = defaultdict(list)
for tab in book.sheet_names():
    if not tab.startswith('RECC'):
        continue
    sheet = book.sheet_by_name(tab)
    for i in range(1, sheet.nrows):
        r = sheet.row_values(i)
        if not all(isinstance(r[j], float) and r[j] > 0 for j in (6, 25)):
            continue
        saving = sum(r[j] or 0 for j in (10, 14, 18, 22))
        if saving <= 0:
            continue
        months = math.ceil(12*r[6]/saving)
        if 2018 <= r[25] <= 2022 and 100 <= r[6] <= 30000 and months <= 60:
            arc[r[0]] = f"{r[4]:.4f}"
            electric[r[0]] = sum(r[j] or 0 for j in (10,14,18,22) if r[j-3]=="EC")
            groups[r[1]].append(dict(id=r[0], cost=round(r[6]), saving=saving,
                time=months, year=int(r[25]), row=f'{tab}!{i+1}'))
    book.unload_sheet(tab)

cases = {}
for key in sorted(groups, key=lambda x:(-len(groups[x]),x))[:3]:
    projects = groups[key][:12]
    cases[key] = projects
print([(k,len(v)) for k,v in cases.items()])
Path('data/iac.json').write_text(json.dumps(dict(cases=cases),indent=2)+'\n')

Path('data/electric.json').write_text(json.dumps({p['id']:electric[p['id']] for rows in cases.values() for p in rows},indent=2)+'\n')

Path('data/arc.json').write_text(json.dumps({p['id']:arc[p['id']] for rows in cases.values() for p in rows},indent=2)+'\n')
