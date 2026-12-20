"""Extract AOANJRR shoulder CPR tables by patient factor (age, sex, ASA, BMI, primary diagnosis) and the hazard
ratios printed with their figures, from the page text (the tables' layout defeats table detection).
usage: parse_aoa_demog.py report.pdf out.json"""
import sys, json, re, pymupdf

d = pymupdf.open(sys.argv[1])
CPR = re.compile(r'(\d+\.\d)\s*\((\d+\.\d),\s*(\d+\.\d)\)')
INT = re.compile(r'^\d[\d,]*$')
SUB = re.compile(r'^(<|≥|>|≤|\d|Male|Female|ASA|Underweight|Normal|Pre[- ]?obese|Not Obese|Obese|Class|Unknown)', re.I)
TITLE = re.compile(r' by (Age|Sex|ASA|BMI|Primary Diagnosis)')
out, hrs = [], []
for pn in range(len(d)):
    text = d[pn].get_text()
    lines = [l.strip() for l in text.split('\n')]
    # hazard ratios printed beside the figures
    for i, l in enumerate(lines):
        m = re.search(r'HR=(\d+\.\d+) \(95% CI (\d+\.\d+), (\d+\.\d+)\)', l)
        if m:
            k = i - 1
            while k > 0 and not re.search(r' vs ', lines[k]): k -= 1
            adj = next((lines[j] for j in range(k, max(0, k - 4), -1) if lines[j].startswith('HR - adjusted')), None)
            period = l.split(':')[0]
            fig = next((lines[j] for j in range(i, max(0, i - 400), -1) if re.match(r'^Figure [A-Z]+\d+', lines[j])), None)
            hrs.append({'page': pn + 1, 'figure': fig, 'compare': lines[k] if k > 0 else None, 'adjusted': adj, 'period': period,
                        'hr': [float(m.group(1)), float(m.group(2)), float(m.group(3))]})
    for ti, l in enumerate(lines):
        if not re.match(r'^Table [A-Z]+\d+$', l): continue
        j = ti + 1; title = []
        HEAD = {'Primary Diagnosis', 'Age', 'Sex', 'ASA', 'ASA Score', 'BMI', 'BMI Category'}
        ncol = 0
        while j < len(lines) and not lines[j].startswith('N') and len(title) + ncol < 6:
            if lines[j] in HEAD and len(title) >= 2: ncol += 1
            elif lines[j]: title.append(lines[j])
            j += 1
        title = ' '.join(' '.join(title).split())
        if not title.startswith('Cumulative Percent Revision') or not TITLE.search(title): continue
        # header: label column names, then N Revised / N Total / years
        heads = [x for x in lines[ti + 1:j + 12] if x]
        years = [int(re.match(r'(\d+)', x).group(1)) for x in lines[j:j + 30] if re.match(r'^\d+ ?Yrs?$', x)]
        k = j
        while k < len(lines) and not re.match(r'^\d+ ?Yrs?$', lines[k]): k += 1
        while k < len(lines) and re.match(r'^\d+ ?Yrs?$', lines[k]): k += 1
        rows, labels, group, cur = [], [], None, None
        TOK = re.compile(r'\d+\.\d\s*\(\d+\.\d,\s*\d+\.\d\)|\d[\d,]*')
        while k < len(lines):
            x = lines[k]; k += 1
            if x.startswith('TOTAL') or x.startswith('Note:') or re.match(r'^(Table|Figure) [A-Z]+\d+', x): break
            if not x: continue
            toks = TOK.findall(x)
            if not toks or TOK.sub('', x).strip():
                labels.append(x); continue
            for t in toks:
                c = CPR.match(t)
                if c:
                    if cur is not None and cur['n'] is not None and len(cur['cpr']) < len(years): cur['cpr'][years[len(cur['cpr'])]] = [float(v) for v in c.groups()]
                    continue
                v = int(t.replace(',', ''))
                if cur is not None and cur['n'] is None: cur['n'] = v; continue
                lab = labels
                if ncol <= 1: group, sub = None, ' '.join(lab) or None
                elif len(lab) >= 2: group, sub = lab[0], ' '.join(lab[1:])
                elif len(lab) == 1 and re.match(r'^(Male|Female)$', lab[0]) and re.search(r'Sex and Age|Age and Sex', title): group, sub = lab[0], None
                elif len(lab) == 1 and SUB.match(lab[0]) and group: sub = lab[0]
                elif len(lab) == 1: group, sub = lab[0], None
                else: sub = None
                cur = {'group': group, 'sub': sub, 'nrev': v, 'n': None, 'cpr': {}}
                rows.append(cur); labels = []
        rows = [r for r in rows if r['n'] is not None]
        if rows: out.append({'page': pn + 1, 'table': l.split()[1], 'title': title, 'ncol': ncol, 'years': years, 'rows': rows})
json.dump({'tables': out, 'hazard_ratios': hrs}, open(sys.argv[2], 'w'), indent=1, ensure_ascii=False)
for t in out: print(t['page'], t['table'], t['title'][:100], len(t['rows']))
print(len(hrs), 'hazard ratios')
