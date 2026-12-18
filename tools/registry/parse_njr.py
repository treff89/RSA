"""NJR (UK) shoulder report: Table 3.S10, KM cumulative revision by brand construct (elective, >250 implantations).
usage: python -I parse_njr.py 'NJR 23rd Annual Report 2026_Shoulders.pdf' njr.json   (needs pymupdf)"""
import sys, json, re, pymupdf
d = pymupdf.open(sys.argv[1])
recs = []
for pn in range(len(d)):
    t = d[pn].get_text()
    if 'Shoulder construct' not in t or not re.search(r'1 year', t): continue
    for tb in d[pn].find_tables().tables:
        rows = tb.extract()
        name = next((r for r in rows if 'Shoulder construct' in str(r[0])), None)
        if not name: continue
        nrow = next(r for r in rows if (r[0] or '').strip() == 'N')
        cls = next(r for r in rows if (r[0] or '').strip() in ('Elective', 'Acute trauma'))
        yrs = {int(m.group(1)): r for r in rows for m in [re.match(r'^(\d+) years?$', (r[1] or '').strip())] if m}
        cur = None
        for j in range(2, len(name)):
            if cls[j]: cur = cls[j]
            if not name[j]: continue
            cpr = {}
            for y, r in sorted(yrs.items()):
                v = (r[j] or '').strip()
                m = re.match(r'^([\d.]+)\s*\(([\d.]+)-([\d.]+)\)$', v)
                if m: cpr[y] = [float(m.group(1)), float(m.group(2)), float(m.group(3))]
                elif v == '0': cpr[y] = [0.0, 0.0, 0.0]
            recs.append({'cls': cur, 'name': ' '.join(name[j].split()), 'n': int(nrow[j].replace(',', '')), 'cpr': cpr, 'page': pn + 1})
json.dump(recs, open(sys.argv[2], 'w'), indent=1)
print(len(recs), 'constructs')
