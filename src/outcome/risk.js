// Registry revision risk for one patient: AOANJRR cumulative percent revision (CPR) by primary diagnosis, scaled by
// the registry's own figures for the patient's age, sex, ASA grade and BMI within that diagnosis.
// Pure functions over src/outcome/registry.json (built by tools/registry/build_outcome.py); no DOM here.
//
// The registry publishes each factor separately (diagnosis × age, diagnosis × sex, …), never all together, so the
// factors are combined by multiplying their risk ratios — which assumes they act independently. The result is an
// approximation to show the size of the patient's risk next to the average, not a validated individual prediction.
import REG from './registry.json' with { type: 'json' };

export const REGISTRY = REG;
export const YEARS = ['1', '3', '5', '10'];

export const DX_LABEL = {
  oa: 'osteoarthritis', cta: 'rotator cuff arthropathy', fracture: 'fracture', ra: 'rheumatoid arthritis',
  avn: 'osteonecrosis', instability: 'instability', tumour: 'tumour', inflam: 'other inflammatory arthritis',
};

/** Registry diagnosis for the guide's indication choice (null when the registry has no matching row). */
export function registryDx(indication) {
  return {
    oa: 'oa', cta: 'cta', mrct: 'cta', fracture: 'fracture', inflammatory: 'ra', avn: 'avn', instability: 'instability',
  }[indication] || null;
}

// '' and null are 'not entered', not zero
const num = (x) => (x === '' || x == null ? NaN : Number(x));

const ageBand = (cls, dx, age) => {
  if (!Number.isFinite(age)) return null;
  if (cls === 'hemi') return age < 55 ? '<55' : age < 65 ? '55-64' : age < 75 ? '65-74' : '>=75';
  return age < 65 ? '<65' : '>=65';
};

const ratioAt = (row, ref, y) => {
  const a = row && row.cpr[y], b = ref && ref.cpr[y];
  return a && b && b[0] > 0 ? a[0] / b[0] : null;
};

/**
 * cls: 'reverse' | 'hemi' | 'tsa' | 'stemless'; p = { indication, age, sex: 'male'|'female', asa: 1–5, bmi (kg/m²) }.
 * Returns null without a registry diagnosis row, else
 * { cls, label, dx, dxLabel, base: { year: [cpr, lo, hi] }, n, est: { year: cpr }, factors: [{ id, label, ratio:
 *   { year: r }, row }], table, missing: [labels of factors the registry has no figures for] }.
 */
export function revisionRisk(cls, p = {}) {
  const C = REG.classes[cls];
  const dx = registryDx(p.indication);
  if (!C || !dx || !C.dx[dx]) return null;
  const base = C.dx[dx];
  const F = (C.factors || {})[dx] || {};
  const factors = [], missing = [];
  const add = (id, label, row, ref) => {
    if (!row || !ref) return;
    const ratio = {};
    for (const y of YEARS) { const r = ratioAt(row, ref, y); if (r != null) ratio[y] = r; }
    if (Object.keys(ratio).length) factors.push({ id, label, ratio, row, ref });
  };
  const age = num(p.age), band = ageBand(cls, dx, age);
  if (F.sexAge && p.sex && F.sexAge[p.sex]) {
    // anatomic classes: age within sex, against the whole diagnosis
    const s = F.sexAge[p.sex];
    add('sex', p.sex, s.all, F.age ? { cpr: weighted(F.age) } : base);
    if (band && s[band]) add('age', `age ${band.replace('>=', '≥')}`, s[band], s.all);
  } else {
    if (F.age && band) add('age', `age ${band.replace('>=', '≥')}`, F.age[band], F.age.all || { cpr: weighted(F.age) });
    else if (Number.isFinite(age)) missing.push('age');
    if (F.sex && p.sex) add('sex', p.sex, F.sex[p.sex], F.sex.all || { cpr: weighted(F.sex) });
    else if (p.sex) missing.push('sex');
  }
  const asa = num(p.asa);
  if (F.asa && Number.isFinite(asa) && asa > 0) {
    const k = F.asa['asa1-2'] ? (asa <= 2 ? 'asa1-2' : 'asa3-5') : `asa${Math.min(4, asa)}`;
    add('asa', `ASA ${asa}`, F.asa[k], F.asa.all || { cpr: weighted(F.asa) });
  } else if (Number.isFinite(asa) && asa > 0) missing.push('ASA');
  const bmi = num(p.bmi);
  if (F.bmi && Number.isFinite(bmi) && bmi > 0) {
    let k;
    if (F.bmi.obese) k = bmi >= 30 ? 'obese' : 'notObese';
    else k = bmi < 18.5 ? 'Underweight' : bmi < 25 ? 'Normal' : bmi < 30 ? 'PreObese' : bmi < 35 ? 'ObeseClass1' : bmi < 40 ? 'ObeseClass2' : 'ObeseClass3';
    add('bmi', `BMI ${bmi.toFixed(0)}`, F.bmi[k], F.bmi.all || { cpr: weighted(F.bmi) });
  } else if (Number.isFinite(bmi) && bmi > 0) missing.push('BMI');
  const est = {};
  for (const y of YEARS) {
    if (!base.cpr[y]) continue;
    let v = base.cpr[y][0];
    for (const f of factors) if (f.ratio[y] != null) v *= f.ratio[y]; else if (f.ratio['5'] != null) v *= f.ratio['5'];
    est[y] = Math.min(99, v);
  }
  return { cls, label: C.label, dx, dxLabel: DX_LABEL[dx], base: base.cpr, n: base.n, est, factors, table: base.table, missing };
}

/** The all-patients CPR of a factor table without a total row: the n-weighted mean of its levels. */
function weighted(levels) {
  const out = {};
  for (const y of YEARS) {
    let s = 0, n = 0;
    for (const [k, r] of Object.entries(levels)) if (k !== 'all' && r.cpr && r.cpr[y]) { s += r.cpr[y][0] * r.n; n += r.n; }
    if (n) out[y] = [s / n, s / n, s / n];
  }
  return out;
}

/** Share of revisions by reason for a reverse with this diagnosis (Table SSR145), largest first. */
export function revisionReasons(dx) {
  const R = REG.classes.reverse.reasons;
  const i = R.cols.indexOf(dx);
  if (i < 0) return null;
  const total = REG.classes.reverse.dx[dx].nrev;   // all revisions for this diagnosis (the table lists the commonest reasons)
  return R.rows.map((r) => ({ reason: r[0], n: r[1 + i], share: r[1 + i] / total })).sort((a, b) => b.n - a.n);
}
