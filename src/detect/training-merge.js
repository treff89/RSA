// Build-time merge of reader corrections (training/*.json, exported from the app's training mode) into the
// learned landmark model. Used by build.mjs; strict validation, because these files are data from outside the code.
import { adapt } from './learned.js';

const TYPES = new Set(['reverse', 'hemi', 'native']);
const FRAMES = new Set(['scap', 'hum', 'det']);   // det: glenosphere circle corrections (id 'gs', with s)

/** Records from one export file that pass validation (anything malformed is dropped, not repaired). */
export function validRecords(j) {
  if (!j || j.kind !== 'landmark-corrections' || !Array.isArray(j.records)) return [];
  const ok = [];
  for (const r of j.records) {
    if (!r || !TYPES.has(r.type) || !FRAMES.has(r.frame) || typeof r.id !== 'string' || !/^[A-Za-z][A-Za-z0-9]{0,15}$/.test(r.id)) continue;
    if (!Array.isArray(r.q) || r.q.length !== 2 || !r.q.every((v) => Number.isFinite(v) && Math.abs(v) < 10)) continue;
    const patch = Array.isArray(r.patch) && r.patch.length <= 2000 && r.patch.every((v) => Number.isFinite(v) && Math.abs(v) < 50) ? r.patch : null;
    if (r.frame === 'det') {
      // a glenosphere circle: centre shift and radius ratio relative to the detected circle
      if (r.type !== 'reverse' || r.id !== 'gs' || !(Number.isFinite(r.s) && r.s >= 0.4 && r.s <= 2.5) || Math.hypot(r.q[0], r.q[1]) > 2.5) continue;
      ok.push({ type: r.type, id: r.id, frame: r.frame, q: r.q, s: r.s, patch: null, t: Number.isFinite(r.t) ? r.t : 0 });
      continue;
    }
    ok.push({ type: r.type, id: r.id, frame: r.frame, q: r.q, patch, t: Number.isFinite(r.t) ? r.t : 0 });
  }
  return ok;
}

/** The model with all records folded in; `merged` lists their keys so the app does not count them twice. */
export function mergeModel(model, records, opts) {
  if (!records.length) return model;
  // export files are cumulative: the same correction usually arrives in several of them, and counts once
  const key = (r) => `${r.type}:${r.id}:${r.t}`, uniq = new Map();
  for (const r of records) if (!uniq.has(key(r))) uniq.set(key(r), r);
  const recs = [...uniq.values()].sort((a, b) => a.t - b.t);
  const out = { ...model, types: { ...model.types } };
  const r1 = (v) => Math.round(v * 10) / 10, r3 = (v) => Math.round(v * 1000) / 1000;
  for (const type of Object.keys(out.types)) {
    const a = adapt(out.types[type], recs, type, opts);
    for (const [id, l] of Object.entries(a.landmarks || {})) {
      if (!l.adapted) continue;
      // compact: examples to one decimal (they are z-scores), positions and templates to three
      a.landmarks[id] = { ...l, q: l.q.map(r3), sd: l.sd.map(r3), template: l.template && l.template.map(r3), exemplars: l.exemplars && l.exemplars.map((e) => ({ q: e.q.map(r3), p: e.p.map(r1) })) };
      delete a.landmarks[id].adapted;
    }
    if (a.circle && a.circle.adapted) {
      const c = a.circle;
      a.circle = { q: c.q.map(r3), s: r3(c.s), qc: c.qc.map(r3), sc: r3(c.sc), n: c.n };
    }
    out.types[type] = a;
  }
  out.merged = recs.map(key);
  return out;
}
