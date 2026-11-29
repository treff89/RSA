// Training mode: the reader's corrections to automatically placed bony landmarks, kept in this browser only
// (localStorage), used to adapt the learned landmark model, and exportable as a file that
// test/corpus/merge-training.mjs folds into the model shipped with the app.
//
// A record holds no image and nothing identifying: the landmark, the implant type, its corrected position in the
// implant's own frame (units of the glenosphere / head radius) and a small normalised appearance patch at that spot.
import { frames as learnedFrames, toFrame, patch, adapt, detFrame, correctCircle, DEFAULT_PATCH } from '../detect/learned.js';
import MODEL from '../detect/model.json' with { type: 'json' };

const KEY = 'rsa-check-training-v1';
const MAX = 2000;

function read() {
  try { const t = JSON.parse(localStorage.getItem(KEY) || '{}'); return { on: !!t.on, rec: Array.isArray(t.rec) ? t.rec : [] }; } catch { return { on: false, rec: [] }; }
}
let T = read();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(T)); } catch { /* storage full or blocked: in memory only */ } };

export const isOn = () => T.on;
export function setOn(v) { T.on = !!v; save(); }
export const count = (type) => (type ? T.rec.filter((r) => r.type === type).length : T.rec.length);

export const kindOf = (pid) => (pid === 'rsa-ap' ? 'reverse' : pid === 'pyc-ap' ? 'hemi' : pid === 'native-ap' ? 'native' : null);

/** Implant frames from the current landmark values (the same construction the detector uses). */
export function framesFor(kind, values, lateralSign) {
  const c = kind === 'reverse' ? values.gs : values.head;
  if (!c || !(c.r > 0)) return null;
  const A = (q) => [q.x, q.y];
  const st = values.stem ? [A(values.stem.a), A(values.stem.b)].sort((u, v) => u[1] - v[1]) : null;
  const face = kind === 'reverse' && values.face ? { a: A(values.face.a), b: A(values.face.b) } : null;
  return learnedFrames({ centre: [c.cx, c.cy], r: c.r, face, stem: st ? { a: st[0], b: st[1] } : null }, lateralSign);
}

/** The model for a type with this reader's corrections folded in (the shipped model when there are none). */
// corrections already folded into the shipped model (committed to training/ and built in) are not counted again
const MERGED = new Set(MODEL.merged || []);
const keyOf = (r) => `${r.type}:${r.id}:${r.t}`;
const pending = () => T.rec.filter((r) => !MERGED.has(keyOf(r)));

export function modelFor(kind) {
  const m = MODEL.types && MODEL.types[kind];
  const rec = pending();
  if (!m || !rec.length) return m;
  return adapt(m, rec, kind);
}

/** Reader corrections (from training/) built into the shipped model for a type. */
export const sharedCount = (kind) => (MODEL.merged || []).filter((k) => k.startsWith(`${kind}:`)).length;

/** How many of the saved corrections are already in the shipped model. */
export const inShipped = () => T.rec.length - pending().length;

/** Landmarks of a type whose placement this reader's corrections change. */
export function adaptedIds(kind) {
  const m = modelFor(kind);
  return new Set(m && m.landmarks ? Object.entries(m.landmarks).filter(([, l]) => l.adapted).map(([id]) => id) : []);
}

/**
 * Record (or replace) the correction of one landmark on one film. Returns true when recorded. Only landmarks the
 * learned model knows, and only point landmarks.
 */
export function record(film, kind, id, pt, values, lateralSign, image) {
  if (!T.on) return false;
  const m = MODEL.types && MODEL.types[kind] && MODEL.types[kind].landmarks[id];
  if (!m || !pt) return false;
  const F = framesFor(kind, values, lateralSign);
  const Fr = F && F[m.frame];
  if (!Fr) return false;
  const q = toFrame(Fr, [pt.x, pt.y]).map((v) => Math.round(v * 1000) / 1000);
  let p = null;
  if (image) {
    // landmarks the model places by position alone get a patch too: with a few of them they become image-searched
    const P = m.patch || DEFAULT_PATCH;
    const v = patch({ width: image.width, height: image.height, data: image.data }, Fr, q, P.N, P.half);
    if (v) p = Array.from(v, (x) => Math.round(x * 1000) / 1000);
  }
  T.rec = T.rec.filter((r) => !(r.film === film && r.id === id));
  T.rec.push({ film, type: kind, id, frame: m.frame, q, patch: p, t: Date.now() });
  if (T.rec.length > MAX) T.rec = T.rec.slice(-MAX);
  save();
  return true;
}

/**
 * Record (or replace) the reader's glenosphere circle on one film, relative to the circle the detector found there:
 * centre shift in that circle's frame (units of its radius) and radius ratio. Returns true when recorded.
 */
export function recordCircle(film, det, c, lateralSign) {
  if (!T.on || !det || !c || !(c.r > 0)) return false;
  const F = detFrame(det, lateralSign);
  if (!F) return false;
  const q = toFrame(F, [c.cx, c.cy]).map((v) => Math.round(v * 1000) / 1000), s = Math.round((c.r / det.r) * 1000) / 1000;
  // a circle placed somewhere else entirely (another dome, a different film region) teaches nothing about this one
  if (Math.hypot(q[0], q[1]) > 2.5 || s < 0.4 || s > 2.5) return false;
  T.rec = T.rec.filter((r) => !(r.film === film && r.id === 'gs'));
  T.rec.push({ film, type: 'reverse', id: 'gs', frame: 'det', q, s, patch: null, t: Date.now() });
  if (T.rec.length > MAX) T.rec = T.rec.slice(-MAX);
  save();
  return true;
}

/** The glenosphere circle for a detected one, corrected as this reader's (and the shipped) corrections teach. */
export function correctedCircle(det, lateralSign) {
  const m = modelFor('reverse');
  return m ? correctCircle(det, m.circle, lateralSign) : null;
}

export function clear() { T.rec = []; save(); }

/** Export file: records without the per-film keys (which only serve to replace a repeated correction). */
export function exportText() {
  return JSON.stringify({ app: 'rsa-check', kind: 'landmark-corrections', version: 1, model: MODEL.version || null, records: T.rec.map(({ film, ...r }) => r) }, null, 0);
}

export function importText(text) {
  const j = JSON.parse(text);
  if (!j || j.kind !== 'landmark-corrections' || !Array.isArray(j.records)) throw new Error('Not an RSA Check training file.');
  let n = 0;
  const have = new Set(T.rec.map(keyOf));
  for (const r of j.records) {
    if (!r || typeof r.id !== 'string' || !Array.isArray(r.q) || r.q.length !== 2 || !r.q.every(Number.isFinite)) continue;
    if (r.t && have.has(keyOf(r))) continue;   // already saved here (export files are cumulative)
    have.add(keyOf(r));
    if (r.frame === 'det' && !(Number.isFinite(r.s) && r.s > 0)) continue;
    T.rec.push({ film: `import-${Date.now()}-${n}`, type: r.type, id: r.id, frame: r.frame, q: r.q, ...(r.frame === 'det' ? { s: r.s } : {}), patch: Array.isArray(r.patch) ? r.patch : null, t: r.t || Date.now() });
    n++;
  }
  if (T.rec.length > MAX) T.rec = T.rec.slice(-MAX);
  save();
  return n;
}
