"""Builds src/registry/data.json: implant-level survivorship from every national registry that publishes it.
usage: python -I build.py CACHE_DIR ../../src/registry/data.json
CACHE_DIR holds aoa.json (parse_aoa.py), njr.json (parse_njr.py), nz.json (parse_nz.py) and lroi/*.json (fetch_lroi.py).
Every number is copied from the registry's own table; nothing is pooled or adjusted. The NZJR publishes revision rates
per 100 component-years rather than Kaplan–Meier estimates; the page draws those as a constant-hazard curve, marked as such."""
import sys, os, json, re

C = sys.argv[1]
REG = {
    'AOA': {'name': 'AOANJRR', 'country': 'Australia', 'flag': 'AU',
            'report': 'Shoulder Replacement in Australia, 2026 Supplementary Report (data to 31 Dec 2025)', 'year': 2026,
            'url': 'https://registry.aoa.org.au/annual-reports-2026',
            'metric': 'Kaplan–Meier cumulative percent revision (95% CI) by prosthesis combination; primary diagnosis osteoarthritis unless stated.'},
    'NJR': {'name': 'NJR', 'country': 'UK', 'flag': 'UK',
            'report': '23rd Annual Report 2026, Shoulders (data to 31 Dec 2025)', 'year': 2026,
            'url': 'https://reports.njrcentre.org.uk/',
            'metric': 'Kaplan–Meier cumulative revision (95% CI) by brand construct, elective cases (all elective indications), constructs with more than 250 implantations (Table 3.S10).'},
    'LROI': {'name': 'LROI', 'country': 'Netherlands', 'flag': 'NL',
             'report': 'LROI annual report 2026 online edition, 2014–2025 (tables read from the report\'s own data feed)', 'year': 2026,
             'url': 'https://www.lroi.nl/jaarrapportage/shoulder/',
             'metric': 'Kaplan–Meier cumulative revision percentage (95% CI) by component combination, primary diagnosis osteoarthritis; combinations with over 50 procedures from at least 3 hospitals; n.a. when fewer than 50 at risk.'},
    'NZJR': {'name': 'NZJR', 'country': 'New Zealand', 'flag': 'NZ',
             'report': 'Twenty-Six Year Report, Jan 1999 – Dec 2024 (published Nov 2025)', 'year': 2025,
             'url': 'https://www.nzoa.org.nz/annual-reports',
             'metric': 'Revisions per 100 observed component-years (95% CI) by humeral prosthesis, all diagnoses. Not a Kaplan–Meier estimate: the curve drawn assumes a constant revision rate.'},
    'NAR': {'name': 'NAR', 'country': 'Norway', 'flag': 'NO',
            'report': 'Norwegian Arthroplasty Register 2007–2022, Fevang et al. Acta Orthop 2024 (doi 10.2340/17453674.2024.41344); the 2026 annual report gives no brand-level survival', 'year': 2024,
            'url': 'https://doi.org/10.2340/17453674.2024.41344',
            'metric': 'Kaplan–Meier survival (95% CI) at 5, 8 and 10 years by brand, all diagnoses, shown here as 100 − survival. Reverse prostheses only.'},
}
GROUPS = [
    {'id': 'reverse', 'label': 'Stemmed reverse'},
    {'id': 'hemi', 'label': 'Hemiarthroplasty (stemmed, stemless and resurfacing)'},
    {'id': 'stemless', 'label': 'Stemless anatomic total'},
    {'id': 'tsa', 'label': 'Stemmed anatomic total'},
]
# id, name, maker, group, {registry: [primary selector, alternates...]}, note
A = lambda tab, hum, glen=None, dx='Osteoarthritis': ('AOA', tab, hum, glen, dx)
N = lambda sub: ('NJR', sub)
L = lambda tab, hum, glen=None: ('LROI', tab, hum, glen)
Z = lambda cls, name, note=None: ('NZJR', cls, name, note)
R = lambda brand: ('NAR', brand)
LR, LT, LH = 'jaarrap_S19_SurLon', 'jaarrap_s48_surlon', 'jaarrap_s71_surlon'
IMPLANTS = [
    # ── stemmed reverse ──
    ('delta-xtend', 'Delta Xtend', 'DePuy Synthes', 'reverse', [A('SSR171', 'Delta Xtend', 'Delta Xtend'), N('Delta Xtend[G.BP:G.Sph:H.RevBear:H. RevCup:H.Mod]'), N('Delta Xtend[G.BP:G.Sph:H.RevBear:H.Standard]'),
        L(LR, 'Delta X-tend', 'Delta X-tend'), Z('reverse', 'Delta Xtend Cementless Modular'), R('Delta Xtend')]),
    ('smr-reverse', 'SMR Reverse', 'Lima / Enovis', 'reverse', [A('SSR171', 'SMR', 'SMR L1'), A('SSR171', 'SMR', 'SMR Axioma'), N('SMR[G.BP:G.Sph:H.RevBear:H.NeckBody:H.Dia]'),
        N('SMR[G.BP:G.Sph:H.RevBear:H.NeckBody:H. Spacer:H.Dia]'), N('Axioma[G.Peg]: SMR[G.BP]'), L(LR, 'SMR stem Cementless', 'SMR reversed head'), Z('reverse', 'SMR Reverse'), R('SMR')]),
    ('comprehensive-reverse', 'Comprehensive Reverse', 'Zimmer Biomet', 'reverse', [A('SSR171', 'Comprehensive', 'Comprehensive'), N('Comprehensive[G.BP]: Versa-Dial[G.Sph]'),
        L(LR, 'COMPREHENSIVE MINI', 'COMPREHENSIVE'), L(LR, 'COMPREHENSIVE NANO', 'COMPREHENSIVE'), Z('reverse', 'Comprehensive'), R('Comprehensive')]),
    ('equinoxe-reverse', 'Equinoxe Reverse', 'Exactech', 'reverse', [A('SSR171', 'Equinoxe', 'Equinoxe'), N('Equinoxe[G.BP:G.Sph:H.RevBear:H.Mod]'), N('Equinoxe[G.BP:G.Sph:H.RevBear:H.Standard]'),
        L(LR, 'Equinoxe', 'Equinoxe'), Z('reverse', 'Equinoxe')]),
    ('ascend-flex-perform', 'Ascend Flex + Perform Reversed glenoid', 'Stryker', 'reverse', [A('SSR171', 'Ascend Flex', 'Perform Reversed'),
        N('Aequalis Perform Reversed[G.BP]: Aequalis Perform Reversed[G.Sph]: Ascend Flex'), L(LR, 'Aequalis Ascend Flex', 'Perform Reversed')]),
    ('ascend-flex-rev2', 'Ascend Flex + Aequalis Reversed II glenoid', 'Stryker', 'reverse', [A('SSR171', 'Ascend Flex', 'Aequalis'),
        N('Aequalis-Reversed II[G.BP]: Aequalis-Reversed II[G.Sph]: Ascend Flex'), L(LR, 'Aequalis Ascend Flex', 'Aequalis Reversed II'),
        Z('reverse', 'Aequalis Ascend Flex', 'humeral stem only: NZJR does not report the glenoid'), R('Aequalis Ascend Flex')]),
    ('perform-perform', 'Perform stem + Perform Reversed glenoid', 'Stryker', 'reverse', [N('Tornier Perform[H. RevBear]'),
        Z('reverse', 'Perform Humeral Stem', 'humeral stem only: NZJR does not report the glenoid'), Z('reverse', 'Tornier Perform')]),
    ('aequalis-reversed-2', 'Aequalis Reversed II', 'Stryker (Tornier)', 'reverse', [A('SSR171', 'Aequalis', 'Aequalis'), N('Aequalis-Reversed II[G.BP:G.Sph:H.RevBear:H. NeckBody:H.Dia]'),
        L(LR, 'Aequalis Reversed II', 'Aequalis Reversed II'), Z('reverse', 'Aequalis Reverse II'), R('Aequalis Reversed II')]),
    ('tm-reverse', 'Trabecular Metal Reverse', 'Zimmer Biomet', 'reverse', [A('SSR171', 'Trabecular Metal', 'Trabecular Metal'), N('TM Reverse[G.BP]: TM Reverse[G.Sph]: Anatomical'),
        N('TM Reverse[G.BP:G.Sph:H.RevBear:H.Mod]'), L(LR, 'Anatomical Shoulder Stems', 'TM Reverse Glenoid Heads'), Z('reverse', 'Trabecular Metal Reverse')]),
    ('altivate-rsp', 'AltiVate Reverse / RSP', 'Enovis (DJO)', 'reverse', [A('SSR171', 'AltiVate', 'RSP'), A('SSR171', 'RSP', 'RSP'), N('RSP[G.BP:G.Sph:H.RevBear:H.Standard]'),
        N('RSP[G.BP]: RSP[G.Sph]: AltiVate'), Z('reverse', 'AltiVate Reverse')]),
    ('affinis-inverse', 'Affinis Inverse', 'Mathys', 'reverse', [A('SSR171', 'Affinis', 'Affinis'), N('Affinis[G.BP:G.Sph:H.RevBear:H.Standard]'),
        L(LR, 'Affinis Inverse', 'Affinis Inverse'), L(LR, 'Affinis Inverse', 'Affinis Inverse Vitamys')]),
    ('global-unite-reverse', 'Global Unite (reverse)', 'DePuy Synthes', 'reverse', [A('SSR171', 'Global Unite', 'Delta Xtend'), L(LR, 'Global Unite', 'Delta X-tend'), Z('reverse', 'Global Unite')]),
    ('univers-revers', 'Univers Revers', 'Arthrex', 'reverse', [N('Universal Glenoid[G.BP]: Univers Revers'), L(LR, 'UNIVERS REVERS', 'UNIVERS REVERS'), Z('reverse', 'Arthrex Univers Reverse Stem')]),
    ('mss', 'MSS (Medacta Shoulder System)', 'Medacta', 'reverse', [A('SSR171', 'MSS', 'MSS')]),
    # ── hemiarthroplasty ──
    ('ascend-flex-pyc', 'Ascend Flex pyrocarbon head (stemmed)', 'Stryker', 'hemi', [A('SSR58', 'Ascend Flex PyC', 'Ascend Flex'), N('Tornier Pyrocarbon[HH.Stand]: Ascend Flex'),
        L(LH, 'Aequalis Ascend Flex', None), Z('hemi', 'Aequalis Ascend Flex', 'Ascend Flex hemi stem; NZJR does not separate pyrocarbon from metal heads')]),
    ('pyrotitan', 'PyroTITAN (pyrocarbon resurfacing)', 'Integra', 'hemi', [A('SSR34', 'PyroTITAN')]),
    ('copeland', 'Copeland (resurfacing)', 'Zimmer Biomet', 'hemi', [A('SSR34', 'Copeland'), N('Copeland[HH.Resurf]')]),
    ('global-cap', 'Global CAP (resurfacing)', 'DePuy Synthes', 'hemi', [A('SSR34', 'Global CAP'), N('Global CAP[HH.Resurf]')]),
    ('aequalis-resurf', 'Aequalis Resurfacing', 'Stryker (Tornier)', 'hemi', [A('SSR34', 'Aequalis'), N('Aequalis Resurfacing[HH.Resurf]')]),
    ('smr-hemi', 'SMR (stemmed hemi)', 'Lima / Enovis', 'hemi', [A('SSR58', 'SMR', 'SMR'), N('SMR[HH.Stand:H.NeckBody:H.Dia]'), Z('hemi', 'SMR')]),
    ('global-advantage-hemi', 'Global Advantage / Global AP (stemmed hemi)', 'DePuy Synthes', 'hemi', [A('SSR58', 'Global AP', 'Global AP'), N('Global Advantage[HH.Stand:H.Standard]'),
        N('Global AP[HH.Stand:H.Mod]'), Z('hemi', 'Global Advantage'), Z('hemi', 'Global AP')]),
    ('aequalis-hemi', 'Aequalis (stemmed hemi)', 'Stryker (Tornier)', 'hemi', [A('SSR58', 'Aequalis', 'Aequalis'), Z('hemi', 'Aequalis Cemented'), Z('hemi', 'Aequalis Press-Fit')]),
    ('affinis-hemi', 'Affinis Short (stemless hemi)', 'Mathys', 'hemi', [A('SSR39', 'Affinis', 'Affinis', 'All diagnoses'), N('Affinis[HH.Stand:H.Stemless]'), L(LH, 'Affinis Short', None)]),
    # ── stemless anatomic total ──
    ('affinis-short', 'Affinis Short', 'Mathys', 'stemless', [A('SSR71', 'Affinis', 'Affinis', 'All diagnoses'), A('SSR71', 'Affinis', 'Global', 'All diagnoses'),
        N('Affinis[G.Ana:HH.Stand:H.Stemless]'), L(LT, 'Affinis Short', 'Affinis'), L(LT, 'Affinis Short', 'Affinis Vitamys'), Z('tsa', 'Affinis', 'listed by NZJR among total shoulders as "Affinis"')]),
    ('simpliciti', 'Simpliciti', 'Stryker', 'stemless', [A('SSR71', 'Simpliciti', 'Perform', 'All diagnoses'), N('Aequalis Perform+[G.Ana]: Simpliciti'),
        L(LT, 'Simpliciti Shoulder System', 'Aequalis Perform Pegged')]),
    ('global-icon', 'Global Icon', 'DePuy Synthes', 'stemless', [A('SSR71', 'Global Icon', 'Global', 'All diagnoses'), N('Global Anchor Peg[G.Ana]: Global ICON'), L(LT, 'GLOBAL ICON', 'Global APG+')]),
    ('eclipse', 'Eclipse', 'Arthrex', 'stemless', [N('Keeled Glenoid[G.Ana]: Eclipse'), N('Pegged Glenoid[G.Ana]: Eclipse'), N('Vaultlock[G.Ana]: Eclipse'), Z('tsa', 'Arthrex Eclipse')]),
    ('nano', 'Comprehensive Nano', 'Zimmer Biomet', 'stemless', [N('Comprehensive[G.Peg]: Comprehensive[G.Ana]: Versa-Dial[HH.Stand]: Nano'), N('Alliance[G.Ana]: Versa-Dial[HH.Stand]: Nano'),
        L(LT, 'COMPREHENSIVE NANO', 'COMPREHENSIVE')]),
    ('smr-stemless', 'SMR Stemless', 'Lima / Enovis', 'stemless', [A('SSR71', 'SMR', 'SMR', 'All diagnoses'), N('SMR[G.Ana:HH.Stand:H.Stemless]'), L(LT, 'SMR Stemless', 'SMR uncemented glenoid'),
        L(LT, 'SMR Stemless', 'SMR TT hybrid glenoid')]),
    ('sidus', 'Sidus', 'Zimmer Biomet', 'stemless', [N('Sidus[HH.Stand]: Sidus[H.Stemless]'), L(LT, 'Sidus Baseplate', 'Anatomical Shoulder Glenoids')]),
    ('equinoxe-stemless', 'Equinoxe Stemless', 'Exactech', 'stemless', [A('SSR71', 'Equinoxe', 'Equinoxe', 'All diagnoses'), N('Equinoxe[G.Ana:HH.Stand:H.Stemless]')]),
    # ── stemmed anatomic total ──
    ('ascend-flex-tsa', 'Ascend Flex (anatomic)', 'Stryker', 'tsa', [A('SSR131', 'Ascend Flex', 'Perform'), N('Aequalis Perform+[G.Ana]: Ascend Flex'),
        L(LT, 'Aequalis Ascend Flex', 'Aequalis Perform Keeled'), L(LT, 'Aequalis Ascend Flex', 'Aequalis Perform Pegged'), L(LT, 'Aequalis Ascend Flex', 'Aequalis Spherical Glenoid'), Z('tsa', 'Aequalis Ascend Flex')]),
    ('global-unite-tsa', 'Global Unite (anatomic)', 'DePuy Synthes', 'tsa', [A('SSR131', 'Global Unite', 'Global'), N('Global Anchor Peg[G.Ana]: Global Unite[HH. Stand]: Global Unite'),
        N('Global Anchor Peg[G.Ana]: Global Unite[HH. Stand]: Global AP'), L(LT, 'Global Unite', 'Global APG+'), Z('tsa', 'Global Unite')]),
    ('global-ap-tsa', 'Global AP / Advantage (anatomic)', 'DePuy Synthes', 'tsa', [N('Global Anchor Peg[G.Ana]: Global AP[HH. Stand]'), N('Global[G.Ana]: Global Advantage'),
        N('Global Anchor Peg[G.Ana]: Global Advantage'), L(LT, 'Global AP', 'Global APG+'), Z('tsa', 'Global AP'), Z('tsa', 'Global Advantage')]),
    ('comprehensive-tsa', 'Comprehensive (anatomic)', 'Zimmer Biomet', 'tsa', [A('SSR131', 'Comprehensive', 'Comprehensive'), N('Versa-Dial[HH.Stand]: Comprehensive[H.Standard'), Z('tsa', 'Comprehensive')]),
    ('equinoxe-tsa', 'Equinoxe (anatomic)', 'Exactech', 'tsa', [A('SSR131', 'Equinoxe', 'Equinoxe'), N('Equinoxe[G.Ana:HH.Stand:H.Mod]'), Z('tsa', 'Equinoxe')]),
    ('smr-tsa', 'SMR (anatomic)', 'Lima / Enovis', 'tsa', [A('SSR131', 'SMR', 'SMR'), N('SMR[G.BP:G.Lin:HH.Stand:H.NeckBody:H.Dia]'), L(LT, 'SMR stem Cementless', 'SMR uncemented glenoid')]),
    ('epoca', 'Epoca', 'DePuy Synthes (Synthes)', 'tsa', [N('Epoca[G.Ana:HH.Stand:H.Mod]')]),
    ('affinis-tsa', 'Affinis (stemmed anatomic)', 'Mathys', 'tsa', [A('SSR131', 'Affinis', 'Affinis')]),
]

# ── sources ──
aoa_t = json.load(open(os.path.join(C, 'aoa.json')))
njr = json.load(open(os.path.join(C, 'njr.json')))
nz = json.load(open(os.path.join(C, 'nz.json')))
lroi = {f[:-5]: json.load(open(os.path.join(C, 'lroi', f))) for f in os.listdir(os.path.join(C, 'lroi')) if f.endswith('.json')}
# Fevang et al. 2024, Table 4 (KM survival, 95% CI; at risk) and Table 1/8 (n, revisions); all diagnoses
NAR = {'Delta Xtend': (3865, 130, {5: (96, 96, 97), 8: (96, 95, 96), 10: (95, 94, 96)}),
       'Aequalis Reversed II': (190, 11, {5: (92, 86, 96), 8: (92, 86, 96)}),
       'SMR': (242, 17, {5: (93, 88, 95)}),
       'Comprehensive': (392, 6, {5: (98, 96, 99)}),
       'Aequalis Ascend Flex': (369, 32, {5: (93, 86, 93), 8: (88, 83, 92)})}
NAR_HR = {'Delta Xtend': '1 (reference)', 'Aequalis Reversed II': '2.2 (1.2–4.2)', 'SMR': '2.5 (1.3–4.7)', 'Comprehensive': '0.6 (0.3–1.5)', 'Aequalis Ascend Flex': '2.8 (1.7–4.6)'}

def norm(s): return re.sub(r'\s+', ' ', (s or '')).strip().lower()

def aoa_table(tab):
    for t in aoa_t:           # first table of that number (later ones on the page are subgroups)
        if t['table'].split()[-1] == tab: return t
    raise KeyError(tab)

def pick_aoa(sel):
    _, tab, hum, glen, dx = sel
    t = aoa_table(tab)
    rows = [r for r in t['rows'] if norm(r['names'][0]) == norm(hum) and (glen is None or len(r['names']) < 2 or norm(r['names'][1]) == norm(glen))]
    # the PDF splits two-line names: 'Trabecular Metal' arrives as 'Metal'
    if not rows and hum == 'Trabecular Metal': rows = [r for r in t['rows'] if norm(r['names'][0]) == 'metal' and norm(r['names'][1]) == norm(glen)]
    if not rows: raise KeyError(sel)
    r = max(rows, key=lambda r: r['n'])
    label = ' + '.join(x for x in r['names'] if x)
    if hum == 'Trabecular Metal': label = 'Trabecular Metal + ' + glen
    title = t['title']
    dxm = re.search(r'\(Primary Diagnosis ([^)]+)\)', title)
    return {'label': label, 'n': r['n'], 'nrev': r['nrev'], 'dx': {'OA': 'Osteoarthritis'}.get(dxm.group(1), dxm.group(1)) if dxm else dx,
            'cpr': {int(k): v for k, v in r['cpr'].items()}, 'ref': f"Table {tab}, p. {t['page']}", 'table': title}

def pick_njr(sel):
    rows = [r for r in njr if sel[1] in r['name']]
    if not rows: raise KeyError(sel)
    r = max(rows, key=lambda r: r['n'])
    return {'label': r['name'], 'n': r['n'], 'dx': 'Elective (all indications)', 'cpr': {int(k): v for k, v in r['cpr'].items()},
            'ref': f"Table 3.S10, p. {r['page']}", 'table': f"KM estimates of cumulative revision by brand construct ({r['cls']})"}

def lroi_val(s):
    m = re.match(r'^\s*([\d.]+)\s*\(([\d.]+)-([\d.]+)\)', s or '')
    return [float(m.group(1)), float(m.group(2)), float(m.group(3))] if m else None

def pick_lroi(sel):
    _, tab, hum, glen = sel
    j = lroi[tab]
    rows = [r for r in j['data'] if norm(r['humeralstem_name']) == norm(hum) and (glen is None or norm(r.get('glen_sph_name')) == norm(glen))]
    if not rows: raise KeyError(sel)
    r = rows[0]
    cpr = {y: v for y, k in ((1, 'one_yr'), (3, 'three_yr'), (5, 'five_yr'), (7, 'seven_yr'), (10, 'ten_yr')) for v in [lroi_val(r.get(k))] if v}
    n = r['count_reported'].strip()
    cap = j['graphMetadata']['caption']
    dx = re.search(r'for ([a-z ]+) in the Netherlands', cap)
    return {'label': ' + '.join(x for x in (r['humeralstem_name'], r.get('glen_sph_name')) if x), 'n': int(n.replace(',', '').rstrip('*')),
            'nrev': r['total_revisions'], 'dx': dx.group(1).capitalize() if dx else '', 'cpr': cpr, 'hospitals': r['aantal_ziekenhuizen'], 'age': r['ageiqr'].replace('( ', '(').replace(' )', ')'),
            'types': {'total': r['complete_revision'], 'major partial': r['major_partial'], 'minor partial': r['minor_partial'], 'other': r['other']},
            'ref': f"LROI table {j['graphMetadata']['graphId']}", 'table': cap, 'note': 'No reported use of this combination in the Netherlands in 2025' if n.endswith('*') else None}

def pick_nz(sel):
    _, cls, name, note = sel
    rows = [r for r in nz if r['cls'] == cls and r['name'] == name]
    if not rows: raise KeyError(sel)
    r = max(rows, key=lambda r: r['n'])
    return {'label': r['name'], 'n': r['n'], 'nrev': r['nrev'], 'dx': 'All diagnoses', 'rate': [r['rate'], r['lo'], r['hi']], 'cy': r['cy'],
            'ref': f"Revision rate of individual shoulder prostheses, p. {r['page']}", 'table': 'Revision rate of individual shoulder prostheses', 'note': note}

def pick_nar(sel):
    n, nrev, surv = NAR[sel[1]]
    return {'label': sel[1], 'n': n, 'nrev': nrev, 'dx': 'All diagnoses', 'cpr': {y: [100 - s, 100 - hi, 100 - lo] for y, (s, lo, hi) in surv.items()},
            'ref': 'Fevang et al. 2024, Table 4', 'table': 'Kaplan–Meier survival by brand', 'note': f'Adjusted hazard ratio against Delta Xtend {NAR_HR[sel[1]]}'}

def clean(e): return {k: v for k, v in e.items() if v is not None}

PICK = {'AOA': pick_aoa, 'NJR': pick_njr, 'LROI': pick_lroi, 'NZJR': pick_nz, 'NAR': pick_nar}
out = []
for iid, name, maker, group, sels, *rest in IMPLANTS:
    entries = {}
    for sel in sels:
        e = clean(PICK[sel[0]](sel))
        if sel[0] in entries: entries[sel[0]].setdefault('alts', []).append(e)
        else: entries[sel[0]] = e
    out.append({'id': iid, 'name': name, 'maker': maker, 'group': group, 'entries': entries})
json.dump({'built': 'registry reports current at 2026-12-19', 'registries': REG, 'groups': GROUPS, 'implants': out}, open(sys.argv[2], 'w'), indent=1, ensure_ascii=False)
for i in out: print(f"{i['group']:9} {i['name'][:40]:40}", ' '.join(f"{k}:{v['n']}/{(v.get('cpr') or {}).get(5, ['-'])[0] if 'cpr' in v else v['rate'][0]}" for k, v in i['entries'].items()))
