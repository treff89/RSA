"""NZJR report: 'Revision Rate of Individual Shoulder Prostheses' (revisions per 100 component-years, by humeral prosthesis).
usage: python -I parse_nz.py 'NZJR 26 Year Report.pdf' nz.json   (needs pymupdf)"""
import sys, json, re, pymupdf
d = pymupdf.open(sys.argv[1])
recs, cls, on = [], None, False
for pn in range(len(d)):
    t = d[pn].get_text()
    if 'Revision Rate of Individual Shoulder Prostheses' in t: on = True
    if not on: continue
    if 'SHOULDER ARTHROPLASTY' not in t or 'Rate/100' not in t: break
    # section headings by their position on the page: a table takes the class of the last heading above it
    heads = []
    for label, c in (('Hemiarthroplasty', 'hemi'), ('Total shoulder', 'tsa'), ('Reverse shoulder', 'reverse')):
        for rect in d[pn].search_for(label): heads.append((rect.y0, c))
    tabs = [tb for tb in d[pn].find_tables().tables if len(tb.extract()) > 3]
    for tb in tabs:
        above = [h for h in heads if h[0] < tb.bbox[1]]
        if above: cls = max(above)[1]
        for r in tb.extract()[1:]:
            if not r[0] or not (r[1] or '').replace(',', '').isdigit(): continue
            recs.append({'cls': cls, 'name': ' '.join(r[0].split()), 'n': int(r[1].replace(',', '')), 'cy': float(r[2].replace(',', '')),
                         'nrev': int(r[3]), 'rate': float(r[4]), 'lo': float(r[5]), 'hi': float(r[6]), 'page': pn + 1})
json.dump(recs, open(sys.argv[2], 'w'), indent=1)
print(len(recs), 'prostheses')
