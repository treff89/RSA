"""Registry revision risk by patient factor for the Outcome guide: AOANJRR 2026 shoulder supplementary report tables
(parsed by parse_aoa_demog.py) -> src/outcome/registry.json.
usage: python3 -I build_outcome.py aoa_demog.json ../../src/outcome/registry.json"""
import sys, json, re

src, out = sys.argv[1], sys.argv[2]
d = json.load(open(src))
T = {t['table']: t for t in d['tables']}
DX = {'Osteoarthritis': 'oa', 'Rotator Cuff Arthropathy': 'cta', 'Fracture': 'fracture', 'Rheumatoid Arthritis': 'ra',
      'Osteonecrosis': 'avn', 'Instability': 'instability', 'Tumour': 'tumour', 'Other Inflammatory Arthritis': 'inflam'}


def key(label):
    s = label.strip()
    if s in DX: return DX[s]
    m = {'Male': 'male', 'Female': 'female', 'Not Obese': 'notObese', 'Obese': 'obese'}.get(s)
    if m: return m
    s = s.replace('≥', '>=').replace('ASA ', 'asa')
    s = re.sub(r'\s*\(.*\)', '', s)
    return re.sub(r'\s+', '', s)


def row(r, t):
    return {'n': r['n'], 'nrev': r['nrev'], 'cpr': {str(y): v for y, v in r['cpr'].items()}, 'table': t}


def by_dx(t):
    """table with one label column = primary diagnosis"""
    return {key(r['sub']): row(r, t) for r in T[t]['rows'] if r['sub'] and key(r['sub']) in DX.values()}


def one(t):
    """single factor (age, sex, ASA, BMI) within one diagnosis"""
    return {key(r['sub']): row(r, t) for r in T[t]['rows'] if r['sub']}


def two(t):
    """diagnosis x factor: { dx: { all: row, <factor level>: row } }"""
    o = {}
    for r in T[t]['rows']:
        g = key(r['group'])
        o.setdefault(g, {})['all' if not r['sub'] else key(r['sub'])] = row(r, t)
    return o


def sex_age(t):
    o = {}
    for r in T[t]['rows']:
        g = key(r['group'])
        o.setdefault(g, {})['all' if not r['sub'] else key(r['sub'])] = row(r, t)
    return o


rev_age, rev_sex, rev_asa, rev_bmi = two('SSR147'), two('SSR148'), two('SSR149'), two('SSR150')
reverse = {'label': 'Total stemmed reverse', 'dx': by_dx('SSR137'), 'factors': {}}
for dx in ('oa', 'cta', 'fracture'):
    reverse['factors'][dx] = {'age': rev_age[dx], 'sex': rev_sex[dx], 'asa': rev_asa[dx], 'bmi': rev_bmi[dx]}
# Table SSR145 (reasons for revision, counts and percent of all revisions of the three diagnoses) — typed from the
# report text, which the table parser does not read
reverse['reasons'] = {'table': 'SSR145', 'of': 'all revisions of primary total stemmed reverse for OA, cuff arthropathy and fracture (n = 2543)',
                      'rows': [['Instability / dislocation', 261, 299, 207], ['Infection', 293, 259, 111], ['Loosening', 190, 159, 63],
                               ['Fracture', 107, 123, 47], ['Dissociation', 33, 49, 9], ['Pain', 25, 30, 5]], 'cols': ['oa', 'cta', 'fracture']}

hemi = {'label': 'Hemi stemmed (anatomic)', 'dx': by_dx('SSR44'), 'factors': {
    'oa': {'age': one('SSR55'), 'sex': one('SSR56')},
    'fracture': {'age': one('SSR47'), 'sex': one('SSR48')}}}
tsa = {'label': 'Total stemmed anatomic', 'dx': by_dx('SSR100'), 'factors': {
    'oa': {'age': one('SSR110'), 'sexAge': sex_age('SSR111'), 'asa': one('SSR112'), 'bmi': one('SSR114')}}}
stemless = {'label': 'Total stemless anatomic', 'dx': by_dx('SSR68'), 'factors': {
    'oa': {'age': one('SSR75'), 'sexAge': sex_age('SSR76'), 'asa': one('SSR77'), 'bmi': one('SSR78')}}}

res = {
    'source': 'Australian Orthopaedic Association National Joint Replacement Registry (AOANJRR). Shoulder Arthroplasty: 2026 Supplementary Report. Adelaide: AOA; 2026.',
    'url': 'https://registry.aoa.org.au/annual-reports-2026',
    'note': 'Kaplan–Meier cumulative percent revision (95% CI) of primary procedures, modern prostheses. Values are [estimate, lower, upper] by years since the primary.',
    'classes': {'reverse': reverse, 'hemi': hemi, 'tsa': tsa, 'stemless': stemless},
}
json.dump(res, open(out, 'w'), indent=0, ensure_ascii=False)
print('wrote', out, {k: len(v['dx']) for k, v in res['classes'].items()})
print('reverse oa factors', {k: list(v) for k, v in reverse['factors']['oa'].items()})
print('hemi oa age', list(hemi['factors']['oa']['age']), 'tsa sexAge', {k: list(v) for k, v in tsa['factors']['oa']['sexAge'].items()})
