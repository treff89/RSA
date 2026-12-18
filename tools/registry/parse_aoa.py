"""Extract AOANJRR shoulder prosthesis-level CPR tables. usage: aoa_parse.py report.pdf out.json"""
import sys, json, re, pymupdf
d = pymupdf.open(sys.argv[1])
NUM = re.compile(r'^\d[\d,]*$')
CPR = re.compile(r'^\s*(\d+\.\d)\s*\((\d+\.\d),\s*(\d+\.\d)\)\s*$')
out = []
for pn in range(len(d)):
    page = d[pn]; text = page.get_text()
    m = re.search(r'(Table [A-Z]+\d+)\s*\n?\s*(Cumulative Percent Revision of Primary[^\n]*\n[^\n]*)', text)
    if not m or 'N \nRevised' not in text.replace('Revised \n', 'Revised \n'): pass
    if not m: continue
    title = ' '.join(m.group(2).split())
    if not re.search(r'Prosthesis|Humeral Head \(|by Humeral Stem|by Glenoid Component|Stem and Head|Combination|Humeral Head and|Humeral Head Material|Fracture Stem', title): continue
    try: tabs = page.find_tables()
    except Exception: continue
    for tb in tabs.tables:
        rows = tb.extract()
        years = None
        for r in rows:
            ys = [c for c in r if c and re.match(r'^\d+ Yrs?$', c.strip())]
            if len(ys) >= 2: years = [int(c.split()[0]) for c in r if c and re.match(r'^\d+ Yrs?$', c.strip())]; ycols = [i for i, c in enumerate(r) if c and re.match(r'^\d+ Yrs?$', c.strip())]; break
        if not years: continue
        ncols = None
        # name columns = before the first numeric column of data rows
        data = []
        frag = []   # pending name fragments
        last = None
        for r in rows:
            cells = [(c or '').strip() for c in r]
            numi = [i for i, c in enumerate(cells) if NUM.match(c)]
            if len(numi) >= 2 and not any(re.match(r'^\d+ Yrs?$', c) for c in cells):
                ni = numi[0]
                names = cells[:ni]
                cpr = {}
                vals = []
                for c in cells[numi[1] + 1:]:
                    vals += [m3 for m3 in re.findall(r'(\d+\.\d)\s*\((\d+\.\d),\s*(\d+\.\d)\)', c)]
                for y, mm in zip(years, vals): cpr[y] = [float(v) for v in mm]
                row = {'names': names, 'nrev': int(cells[ni].replace(',', '')), 'n': int(cells[numi[1]].replace(',', '')), 'cpr': cpr, 'frag_before': frag}
                frag = []
                data.append(row); last = row
            else:
                txt = [c for c in cells[:3]]
                if any(txt) and not any(k in ' '.join(cells) for k in ('Yr', 'Revised', 'Total', 'Stem', 'Glenoid', 'Humeral', 'Component', 'Head')) or (any(txt) and last is None and False):
                    frag.append(cells)
                    if last is not None: last.setdefault('frag_after', []).append(cells)
        # resolve names: column k of a data row that is None/'' -> fragments
        for i, row in enumerate(data):
            res = []
            for k, nm in enumerate(row['names']):
                if nm: res.append(nm); continue
                parts = [f[k] for f in row['frag_before'] if k < len(f) and f[k]]
                # fragments after belong to this row only until the next data row
                parts += [f[k] for f in row.get('frag_after', []) if k < len(f) and f[k] and f not in (data[i + 1]['frag_before'] if i + 1 < len(data) else [])]
                res.append(' '.join(parts) if parts else None)
            row['names'] = res
        # continuation: empty first name = same as the row above
        prev = None
        for row in data:
            if prev and (row['names'][0] in (None, '')): row['names'][0] = prev
            prev = row['names'][0]
            row.pop('frag_before', None); row.pop('frag_after', None)
        if data: out.append({'page': pn + 1, 'table': m.group(1), 'title': title, 'years': years, 'rows': data})
json.dump(out, open(sys.argv[2], 'w'), indent=1)
for t in out: print(t['page'], t['table'], t['title'][:110], len(t['rows']))
