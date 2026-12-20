"""Citations + verbatim quotes for the DOIs the Outcome guide uses (src/outcome/evidence.js), from the literature
sweep's JSON (preop.json / postop.json: every row carries DOI, first author, year, n, design and a <=40-word quote).
usage: python3 -I build_refs.py <evidence.js> <out refs.json> <preop.json> <postop.json> [manual.json]"""
import sys, json, re
ev, out, *srcs = sys.argv[1:]
dois = sorted(set(re.findall(r"'(10\.\d{4,5}/[^']+)'", open(ev).read())))
JOURNAL = [('10.1016/j.jseint', 'JSES Int'), ('10.1016/j.jses.', 'JSES Open Access'), ('10.1016/j.jse.', 'J Shoulder Elbow Surg'),
           ('10.1016/j.xrrt', 'JSES Rev Rep Tech'), ('10.1016/j.jsea', 'JSES Arthroplasty'), ('10.2106/JBJS.OA', 'JBJS Open Access'),
           ('10.2106/JBJS', 'J Bone Joint Surg Am'), ('10.1302/0301-620X', 'Bone Joint J'), ('10.1097/CORR', 'Clin Orthop Relat Res'),
           ('10.1007/s11999', 'Clin Orthop Relat Res'), ('10.1007/s00402', 'Arch Orthop Trauma Surg'), ('10.1007/s00264', 'Int Orthop'),
           ('10.1177/1758573', 'Shoulder Elbow'), ('10.3390/jcm', 'J Clin Med'), ('10.1016/j.otsr', 'Orthop Traumatol Surg Res'),
           ('10.4055/cios', 'Clin Orthop Surg'), ('10.1080/17453674', 'Acta Orthop'), ('10.2340/17453674', 'Acta Orthop'),
           ('10.1016/j.orcp', 'Obes Res Clin Pract'), ('10.1016/j.jcot', 'J Clin Orthop Trauma'), ('10.1186/s10195', 'J Orthop Traumatol'),
           ('10.5152/j.aott', 'Acta Orthop Traumatol Turc'), ('10.3928/01477447', 'Orthopedics'), ('10.1177/2325967', 'Orthop J Sports Med'),
           ('10.5435/JAAOS', 'J Am Acad Orthop Surg'), ('10.1016/j.jor.', 'J Orthop')]
rows = {}
for s in srcs:
    d = json.load(open(s))
    if isinstance(d, dict) and 'effects' in d:
        for k in ('effects', 'baselines', 'thresholds', 'models'):
            for e in d.get(k, []):
                if e.get('doi'): rows.setdefault(e['doi'], []).append(e)
    else:   # manual entries {doi: {cite, quote, ...}}
        for doi, e in d.items(): rows.setdefault(doi, []).insert(0, e)
res, missing = {}, []
for doi in dois:
    es = rows.get(doi)
    if not es: missing.append(doi); continue
    e0 = es[0]
    if e0.get('cite'): cite = e0['cite']
    else:
        j = next((name for p, name in JOURNAL if doi.startswith(p)), '')
        au = e0.get('first_author') or ''
        au = au if ' ' in au or 'Group' in au else f'{au} et al'
        cite = f"{au}. {j} {e0.get('year') or ''}".strip()
    quotes = []
    for e in es:
        q = (e.get('quote') or '').strip()
        if q and q not in quotes: quotes.append(q)
    ns = [e.get('n') for e in es if isinstance(e.get('n'), int)]
    res[doi] = {'cite': cite, 'n': max(ns) if ns else None, 'design': e0.get('design'), 'quotes': quotes[:3]}
json.dump(res, open(out, 'w'), indent=0, ensure_ascii=False)
print(len(res), 'refs;', 'MISSING:', missing)
