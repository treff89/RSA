// Implant comparison: ranking within each registry, survivorship curves and hover details.
// Pure functions over src/registry/data.json (built by tools/registry/build.py); no DOM here.

/** The value a cell is ranked by: cumulative revision % at `year` (Kaplan–Meier registries) or the revision rate
 *  per 100 component-years (NZJR, which publishes no KM estimates). null when there is nothing to rank by. */
export function cellValue(entry, year) {
  if (!entry) return null;
  if (entry.rate) return entry.rate[0];
  const v = entry.cpr && entry.cpr[year];
  return v ? v[0] : null;
}

/** Fewest procedures for an implant to be ranked: below this one or two revisions swing the estimate. */
export const MIN_RANK_N = 100;

/** Ranks of every implant in one group, per registry. Best = lowest revision. Colour per the brief:
 *  best green, 2nd–3rd blue, worst three red (only once they cannot collide with the top three).
 *  Implants with fewer than MIN_RANK_N procedures in that registry are shown but not ranked. */
export function rankGroup(implants, registryIds, year) {
  const out = {};                       // out[implantId][registryId] = { rank, of, tone }
  for (const reg of registryIds) {
    const ranked = implants
      .map((im) => ({ id: im.id, v: cellValue(im.entries[reg], year), n: im.entries[reg]?.n ?? 0 }))
      .filter((x) => x.v != null && x.n >= MIN_RANK_N)
      .sort((a, b) => a.v - b.v || b.n - a.n);
    const of = ranked.length;
    ranked.forEach((x) => {
      // ties share the better rank, so equal values never get different colours
      const r = ranked.findIndex((y) => y.v === x.v) + 1;
      let tone = '';
      if (r === 1) tone = 'best';
      else if (r <= 3) tone = 'good';
      if (!tone && of > 1 && r > Math.max(3, of - 3)) tone = 'worst';
      (out[x.id] ||= {})[reg] = { rank: r, of, tone };
    });
  }
  return out;
}

/** Registries that have at least one implant in this group, in the data's registry order. */
export function groupRegistries(data, group) {
  const ims = data.implants.filter((im) => im.group === group);
  return Object.keys(data.registries).filter((r) => ims.some((im) => im.entries[r]));
}

/** Survivorship (100 − cumulative revision) points for a curve, starting at 100 % at time 0.
 *  NZJR rates become a constant-hazard curve S(t) = exp(−rate·t/100), drawn to about twice the mean follow-up. */
export function survivalPoints(entry) {
  if (entry.rate) {
    const [r, lo, hi] = entry.rate;
    const meanFu = entry.cy && entry.n ? entry.cy / entry.n : 5;
    const tMax = Math.max(1, Math.min(15, Math.round(meanFu * 2)));
    const pts = [];
    for (let t = 0; t <= tMax; t += 0.5) {
      pts.push({ t, s: 100 * Math.exp(-r * t / 100), lo: 100 * Math.exp(-hi * t / 100), hi: 100 * Math.exp(-lo * t / 100) });
    }
    return { modelled: true, pts };
  }
  const pts = [{ t: 0, s: 100, lo: 100, hi: 100 }];
  for (const [y, v] of Object.entries(entry.cpr || {}).sort((a, b) => a[0] - b[0])) {
    pts.push({ t: Number(y), s: 100 - v[0], lo: 100 - v[2], hi: 100 - v[1] });
  }
  return { modelled: false, pts };
}

const fmt = (v, d = 1) => (v == null ? '—' : Number(v).toFixed(d));
export const fmtCpr = (v) => `${fmt(v[0])}% (${fmt(v[1])}–${fmt(v[2])})`;

/** Plain-text-safe detail rows for the hover card: [label, value] pairs. */
export function details(implant, regId, entry, reg, rank) {
  const rows = [];
  rows.push(['Registry', `${reg.name} (${reg.country})`]);
  rows.push(['As reported', entry.label]);
  rows.push(['Diagnosis', entry.dx]);
  rows.push(['Procedures', entry.n.toLocaleString('en-GB') + (entry.nrev != null ? ` · ${entry.nrev} revised` : '')]);
  if (entry.rate) {
    rows.push(['Revision rate', `${fmt(entry.rate[0], 2)} per 100 component-years (${fmt(entry.rate[1], 2)}–${fmt(entry.rate[2], 2)})`]);
    if (entry.cy) rows.push(['Follow-up', `${Math.round(entry.cy).toLocaleString('en-GB')} component-years (mean ${fmt(entry.cy / entry.n)} years)`]);
  } else {
    for (const [y, v] of Object.entries(entry.cpr || {}).sort((a, b) => a[0] - b[0])) rows.push([`${y} yr revision`, fmtCpr(v)]);
    if (!Object.keys(entry.cpr || {}).length) rows.push(['Revision', 'too few at risk to estimate']);
  }
  if (entry.hospitals) rows.push(['Hospitals', String(entry.hospitals)]);
  if (entry.age) rows.push(['Age, median (IQR)', entry.age]);
  if (entry.types) rows.push(['Revision types', Object.entries(entry.types).map(([k, v]) => `${k} ${v}`).join(', ')]);
  if (rank) rows.push(['Rank in this table', `${rank.rank} of ${rank.of}`]);
  else if (entry.n < MIN_RANK_N) rows.push(['Rank in this table', `not ranked: fewer than ${MIN_RANK_N} procedures`]);
  for (const a of entry.alts || []) {
    const five = a.rate ? `${fmt(a.rate[0], 2)}/100 cy` : a.cpr?.[5] ? `5 yr ${fmtCpr(a.cpr[5])}` : 'no 5-year estimate';
    rows.push(['Also listed', `${a.label} — n ${a.n.toLocaleString('en-GB')}, ${five}`]);
  }
  if (entry.note) rows.push(['Note', entry.note]);
  rows.push(['Source', `${reg.report}; ${entry.ref}`]);
  return rows;
}

/** Cumulative revision % (estimate, lower, upper) for an entry at `t` years; null beyond its last reported time.
 *  Between reported times it is interpolated, so a registry only drops out of a pooled line when its follow-up ends.
 *  NZJR rates are read off their constant-rate curve, only within its drawn range (about twice the mean follow-up). */
function cprAt(entry, t) {
  if (entry.rate) {
    const { pts } = survivalPoints(entry);
    if (t > pts.at(-1).t) return null;
    const f = (r) => 100 * (1 - Math.exp(-r * t / 100));
    return [f(entry.rate[0]), f(entry.rate[1]), f(entry.rate[2])];
  }
  const ys = Object.keys(entry.cpr || {}).map(Number).sort((a, b) => a - b);
  if (!ys.length || t > ys.at(-1)) return null;
  if (entry.cpr[t]) return entry.cpr[t];
  // between two reported times (or before the first, from 0 at time 0): linear interpolation, CI included
  const i = ys.findIndex((y) => y > t);
  const t0 = i > 0 ? ys[i - 1] : 0, a = i > 0 ? entry.cpr[t0] : [0, 0, 0], b = entry.cpr[ys[i]];
  const f = (t - t0) / (ys[i] - t0);
  return a.map((v, k) => v + f * (b[k] - v));
}

/** One survivorship line for an implant from all its registries: at every year any registry reports, a fixed-effect
 *  inverse-variance mean of the cumulative revision (SE from the 95% CI). Registries differ in case mix and method, so
 *  this is a summary of the published figures, not a meta-analysis; each point lists the registries behind it.
 *  Kept monotonic (a cumulative revision cannot fall) by carrying the running maximum. */
export function pooledPoints(implant) {
  const entries = Object.entries(implant.entries);
  const years = [...new Set(entries.flatMap(([, e]) => Object.keys(e.cpr || {}).map(Number)))].sort((a, b) => a - b);
  if (!years.length) years.push(1, 3, 5);               // rate-only implants: sample their curves at the usual times
  const pts = [{ t: 0, s: 100, lo: 100, hi: 100, regs: [] }];
  let run = { v: 0, lo: 0, hi: 0 };
  for (const t of years) {
    let sw = 0, swv = 0; const regs = [];
    for (const [reg, e] of entries) {
      const c = cprAt(e, t);
      if (!c) continue;
      const se = Math.max((c[2] - c[1]) / 3.92, 0.1);
      const w = 1 / (se * se);
      sw += w; swv += w * c[0]; regs.push(reg);
    }
    if (!sw) continue;
    const v = swv / sw, half = 1.96 / Math.sqrt(sw);
    run = { v: Math.max(run.v, v), lo: Math.max(run.lo, Math.max(0, v - half)), hi: Math.max(run.hi, v + half) };
    pts.push({ t, s: 100 - run.v, lo: 100 - run.hi, hi: 100 - run.lo, regs });
  }
  return { modelled: false, pooled: true, pts };
}
