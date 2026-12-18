// Pyrocarbon (or any) humeral head hemiarthroplasty — true AP radiograph. Centred on the overstuffing question.
import { shape } from '../core.js';
import { angleAt, signedDistToLine, projectOnLine } from '../geom.js';
import {
  C, HELP, STEM_FINDINGS, lateral, supInf, shaftAxis, varusAngle, proxDist, anatomicCircle, medLat, postureMetrics,
  sub, add, mul, dot, unit, perp, dist,
} from './xray-common.js';

const G_OVER = 'Head size & position (overstuffing)';
const G_JOINT = 'Joint';
const G_HUM = 'Stem';
const G_SCH = 'Medialisation & upward migration (Schippers)';

/**
 * Schippers' orthonormal frame: x = supraspinatus fossa line (unit, pointing lateral); y = its perpendicular through
 * the lateral acromion (pointing up); O = their intersection. OX = how far the medial edge of the head lies medial
 * of O along x; OY = how far the top of the head lies above O along y (px). d = shaft diameter (px).
 */
export function schippers(ctx) {
  const { head, ssf, acr, shaftD } = ctx.L;
  if (!head || !ssf || !acr || !shaftD) return null;
  const f = medLat(ssf, ctx);
  const x = unit(sub(f.b, f.a));
  let y = perp(x);
  if (y.y > 0) y = mul(y, -1);
  const O = add(f.a, mul(x, dot(sub(acr, f.a), x)));
  const c = C(head);
  const OX = dot(sub(O, c), x) + head.r;
  const OY = dot(sub(c, O), y) + head.r;
  const d = dist(shaftD.a, shaftD.b);
  return d > 0 ? { O, x, y, OX, OY, d, Xp: add(O, mul(x, -OX)), Yp: add(O, mul(y, OY)) } : null;
}


/** Humeral axis pointing distal: shaft axis if the canal lines exist, else the stem axis, else image vertical. */
export function humeralAxis(ctx) {
  const { canalM, canalD, stem } = ctx.L;
  if (canalM && canalD) return shaftAxis(canalM, canalD).dir;
  if (stem) { const t = proxDist(stem); return unit(sub(t.b, t.a)); }
  return { x: 0, y: 1 };
}

/** Deviation of the prosthetic head centre from the anatomic (best-fit) centre, in the humeral frame (px). */
export function corDeviation(ctx) {
  const anat = anatomicCircle(ctx);
  if (!anat) return null;
  const d = sub(C(ctx.L.head), { x: anat.cx, y: anat.cy });
  const ax = humeralAxis(ctx);
  let med = { x: -ax.y, y: ax.x };
  if (dot(med, lateral(ctx)) > 0) med = mul(med, -1);
  return { anat, total: Math.hypot(d.x, d.y), medial: dot(d, med), superior: -dot(d, ax) };
}

const dirWords = (dev, mmPerPx) => {
  const parts = [];
  const m = dev.medial * mmPerPx, s = dev.superior * mmPerPx;
  if (Math.abs(m) >= 0.5) parts.push(`${Math.abs(m).toFixed(1)} mm ${m > 0 ? 'medial' : 'lateral'}`);
  if (Math.abs(s) >= 0.5) parts.push(`${Math.abs(s).toFixed(1)} mm ${s > 0 ? 'superior' : 'inferior'}`);
  return parts.join(', ');
};

export default {
  id: 'pyc-ap',
  title: 'Pyrocarbon hemiarthroplasty — AP radiograph',
  short: 'Hemi · AP',
  modality: 'xray',
  implant: 'pyc',
  view: 'ap',
  calibration: {
    landmark: 'head',
    label: 'Prosthetic head diameter',
    sizes: [37, 39, 40, 41, 42, 43, 44, 45, 46, 48, 50, 52, 54],
    hint: 'From the operation note or implant sticker. The head is a sphere segment, so its outline gives true scale whatever the projection. A pyrocarbon head\'s outer shell is less radiopaque than its graphite core: if the circle follows the core, distances come out slightly too large.',
  },
  landmarks: [
    { id: 'head', kind: 'circle', label: 'Prosthetic head outline', group: 'Implant', help: 'Circle fitted to the articular surface of the prosthetic head.', auto: true },
    { id: 'stem', kind: 'line', label: 'Humeral stem axis', group: 'Implant', help: 'Centre line of the stem (leave out for a stemless implant).', auto: true, optional: true },
    { id: 'pcA', kind: 'point', label: 'Best-fit circle 1 — lateral cortex', group: 'Native anatomy', help: 'The most lateral point of the greater tuberosity\'s outer cortex — in the published diagrams about level with the head centre, above where the tuberosity narrows into the shaft. First of three preserved landmarks that define the native head circle.' },
    { id: 'pcB', kind: 'point', label: 'Best-fit circle 2 — cuff footprint', group: 'Native anatomy', help: 'Medial edge of the rotator-cuff footprint on the greater tuberosity (the junction of tuberosity and head / implant collar).' },
    { id: 'pcC', kind: 'point', label: 'Best-fit circle 3 — medial calcar', group: 'Native anatomy', help: 'Medial calcar at the inferior end of the articular margin (where the neck cut meets the medial cortex).' },
    { id: 'gts', kind: 'point', label: 'Greater tuberosity — top', group: 'Native anatomy', help: HELP.gts },
    { id: 'acu', kind: 'point', label: 'Acromion undersurface', group: 'Scapula', help: HELP.acu },
    { id: 'sgt', kind: 'point', label: 'Superior glenoid rim', group: 'Scapula', help: HELP.sgt },
    { id: 'igr', kind: 'point', label: 'Inferior glenoid rim', group: 'Scapula', help: HELP.igr },
    { id: 'acr', kind: 'point', label: 'Lateral acromion', group: 'Scapula', help: HELP.acr, optional: true },
    { id: 'ssf', kind: 'line', label: 'Supraspinatus fossa floor', group: 'Scapula', help: HELP.ssf, optional: true },
    { id: 'shaftD', kind: 'line', label: 'Shaft diameter at the calcar', group: 'Native anatomy', optional: true, help: 'Outer diameter of the humeral shaft, lateral cortex to medial cortex, at the inflexion point of the calcar (where the medial curve of the metaphysis straightens into the shaft). The ruler for Schippers\' medialisation and upward migration.' },
    { id: 'canalM', kind: 'line', label: 'Canal width — metaphysis', group: 'Stem fit', help: HELP.canalM, optional: true },
    { id: 'stemM', kind: 'line', label: 'Stem width — metaphysis', group: 'Stem fit', help: HELP.stemM, optional: true, auto: true },
    { id: 'canalD', kind: 'line', label: 'Canal width — near tip', group: 'Stem fit', help: HELP.canalD, optional: true },
    { id: 'stemD', kind: 'line', label: 'Stem width — near tip', group: 'Stem fit', help: HELP.stemD, optional: true, auto: true },
  ],

  metrics: [
    {
      id: 'corDev', label: 'Centre-of-rotation deviation from anatomic', unit: 'mm', group: G_OVER, scale: true,
      needs: ['head', 'pcA', 'pcB', 'pcC'],
      compute: (ctx) => { const d = corDeviation(ctx); return d ? d.total * ctx.mm : NaN; },
      format: (v, ctx) => { const d = corDeviation(ctx); const w = d ? dirWords(d, ctx.mm) : ''; return `${v.toFixed(1)} mm${w ? ` (${w})` : ''}`; },
      target: '≤ 3 mm', gauge: { min: 0, max: 10 }, evidence: 'published', refs: ['alolabi2014', 'cointat2022', 'droz2026', 'geervliet2019', 'youderian2014'],
      what: 'Distance between the centre of the prosthetic head and the centre of the native head, reconstructed as the best-fit circle through three preserved landmarks (lateral tuberosity cortex, cuff footprint, medial calcar). The direction is given in the humeral frame.',
      caveat: 'The 3 mm limit was set by the authors of the method as a clinically significant outlier, not derived from outcomes; a pyrocarbon series later found worse function and more revisions beyond it, and a resurfacing series put its revision cut-off at 5.8 mm. A 2026 pyrocarbon series used 2 mm and called 46% of its shoulders overstuffed; 58% of those whose glenoid erosion progressed were among them. Needs a true AP in neutral rotation: a rotated film can fake several millimetres of deviation.',
      bands: [
        { upTo: 3.0001, status: 'good', tag: 'Anatomic', say: 'The prosthetic centre of rotation is within 3 mm of the reconstructed native centre — the usual definition of an anatomic reconstruction (about 70% of pyrocarbon hemiarthroplasties achieved it in one series).' },
        { status: 'out', tag: 'Non-anatomic', say: (v, ctx) => {
          const d = corDeviation(ctx);
          const over = d && (d.medial * ctx.mm > 1.5 || d.superior * ctx.mm > 1.5);
          return `The prosthetic centre of rotation is more than 3 mm from the reconstructed native centre${d ? ` (${dirWords(d, ctx.mm)})` : ''}. ` + (over
            ? 'A centre displaced medially or superiorly means the articular surface stands proud of where the native one was — the geometry of an overstuffed joint.'
            : 'The displacement is not in the medial/superior direction, so it points to a low or lateral head rather than overstuffing.');
        } },
      ],
      draw: (ctx) => {
        const d = corDeviation(ctx);
        if (!d) return [];
        const a = { x: d.anat.cx, y: d.anat.cy };
        return [shape.circle(a, d.anat.r, { dash: true }), shape.dim(a, C(ctx.L.head))];
      },
    },
    {
      id: 'headSize', label: 'Head diameter vs native best-fit circle', unit: 'mm', group: G_OVER, scale: true,
      needs: ['head', 'pcA', 'pcB', 'pcC'],
      compute: (ctx) => { const a = anatomicCircle(ctx); return a ? 2 * (ctx.L.head.r - a.r) * ctx.mm : NaN; },
      format: (v) => `${v > 0 ? '+' : ''}${v.toFixed(1)} mm`,
      target: 'within ±4 mm', gauge: { min: -10, max: 10 }, evidence: 'pragmatic', refs: ['boileau2026', 'youderian2014', 'iannotti1992', 'harryman1995'],
      what: 'Prosthetic head diameter minus the diameter of the native best-fit circle. Positive = the implant curves on a larger circle than the native head did.',
      caveat: 'The ±4 mm band is pragmatic (one or two head sizes; native head radius is 24 ± 2 mm). The published series define oversizing in their own ways, so use this as a flag, not a diagnosis.',
      bands: [
        { upTo: -4, status: 'borderline', tag: 'Smaller', say: 'The head curves on a clearly smaller circle than the native head — undersized, which trades stuffing for a smaller contact area and less cuff tension.' },
        { upTo: 4.0001, status: 'good', tag: 'Matched', say: 'The head diameter matches the native best-fit circle to within one or two sizes.' },
        { status: 'borderline', tag: 'Larger', say: 'The head curves on a clearly larger circle than the native head. Oversizing is what matters most with pyrocarbon: in the largest series an oversized head carried about 3.5 times the odds of glenoid erosion and a revision rate of 25% against 1.3%.' },
      ],
    },
    {
      id: 'hh', label: 'Head height above greater tuberosity', unit: 'mm', group: G_OVER, scale: true,
      needs: ['head', 'gts'],
      compute: (ctx) => {
        const ax = humeralAxis(ctx);
        const apex = add(C(ctx.L.head), mul(ax, -ctx.L.head.r));
        return dot(sub(ctx.L.gts, apex), ax) * ctx.mm;
      },
      target: '5–11 mm', gauge: { min: -5, max: 20 }, evidence: 'descriptive', refs: ['iannotti1992', 'nyffeler2004'],
      what: 'Distance, along the humeral axis, from the top of the prosthetic head down to the top of the greater tuberosity. In native shoulders the head stands about 8 mm (SD 3) above the tuberosity.',
      caveat: 'The bands are the native mean ± 1 and ± 2 SD, not outcome-derived cut-offs. External rotation of the arm hides the tuberosity and inflates the value.',
      bands: [
        { upTo: 2, status: 'out', tag: 'Head low', say: 'The head barely clears, or sits below, the greater tuberosity: the tuberosity will meet the acromion before the head does, and the cuff lever arm is shortened.' },
        { upTo: 5, status: 'borderline', tag: 'Slightly low', say: 'The head stands lower over the tuberosity than in most native shoulders.' },
        { upTo: 11.0001, status: 'good', tag: 'Anatomic', say: 'The head stands above the tuberosity by an anatomic amount.' },
        { upTo: 14.5, status: 'borderline', tag: 'Slightly high', say: 'The head stands higher over the tuberosity than in most native shoulders — a proud stem or a thick head.' },
        { status: 'out', tag: 'Head high', say: 'The head stands far above the tuberosity. In cadaveric work a head set 5 mm too high cost 10° of abduction and 10 mm cost 16°, and it tightens the superior cuff.' },
      ],
      draw: (ctx) => {
        const ax = humeralAxis(ctx);
        const apex = add(C(ctx.L.head), mul(ax, -ctx.L.head.r));
        const foot = add(apex, mul(ax, dot(sub(ctx.L.gts, apex), ax)));
        return [shape.dim(apex, foot), shape.line(foot, ctx.L.gts, { dash: true })];
      },
    },
    {
      id: 'medOff', label: 'Head centre medial to shaft axis', unit: 'mm', group: G_OVER, scale: true,
      needs: ['head', 'canalM', 'canalD'],
      compute: (ctx) => {
        const s = shaftAxis(ctx.L.canalM, ctx.L.canalD);
        return -signedDistToLine(C(ctx.L.head), s.a, s.b, lateral(ctx)) * ctx.mm;
      },
      gauge: { min: -5, max: 20 }, evidence: 'descriptive', refs: ['boileau1997'],
      what: 'Perpendicular distance from the head centre to the humeral shaft axis; positive = medial. The native head centre lies about 7 mm medial to the canal axis.',
      caveat: 'Descriptive. Depends on the two canal-width lines defining the shaft axis well.',
      bands: [{ status: 'info', tag: '', say: 'Compare with the native average of about 7 mm (range roughly 3–11 mm). A much larger medial offset means the head has been pushed towards the glenoid.' }],
    },

    {
      id: 'ahd', label: 'Acromiohumeral distance', unit: 'mm', group: G_JOINT, scale: true,
      needs: ['acu', 'head'],
      compute: (ctx) => (dist(ctx.L.acu, C(ctx.L.head)) - ctx.L.head.r) * ctx.mm,
      target: '≥ 7 mm', gauge: { min: 0, max: 16 }, evidence: 'published', refs: ['saupe2006', 'goutallier2011'],
      what: 'Shortest distance from the undersurface of the acromion to the prosthetic head.',
      caveat: 'The 7 mm cut-off is from native shoulders. After a hemiarthroplasty, a value that falls between films is more telling than the number itself.',
      bands: [
        { upTo: 5, status: 'out', tag: 'Superior migration', say: 'The head has migrated up under the acromion. After a hemiarthroplasty this means the superior cuff is not holding the head down — cuff failure or superior glenoid erosion.' },
        { upTo: 7, status: 'borderline', tag: 'Narrowed', say: 'The subacromial space is narrowed (under 7 mm): early superior migration, or a head set too high.' },
        { status: 'good', tag: 'Maintained', say: 'The subacromial space is maintained.' },
      ],
      draw: (ctx) => {
        const c = C(ctx.L.head);
        const u = unit(sub(ctx.L.acu, c));
        return [shape.dim(add(c, mul(u, ctx.L.head.r)), ctx.L.acu)];
      },
    },
    {
      id: 'csa', label: 'Critical shoulder angle', unit: '°', group: G_JOINT,
      needs: ['sgt', 'igr', 'acr'],
      compute: ({ L }) => angleAt(L.sgt, L.igr, L.acr),
      target: '< 35°', gauge: { min: 20, max: 45 }, evidence: 'published', refs: ['tabeayo2022', 'filer2021', 'cerciello2017', 'droz2026', 'moor2013'],
      what: 'Angle at the inferior glenoid rim between the glenoid line (to the superior rim) and the line to the inferolateral acromion. A high angle loads the superior cuff (shear) rather than compressing the joint.',
      caveat: 'The evidence after anatomic replacement is mixed: a registry case-control study tied a CSA of 35° or more to revision (glenoid loosening and cuff tear), a small study found a 2° higher CSA before secondary cuff failure, another found no difference, and in one pyrocarbon series the CSA did not differ with glenoid erosion. Valid only on a true AP with little scapular rotation; glenoid erosion itself changes the angle.',
      bands: [
        { upTo: 35, status: 'good', tag: 'Below 35°', say: 'Below the 35° above which revision for glenoid loosening or cuff tear was more frequent after anatomic replacement in a registry case-control study.' },
        { status: 'borderline', tag: '35° or more', say: 'A CSA of 35° or more carried about 2.4 times the odds of revision (for cuff tear or glenoid loosening) after anatomic replacement in one registry case-control study — a reason to watch the cuff on later films (acromiohumeral distance, upward migration), not a diagnosis.' },
      ],
      draw: ({ L }) => [shape.line(L.igr, L.sgt), shape.line(L.igr, L.acr), shape.arc(L.igr, L.sgt, L.acr)],
    },
    {
      id: 'glenMed', label: 'Head medial to glenoid rim line', unit: 'mm', group: G_JOINT, scale: true,
      needs: ['head', 'sgt', 'igr'],
      compute: (ctx) => {
        const g = supInf({ a: ctx.L.sgt, b: ctx.L.igr });
        return (ctx.L.head.r - signedDistToLine(C(ctx.L.head), g.a, g.b, lateral(ctx))) * ctx.mm;
      },
      gauge: { min: -5, max: 15 }, evidence: 'descriptive', refs: ['garret2024', 'schippers2026', 'griswold2025', 'kleim2024'],
      what: 'How far the head surface lies medial to the line joining the superior and inferior glenoid rim. It grows as the head erodes into the glenoid.',
      caveat: 'No normal value: a native glenoid is a few millimetres deep to begin with. Useful only for comparison between films taken the same way. For pace, one pyrocarbon series measured 0.8 mm of medial erosion in the first year and 1.4 mm in all at five and a half years.',
      bands: [{ status: 'info', tag: '', say: 'Record it and compare with the next film: an increase is medial glenoid erosion. At six years one pyrocarbon series graded erosion moderate in 24% and severe in 8%, with few revisions for it.' }],
      draw: (ctx) => {
        const g = supInf({ a: ctx.L.sgt, b: ctx.L.igr });
        const c = C(ctx.L.head);
        const foot = projectOnLine(c, g.a, g.b);
        const u = unit(sub(foot, c));
        return [shape.ray(g.a, g.b, { dash: true }), shape.dim(foot, add(c, mul(u, ctx.L.head.r)))];
      },
    },

    {
      id: 'schOX', label: 'Head medial edge from acromial line (OX / d)', unit: '%', group: G_SCH,
      needs: ['head', 'ssf', 'acr', 'shaftD'],
      compute: (ctx) => { const k = schippers(ctx); return k ? (k.OX / k.d) * 100 : NaN; },
      format: (v, ctx) => { const k = schippers(ctx); return `${v.toFixed(0)}% of shaft diameter${k && ctx.mm > 0 ? ` (${(k.OX * ctx.mm).toFixed(1)} mm)` : ''}`; },
      gauge: { min: 0, max: 200 }, evidence: 'descriptive', refs: ['schippers2026'],
      what: 'Schippers\' medialisation measure: in a frame made of the supraspinatus fossa line (x) and its perpendicular through the lateral acromion (y, meeting at O), the distance OX from O to the most medial edge of the prosthetic head, divided by the shaft diameter d. An increase between films is medialisation — glenoid erosion.',
      caveat: 'Meaningful only as a change between true AP films in neutral rotation: the single value depends on the patient\'s anatomy. Interobserver ICC 0.96. Open the earlier film to compare.',
      bands: [{ status: 'info', tag: '', say: 'Baseline for comparison. In 64 pyrocarbon heads at a mean 31 months, OX/d rose by 18% (SD 17%) — 0.57% a month; 39% showed almost none, 30% medialised by 1–2% a month.' }],
      draw: (ctx) => {
        const k = schippers(ctx);
        if (!k) return [];
        return [shape.ray(ctx.L.ssf.a, ctx.L.ssf.b, { dash: true }), shape.line(add(k.O, mul(k.y, -k.d)), add(k.O, mul(k.y, 2 * k.d)), { dash: true }), shape.dim(k.O, k.Xp), shape.line(ctx.L.shaftD.a, ctx.L.shaftD.b)];
      },
    },
    {
      id: 'schOY', label: 'Head top above fossa line (OY / d)', unit: '%', group: G_SCH,
      needs: ['head', 'ssf', 'acr', 'shaftD'],
      compute: (ctx) => { const k = schippers(ctx); return k ? (k.OY / k.d) * 100 : NaN; },
      format: (v, ctx) => { const k = schippers(ctx); return `${v.toFixed(0)}% of shaft diameter${k && ctx.mm > 0 ? ` (${(k.OY * ctx.mm).toFixed(1)} mm)` : ''}`; },
      gauge: { min: -50, max: 100 }, evidence: 'descriptive', refs: ['schippers2026'],
      what: 'Schippers\' upward-migration measure: the distance OY, along the perpendicular through the lateral acromion, from the supraspinatus fossa line up to the top of the prosthetic head, divided by the shaft diameter. An increase between films is upward migration.',
      caveat: 'As for OX: a baseline for comparison between films, not a graded value. Interobserver ICC 0.88.',
      bands: [{ status: 'info', tag: '', say: 'Baseline for comparison. In the same series OY/d rose by 13% (SD 14%) — 0.44% a month; 44% showed almost no upward migration.' }],
      draw: (ctx) => {
        const k = schippers(ctx);
        if (!k) return [];
        return [shape.ray(ctx.L.ssf.a, ctx.L.ssf.b, { dash: true }), shape.line(add(k.O, mul(k.y, -k.d)), add(k.O, mul(k.y, 2 * k.d)), { dash: true }), shape.dim(k.O, k.Yp), shape.line(ctx.L.shaftD.a, ctx.L.shaftD.b)];
      },
    },

    {
      id: 'stemAlign', label: 'Stem alignment', unit: '°', group: G_HUM,
      needs: ['stem', 'canalM', 'canalD'],
      compute: (ctx) => varusAngle(ctx.L.stem, shaftAxis(ctx.L.canalM, ctx.L.canalD), ctx),
      format: (v) => (Math.abs(v) < 0.5 ? `${Math.abs(v).toFixed(1)}° (neutral)` : `${Math.abs(v).toFixed(1)}° ${v > 0 ? 'varus' : 'valgus'}`),
      target: 'within 5° of the shaft axis', gauge: { min: -15, max: 15 }, evidence: 'published', refs: ['abdic2021'],
      what: 'Angle between the stem axis and the humeral shaft axis. Varus = stem tip towards the lateral cortex.',
      caveat: 'In an anatomic hemiarthroplasty a varus stem lowers the head and a valgus stem raises it, so read this together with the head height.',
      bands: [
        { upTo: -5, status: 'borderline', tag: 'Valgus', say: 'More than 5° of valgus — this raises and medialises the head, adding to any overstuffing.' },
        { upTo: 5.0001, status: 'good', tag: 'Aligned', say: 'Within 5° of the shaft axis.' },
        { status: 'borderline', tag: 'Varus', say: 'More than 5° of varus — this lowers the head relative to the tuberosity.' },
      ],
      draw: (ctx) => {
        const s = shaftAxis(ctx.L.canalM, ctx.L.canalD), t = proxDist(ctx.L.stem);
        return [shape.ray(s.a, s.b, { dash: true }), shape.line(t.a, t.b)];
      },
    },
    {
      id: 'frM', label: 'Filling ratio — metaphysis', unit: 'ratio', group: G_HUM, needs: ['stemM', 'canalM'],
      compute: ({ L }) => dist(L.stemM.a, L.stemM.b) / dist(L.canalM.a, L.canalM.b),
      target: '< 0.7', gauge: { min: 0.3, max: 1 }, evidence: 'published', refs: ['kramer2024', 'schnetzke2016', 'raiss2019'],
      what: 'Stem width divided by the inner canal width at the metaphysis.',
      caveat: 'The cut-off comes from uncemented short stems.',
      bands: [
        { upTo: 0.7, status: 'good', tag: 'Below 0.7', say: 'Below the filling ratio above which proximal stress shielding became more frequent.' },
        { status: 'borderline', tag: '≥ 0.7', say: 'At or above 0.7 — a risk factor for proximal stress shielding with uncemented stems. Tuberosity thinning is a known finding after pyrocarbon hemiarthroplasty, so follow the tuberosities.' },
      ],
    },
    {
      id: 'frD', label: 'Filling ratio — near tip', unit: 'ratio', group: G_HUM, needs: ['stemD', 'canalD'],
      compute: ({ L }) => dist(L.stemD.a, L.stemD.b) / dist(L.canalD.a, L.canalD.b),
      target: '< 0.7', gauge: { min: 0.3, max: 1 }, evidence: 'published', refs: ['kramer2024', 'schnetzke2016', 'raiss2019'],
      what: 'Stem width divided by the inner canal width near the stem tip.',
      caveat: 'The cut-off comes from uncemented short stems.',
      bands: [
        { upTo: 0.7, status: 'good', tag: 'Below 0.7', say: 'Below the filling ratio above which proximal stress shielding became more frequent.' },
        { status: 'borderline', tag: '≥ 0.7', say: 'At or above 0.7 — a risk factor for proximal stress shielding with uncemented stems.' },
      ],
    },
    ...postureMetrics(['stem']),
  ],

  findings: [
    {
      id: 'glenoidErosion', label: 'Glenoid erosion (Sperling-type grading)', group: G_JOINT, refs: ['sperling2004', 'garret2024', 'boileau2026'],
      help: 'Compare with the first post-operative film.',
      options: [
        { v: 'none', label: 'None', status: 'good', say: 'No glenoid erosion.' },
        { v: 'mild', label: 'Mild — into subchondral bone', status: 'borderline', say: 'Mild glenoid erosion, into the subchondral bone. Common after hemiarthroplasty and usually silent; the question is whether it progresses.' },
        { v: 'moderate', label: 'Moderate — medialised, hemispheric deformation', status: 'out', say: 'Moderate glenoid erosion with medialisation of the head and hemispheric deformation of the glenoid.' },
        { v: 'severe', label: 'Severe — bone loss to the coracoid base', status: 'out', say: 'Severe glenoid erosion with bone loss up to the coracoid base — little bone stock left for a later glenoid component.' },
      ],
    },
    {
      id: 'tuberosity', label: 'Greater tuberosity', group: G_JOINT, refs: ['garret2019', 'pycReview2023'],
      options: [
        { v: 'normal', label: 'Normal thickness', status: 'good', say: 'The greater tuberosity has kept its thickness.' },
        { v: 'thin', label: 'Thinned', status: 'borderline', say: 'The greater tuberosity is thinned — reported in about one in ten pyrocarbon hemiarthroplasties in a pooled review; it weakens the cuff insertion and can precede fracture.' },
        { v: 'fracture', label: 'Fractured or resorbed', status: 'out', say: 'The greater tuberosity is fractured or resorbed — the superior and posterior cuff have lost their insertion.' },
      ],
    },
    ...STEM_FINDINGS,
  ],

  synthesis(m, f, ctx) {
    if (m.corDev.status === 'pending' && m.hh.status === 'pending') return [];
    const signs = [], against = [];
    const dev = m.corDev.status !== 'pending' ? corDeviation(ctx) : null;
    if (dev) {
      const proud = dev.medial * ctx.mm > 1.5 || dev.superior * ctx.mm > 1.5;
      if (m.corDev.value > 3 && proud) signs.push(`centre of rotation displaced ${m.corDev.text}`);
      else against.push(`centre of rotation ${m.corDev.value <= 3 ? 'within 3 mm of anatomic' : 'displaced, but not medially or superiorly'}`);
    }
    if (m.headSize.status !== 'pending') {
      if (m.headSize.value > 4) signs.push(`head ${m.headSize.text} larger in diameter than the native circle`);
      else against.push('head diameter not larger than the native circle');
    }
    if (m.hh.status !== 'pending') {
      if (m.hh.value > 11) signs.push(`head ${m.hh.text} above the tuberosity`);
      else against.push('head height over the tuberosity not increased');
    }
    const measured = signs.length + against.length;
    let status, text;
    if (signs.length >= 2) {
      status = 'out';
      text = `Radiographic picture consistent with overstuffing: ${signs.join('; ')}.`;
    } else if (signs.length === 1) {
      status = 'borderline';
      text = `One of ${measured} overstuffing sign${measured === 1 ? '' : 's'} is present (${signs[0]})${against.length ? `; against it: ${against.join('; ')}` : ''}. Equivocal.`;
    } else {
      status = 'good';
      text = `No radiographic sign of overstuffing on the ${measured} criteri${measured === 1 ? 'on' : 'a'} measured (${against.join('; ')}).`;
    }
    text += ' Be aware that experienced shoulder surgeons agree poorly with each other when judging overstuffing by eye on plain films (kappa about 0.25), and that no radiographic criterion has been prospectively validated against outcome. Stiffness, pain and progressive glenoid erosion decide whether it matters.';
    return [{ title: 'Overstuffing', status, text }];
  },

  caveats() {
    return [
      'The best-fit circle method assumes a true AP (Grashey) view in neutral rotation. If the tuberosity is not seen in profile, repeat the film rather than trust the numbers.',
      'Pyrocarbon is only moderately radiodense; make sure the circle follows the articular surface and not the metal neck or the graphite core.',
    ];
  },
};
