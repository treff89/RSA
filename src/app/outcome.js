// Outcome tab: the patient form and the likely-outcome summary (src/outcome/guide.js). Returns HTML strings built
// from the app's own text and escaped values; no inline styles (CSP).
import { esc } from './panel.js';

const SEX = [['', '—'], ['female', 'Female'], ['male', 'Male']];
const ASA = [['', '—'], ['1', 'ASA 1'], ['2', 'ASA 2'], ['3', 'ASA 3'], ['4', 'ASA 4']];
const INDICATION = [
  ['', 'Choose…'], ['cta', 'Cuff tear arthropathy'], ['mrct', 'Massive irreparable cuff tear, no arthritis'],
  ['oa', 'Osteoarthritis'], ['fracture', 'Acute proximal humeral fracture'], ['sequelae', 'Fracture sequelae'],
  ['inflammatory', 'Inflammatory arthritis'], ['avn', 'Osteonecrosis'], ['revision', 'Revision of a failed replacement'],
];
const WALCH = [['', '—'], ['A1', 'A1'], ['A2', 'A2'], ['B1', 'B1'], ['B2', 'B2'], ['B3', 'B3'], ['C', 'C'], ['D', 'D']];
const PROCEDURE = [['reverse', 'Reverse'], ['tsa', 'Anatomic, stemmed'], ['stemless', 'Anatomic, stemless'], ['hemi', 'Hemiarthroplasty']];
const PROC_LABEL = { reverse: 'reverse replacement', tsa: 'stemmed anatomic replacement', stemless: 'stemless anatomic replacement', hemi: 'hemiarthroplasty' };

const fmt = (v) => (v >= 10 ? v.toFixed(0) : v.toFixed(1));

function refLinks(r) {
  const list = (Array.isArray(r) ? r : [r]).filter(Boolean);
  return list.map((x) => `<span class="oc-ref" title="${esc((x.quotes || []).join(' … '))}">${esc(x.cite || x.doi)}${x.n ? `, n = ${x.n}` : ''} <span class="doi">doi:${esc(x.doi)}</span></span>`).join('; ');
}

const itemHtml = (it) => `<li class="${it.dir > 0 ? 'worse' : it.dir < 0 ? 'better' : 'neutral'}"><b>${esc(it.label)}</b>${it.effect ? ` <span class="oc-eff">${esc(it.effect)}</span>` : ''}<br>${esc(it.text)}<br><span class="oc-src">${refLinks(it.ref)}</span></li>`;

export function outcomeForm(clinical, type) {
  const c = clinical;
  const sel = (id, opts) => `<select data-clin="${id}">${opts.map(([v, t]) => `<option value="${v}"${String(c[id] ?? '') === v ? ' selected' : ''}>${t}</option>`).join('')}</select>`;
  const chk = (id, label) => `<label class="check"><input type="checkbox" data-clin="${id}"${c[id] ? ' checked' : ''}><span>${label}</span></label>`;
  return `<div class="clin oc-form">
    <div class="oc-row">
      <label><span>Age</span><input type="number" min="18" max="110" data-clin="age" value="${esc(c.age ?? '')}" placeholder="years"></label>
      <label><span>Sex</span>${sel('sex', SEX)}</label>
      <label><span>BMI</span><input type="number" min="12" max="80" step="0.1" data-clin="bmi" value="${esc(c.bmi ?? '')}" placeholder="kg/m²"></label>
      <label><span>ASA</span>${sel('asa', ASA)}</label>
    </div>
    <label><span>Indication</span>${sel('indication', INDICATION)}</label>
    ${type === 'native' ? `<label><span>Planned replacement</span>${sel('procedure', PROCEDURE)}</label>` : ''}
    <div class="oc-checks">
      ${chk('osteoporosis', 'Osteoporosis')}${chk('inflammatory', 'Inflammatory arthritis')}${chk('priorSurgery', 'Previous surgery on this shoulder')}${chk('smoker', 'Current smoker')}${chk('diabetes', 'Diabetes')}${chk('depression', 'Depression')}${chk('chronicPain', 'Chronic pain')}${chk('workersComp', "Workers' compensation")}
    </div>
    <details class="oc-imp"><summary>Other imaging (CT / MRI)</summary><div class="oc-checks">
      ${type === 'native' ? `<label><span>Walch glenoid type</span>${sel('walch', WALCH)}</label>` : ''}${chk('glenoidBoneLoss', 'Glenoid bone loss')}${chk('teresMinor', 'Teres minor absent or atrophic')}
    </div></details>
    ${type !== 'pyc' && (type === 'reverse' || c.procedure === 'reverse' || !c.procedure) ? `<details class="oc-imp"><summary>Reverse implant (for the dislocation estimate)</summary><div class="oc-checks">
      ${chk('cemented', 'Cemented stem')}${chk('bigGlenosphere', 'Glenosphere over 40 mm')}${chk('latGlenosphere', 'Expanded / lateral-offset glenosphere')}
    </div></details>` : ''}
  </div>`;
}

export function outcomeView(g, clinical, type) {
  let html = outcomeForm(clinical, type);
  if (!g.ready) {
    html += '<p class="note">Enter age, sex and indication to see the likely outcome. Everything else is optional and refines it.</p>';
    return html;
  }
  html += `<p class="oc-for">Likely outcome of a <b>${PROC_LABEL[g.proc]}</b>${g.postop ? ' (this film)' : ' (planned)'} — published numbers for patients like this, not a validated individual prediction.</p>`;
  // revision
  const r = g.revision, extra = (g.revisionExtra || []).map(itemHtml).join('');
  if (r) {
    const base5 = r.base['5'] && r.base['5'][0], base10 = r.base['10'] && r.base['10'][0];
    const e5 = r.est['5'], e10 = r.est['10'];
    const tone = e5 != null && base5 ? (e5 > 1.5 * base5 ? 'out' : e5 > 1.15 * base5 ? 'borderline' : e5 < 0.8 * base5 ? 'good' : 'pending') : 'pending';
    html += `<section class="oc-sec"><h3>Revision</h3>
      <div class="oc-big ${tone}"><span class="oc-num">${e5 != null ? `${fmt(e5)}%` : '—'}</span><span class="oc-lab">at 5 years${e10 != null ? ` · <b>${fmt(e10)}%</b> at 10` : ''}</span></div>
      <p class="oc-txt">Registry average for a primary ${esc(r.label.toLowerCase())} for ${esc(r.dxLabel)}: ${base5 != null ? `${fmt(base5)}% at 5 years` : '—'}${base10 != null ? `, ${fmt(base10)}% at 10` : ''} (${r.n.toLocaleString('en-GB')} replacements).${r.factors.length ? ` Adjusted for ${r.factors.map((f) => `${esc(f.label)} (×${(f.ratio['5'] ?? Object.values(f.ratio)[0]).toFixed(2)})`).join(', ')}.` : ''}</p>
      ${g.reasons ? `<p class="oc-txt">Commonest reasons for revising a reverse for ${esc(r.dxLabel)}: ${g.reasons.slice(0, 4).map((x) => `${esc(x.reason.toLowerCase())} ${(100 * x.share).toFixed(0)}%`).join(', ')} of revisions.</p>` : ''}
      <p class="oc-src">AOANJRR 2026 shoulder supplementary report, Tables ${esc([r.table, ...new Set(r.factors.map((f) => f.row.table))].join(', '))}. Factor ratios are the registry's own figures within this diagnosis, multiplied together.</p>
      ${extra ? `<ul class="oc-items">${extra}</ul>` : ''}
    </section>`;
  } else if (g.revisionNote || extra) html += `<section class="oc-sec"><h3>Revision</h3>${g.revisionNote ? `<p class="oc-txt">${esc(g.revisionNote)}</p>` : ''}${extra ? `<ul class="oc-items">${extra}</ul>` : ''}</section>`;
  for (const s of g.sections) {
    html += `<section class="oc-sec"><h3>${esc(s.title)}</h3>`;
    if (s.estimate) html += `<div class="oc-big ${s.estimate.odds >= 3 ? 'out' : s.estimate.odds >= 1.7 ? 'borderline' : 'pending'}"><span class="oc-num">${fmt(s.estimate.value)}${s.estimate.unit}</span><span class="oc-lab">${esc(s.estimate.text)}</span></div>${s.estimate.ref ? `<p class="oc-src">${refLinks(s.estimate.ref)}</p>` : ''}`;
    if (s.baseline) html += `<p class="oc-txt">${esc(s.baseline.text)}</p><p class="oc-src">${refLinks(s.baseline.ref)}</p>`;
    if (s.items.length) {
      html += `<ul class="oc-items">${s.items.map(itemHtml).join('')}</ul>`;
    }
    html += '</section>';
  }
  html += `<section class="ap-sec caveats"><h3>Read this before relying on it</h3><ul>${g.caveats.map((c) => `<li>${esc(c)}</li>`).join('')}</ul></section>`;
  return html;
}
