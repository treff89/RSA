// Likely outcome: a transparent summary of published numbers for this patient and this film. Registry revision risk
// (src/outcome/risk.js), absolute complication rates from large series, and the published effect of each patient
// factor and radiographic parameter, every one with its source. It is NOT a validated individual prediction model:
// no model combining all of these exists, and where effects are combined the assumption is stated.
import { revisionRisk, revisionReasons } from './risk.js';
import { EV, BASE, DISLOCATION_BY_RF } from './evidence.js';

const n = (x) => Number.isFinite(x);
const num = (x) => (x === '' || x == null ? NaN : Number(x));
const item = (label, dir, text, ref, extra = {}) => ({ label, dir, text, ref, ...extra });   // dir: +1 worse, −1 better, 0 neutral

/** Which replacement the outcome is for: the implant on a post-op film, the reader's plan on a pre-op film. */
export function procedureFor(type, clinical) {
  if (type === 'reverse') return 'reverse';
  if (type === 'pyc') return 'hemi';
  return ['reverse', 'tsa', 'stemless', 'hemi'].includes(clinical.procedure) ? clinical.procedure : 'reverse';
}

/**
 * type: 'reverse' | 'pyc' | 'native' (the film); clinical: { age, sex, bmi, asa, indication, procedure, osteoporosis,
 * inflammatory, priorSurgery, smoker, diabetes, cemented, bigGlenosphere, latGlenosphere }; values: { id: number }
 * measured on this film (lsa, dsa, ahd, csa, …); findings: { id: option value } (notching, hamada, …).
 */
export function outcomeGuide({ type, clinical = {}, values = {}, findings = {} }) {
  const c = { ...clinical, age: num(clinical.age), bmi: num(clinical.bmi), asa: num(clinical.asa) };
  const proc = procedureFor(type, c);
  const postop = type !== 'native';
  const out = { proc, postop, type, sections: [], caveats: [] };
  const filled = n(c.age) && c.sex && c.indication;

  // ── revision (registry) ──
  const rev = revisionRisk(proc, { indication: c.indication, age: c.age, sex: c.sex, asa: c.asa, bmi: c.bmi });
  out.revision = rev;
  if (rev && proc === 'reverse') out.reasons = revisionReasons(rev.dx);
  out.revisionExtra = [];
  if (proc === 'reverse' && c.indication === 'sequelae') out.revisionExtra.push(item('Fracture sequelae', 1, EV.sequelaeNjr.text, EV.sequelaeNjr.ref));
  if (c.depression) out.revisionExtra.push(item('Depression', 1, EV.depression.text, EV.depression.ref, { effect: 'OR 1.92' }));
  if (!rev && c.indication) out.revisionNote = c.indication === 'sequelae' || c.indication === 'revision'
    ? 'The registry tables used here cover primary replacements for osteoarthritis, cuff arthropathy, acute fracture and a few rarer diagnoses; fracture sequelae and revision surgery are not separated, and both carry a higher risk of further revision than primary surgery for arthritis.'
    : 'No registry figures for this diagnosis and replacement.';

  if (proc === 'reverse') {
    out.sections.push(dislocation(c));
    out.sections.push(stressFracture(c, values, postop));
    out.sections.push(infection(c));
  } else {
    out.sections.push(infection(c, proc));
  }
  out.sections.push(fn(c, proc, type, values, findings));
  if (postop && proc === 'reverse') out.sections.push(reverseFilm(c, values, findings));
  if (postop && proc === 'hemi') out.sections.push(hemiFilm(c, values, findings));
  if (!postop) out.sections.push(preopFilm(c, values, findings, proc));
  out.sections = out.sections.filter((s) => s && (s.items.length || s.estimate || s.baseline));

  out.ready = !!filled;
  out.caveats = [
    'Population averages from registries and large series, adjusted for the factors entered. They describe groups of patients like this one, not this patient.',
    'Where several factors are combined their effects are multiplied, which assumes they act independently. The published studies each adjusted for different things.',
    postop ? 'Radiographic parameters were measured on this film; the studies measured them on calibrated true AP films. A rotated or projected film changes them.' : 'Imaging findings come from this pre-operative film and the gradings you entered.',
    'Implant design, surgical technique and surgeon volume change all of these numbers and are not modelled.',
  ];
  return out;
}

// ── dislocation after reverse: absolute rate by number of risk factors (Parsons 2024, single onlay design) ──
function dislocation(c) {
  const rf = [];
  if (c.sex === 'male') rf.push('male');
  if (n(c.age) && c.age <= 67) rf.push('age 67 or under');
  if (n(c.bmi) && c.bmi >= 31) rf.push('BMI 31 or more');
  if (c.cemented) rf.push('cemented stem');
  if (c.bigGlenosphere) rf.push('glenosphere over 40 mm');
  if (c.latGlenosphere) rf.push('expanded / lateral-offset glenosphere');
  const k = Math.min(6, rf.length);
  const s = { id: 'dislocation', title: 'Dislocation', items: [] };
  s.estimate = { value: DISLOCATION_BY_RF.rates[k], unit: '%', text: `${rf.length ? `${rf.length} of the 6 risk factors (${rf.join(', ')})` : 'none of the 6 risk factors'} — dislocation in ${DISLOCATION_BY_RF.rates[k]}% of such patients (overall ${DISLOCATION_BY_RF.overall}%).`, ref: DISLOCATION_BY_RF.ref };
  if (c.indication === 'sequelae' || c.indication === 'revision') s.items.push(item('Fracture sequelae / revision surgery', 1, EV.disRevision.text, EV.disRevision.ref));
  if (c.priorSurgery) s.items.push(item('Previous surgery on this shoulder', 1, EV.disPrior.text, EV.disPrior.ref));
  if (n(c.bmi) && c.bmi >= 30) s.items.push(item(`BMI ${c.bmi.toFixed(0)}`, 1, EV.disObese.text, EV.disObese.ref));
  return s;
}

// ── acromial / scapular spine stress fracture (ASES multicentre group) ──
function stressFracture(c, values, postop) {
  const s = { id: 'stressfx', title: 'Acromial / scapular spine stress fracture', items: [] };
  const anchor = c.indication === 'oa' ? BASE.sfOA : (c.indication === 'cta' || c.indication === 'mrct') ? BASE.sfCuff : BASE.sfAll;
  let odds = 1;
  const add = (cond, key, label) => { if (!cond) return; const e = EV[key]; odds *= e.or; s.items.push(item(label, 1, e.text, e.ref, { effect: `OR ${e.or}` })); };
  add(c.inflammatory || c.indication === 'inflammatory', 'sfInflam', 'Inflammatory arthritis');
  add(c.indication === 'mrct', 'sfMrct', 'Massive cuff tear');
  add(c.indication === 'cta', 'sfCta', 'Cuff tear arthropathy');
  add(c.osteoporosis, 'sfOsteo', 'Osteoporosis');
  add(c.priorSurgery, 'sfPrior', 'Previous shoulder surgery');
  add(c.sex === 'female', 'sfFemale', 'Female');
  if (n(c.age) && c.age >= 75) s.items.push(item(`Age ${c.age}`, 1, EV.sfAge.text, EV.sfAge.ref, { effect: 'OR 1.02 / year' }));
  if (postop && n(values.lsa)) {
    const hi = values.lsa > 95;
    s.items.push(item(`LSA ${values.lsa.toFixed(0)}° on this film`, hi ? 1 : 0, EV.sfLsa.text, EV.sfLsa.ref));
  }
  s.estimate = { value: anchor.value, unit: '%', text: `${anchor.label}: ${anchor.value}%. ${odds > 1.01 ? `The factors marked below multiply the odds by about ${odds.toFixed(1)} against a patient without them${odds >= 3 ? ' — well above average' : odds >= 1.7 ? ' — above average' : ''}.` : 'None of the published risk factors entered.'}`, ref: anchor.ref, odds };
  return s;
}

// ── periprosthetic infection ──
function infection(c, proc = 'reverse') {
  const s = { id: 'infection', title: 'Infection', items: [] };
  if (proc === 'reverse') s.estimate = { value: c.sex === 'male' ? BASE.pjiMen.value : BASE.pji.value, unit: '%', text: c.sex === 'male' ? BASE.pjiMen.label : BASE.pji.label, ref: BASE.pji.ref };
  if (c.sex === 'male') s.items.push(item('Male', 1, EV.pjiMale.text, EV.pjiMale.ref, { effect: `OR ${EV.pjiMale.or}` }));
  if (n(c.bmi) && c.bmi >= 40) s.items.push(item(`BMI ${c.bmi.toFixed(0)}`, 1, EV.pjiBmi40.text, EV.pjiBmi40.ref, { effect: `OR ${EV.pjiBmi40.or}` }));
  else if (n(c.bmi) && c.bmi >= 30) s.items.push(item(`BMI ${c.bmi.toFixed(0)}`, 1, EV.pjiBmi30.text, EV.pjiBmi30.ref, { effect: `OR ${EV.pjiBmi30.or}` }));
  if (n(c.bmi) && c.bmi >= 30) s.items.push(item('Obesity: conflicting evidence', 0, EV.pjiObeseConflict.text, EV.pjiObeseConflict.ref));
  if (c.priorSurgery) s.items.push(item('Previous surgery on this shoulder', 1, EV.pjiPrior.text, EV.pjiPrior.ref, { effect: `OR ${EV.pjiPrior.or}` }));
  if (c.diabetes) s.items.push(item('Diabetes', 1, EV.pjiDiabetes.text, EV.pjiDiabetes.ref, { effect: 'OR 1.32' }));
  if (c.inflammatory || c.indication === 'inflammatory') s.items.push(item('Inflammatory arthritis', 1, EV.pjiRA.text, EV.pjiRA.ref, { effect: 'OR 1.59' }));
  if (c.depression) s.items.push(item('Depression', 1, EV.depression.text, EV.depression.ref, { effect: 'OR 1.41' }));
  if (c.smoker && EV.complSmoker) s.items.push(item('Smoker', 1, EV.complSmoker.text, EV.complSmoker.ref, { effect: `OR ${EV.complSmoker.or}` }));
  return s;
}

// ── function: what patients like this typically reach, and what moves it ──
function fn(c, proc, type, values, findings) {
  const s = { id: 'function', title: 'Function', items: [] };
  const b = BASE.fn[`${proc}:${c.indication}`] || BASE.fn[`${proc}:*`];
  if (b) s.baseline = b;
  if (proc === 'reverse' || proc === 'tsa' || proc === 'stemless') {
    // one adjusted regression (1-year Penn Shoulder Score): sum the coefficients that apply
    const P = EV.penn.coef, parts = [];
    const add = (cond, k, label) => { if (cond) parts.push([label, P[k]]); };
    add(c.workersComp, 'workersComp', "workers' compensation");
    add(c.smoker, 'smoker', 'current smoker');
    add(proc === 'reverse' && c.indication === 'cta', 'cta', 'cuff tear arthropathy (vs osteoarthritis)');
    add(c.priorSurgery, 'priorSurgery', 'previous surgery');
    add(c.chronicPain, 'chronicPain', 'chronic pain');
    add(c.sex === 'female', 'female', 'female');
    if (n(c.age)) parts.push([`age ${c.age} (vs 70)`, +(P.agePer12 * (c.age - 70) / 12).toFixed(1)]);
    if (c.glenoidBoneLoss) parts.push(['glenoid bone loss', P.glenoidBoneLoss]);
    const tot = parts.reduce((a, [, v]) => a + v, 0);
    if (parts.some(([, v]) => Math.abs(v) >= 1)) s.items.push(item(`Adjusted model: ${tot >= 0 ? '+' : '−'}${Math.abs(tot).toFixed(1)} points`, tot <= -5 ? 1 : tot >= 3 ? -1 : 0,
      `One-year Penn Shoulder Score (0–100) against a 70-year-old with none of these factors, from one adjusted regression of 1042 replacements: ${parts.map(([l, v]) => `${l} ${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(1)}`).join(', ')}. The minimal clinically important difference of shoulder scores is about 10–12 points.`, EV.penn.ref));
  }
  if (proc === 'reverse') {
    if (c.smoker) s.items.push(item('Smoker', 1, EV.fnSmokerAses.text, EV.fnSmokerAses.ref));
    if (c.teresMinor) s.items.push(item('Teres minor absent or atrophic', 1, EV.teresMinor.text, EV.teresMinor.ref));
    if (c.sex === 'male') s.items.push(item('Male', -1, EV.fnMale.text, EV.fnMale.ref));
    else if (c.sex === 'female') s.items.push(item('Female', 1, EV.fnMale.text, EV.fnMale.ref));
    if (n(c.age) && c.age < 65) s.items.push(item(`Age ${c.age}`, 1, EV.fnYoung.text, EV.fnYoung.ref));
    if (c.priorSurgery) s.items.push(item('Previous surgery on this shoulder', 1, EV.fnPrior.text, EV.fnPrior.ref));
    if (c.indication === 'revision') s.items.push(item('Revision of a failed replacement', 1, EV.fnRevision.text, EV.fnRevision.ref));
    if (c.indication === 'fracture') s.items.push(item('Acute fracture', 1, EV.fnFracture.text, EV.fnFracture.ref));
  }
  if (n(c.bmi) && c.bmi >= 40 && EV.fnBmi40) s.items.push(item(`BMI ${c.bmi.toFixed(0)}`, 1, EV.fnBmi40.text, EV.fnBmi40.ref));
  for (const e of (EV.fnExtra || [])) if (e.when(c, proc, values, findings)) s.items.push(item(e.label(c, values, findings), e.dir, e.text, e.ref));
  return s;
}

// ── the post-op reverse film ──
function reverseFilm(c, values, findings) {
  const s = { id: 'film', title: 'This film', items: [] };
  for (const e of (EV.reverseFilm || [])) {
    const r = e.when(c, values, findings);
    if (r) s.items.push(item(r.label, r.dir, r.text || e.text, e.ref));
  }
  return s;
}

function hemiFilm(c, values, findings) {
  const s = { id: 'film', title: 'This film', items: [] };
  for (const e of (EV.hemiFilm || [])) {
    const r = e.when(c, values, findings);
    if (r) s.items.push(item(r.label, r.dir, r.text || e.text, e.ref));
  }
  return s;
}

function preopFilm(c, values, findings, proc) {
  const s = { id: 'film', title: 'This pre-operative film', items: [] };
  for (const e of (EV.preopFilm || [])) {
    const r = e.when(c, values, findings, proc);
    if (r) s.items.push(item(r.label, r.dir, r.text || e.text, e.ref));
  }
  return s;
}
