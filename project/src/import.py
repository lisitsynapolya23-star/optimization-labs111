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
counts = [[0, 0] for _ in range(3)]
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
        bucket = int(months > 12) + int(months > 24)
        if 2010 <= r[25] <= 2017 and r[5] in ('N','I'):
            counts[bucket][int(r[5]=='N')] += 1
        if 2018 <= r[25] <= 2022 and 100 <= r[6] <= 30000 and months <= 60:
            arc[r[0]] = f"{r[4]:.4f}"
            electric[r[0]] = sum(r[j] or 0 for j in (10,14,18,22) if r[j-3]=="EC")
            groups[r[1]].append(dict(id=r[0], cost=round(r[6]), saving=saving,
                time=months, year=int(r[25]), bucket=bucket, row=f'{tab}!{i+1}'))
    book.unload_sheet(tab)

cases = {}
for key in sorted(groups, key=lambda x:(-len(groups[x]),x))[:3]:
    projects = groups[key][:12]
    for p in projects:
        yes,no = counts[p['bucket']]
        q = (no+1)/(yes+no+2)
        p['risk'] = round(q*p['cost'],2)
        p['npv'] = round((1-q)*p['saving']*sum(1.05**(-y) for y in range(1,6))-p['cost'],2)
    cases[key] = projects
print(counts,[(k,len(v)) for k,v in cases.items()])
Path('data/iac.json').write_text(json.dumps(dict(counts=counts,cases=cases),indent=2)+'\n')

Path('data/electric.json').write_text(json.dumps({p['id']:electric[p['id']] for rows in cases.values() for p in rows},indent=2)+'\n')

Path('data/arc.json').write_text(json.dumps({p['id']:arc[p['id']] for rows in cases.values() for p in rows},indent=2)+'\n')
