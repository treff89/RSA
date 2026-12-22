// Pool newly annotated radiographs into the existing landmark model (src/detect/model.json) without the original
// annotation set: the shipped model's positions, spreads and templates count as the n films they were learned from,
// and the new films are added to them. Every new film is scored held-out (leave-one-article-out over the new films;
// the shipped model never saw them), against the shipped model as it is, and the best placement method per landmark is
// re-chosen on those scores. A landmark changes only when the gain, with the choice itself made on the other articles,
// has a 95% interval (bootstrap over articles) below zero. Always pool into a model the new films are not already in.
//
//   node test/corpus/learn-pool.mjs --type reverse --root <corpus> --gt a.json,b.json --frames run.jsonl[,run2.jsonl]
//        [--model src/detect/model.json] [--out pooled.json] [--weight 1] [--only sgt,igr]
//
// Ground-truth stores are { file: { gs|head: [cx, cy, r], face: [[x,y],[x,y]], stem: [[x,y],[x,y]], sgt: [x,y], ...,
// quality } } with file relative to --root (tools-rev/gt.py writes them). --frames: detection runs (one JSON line per
// film, as written by the corpus runner) — the detector's implant geometry is used when it agrees with the annotated
// circle, as in learn.mjs --frames, and supplies the face or stem when the annotation lacks them.
// --weight scales how many films the shipped model counts as (1 = its own n).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { grayWithoutOverlay } from '../../src/detect/overlay.js';
import { frames, toFrame, patch, intensitySpan, outlineExtreme, templateSearch, DEFAULT_PATCH } from '../../src/detect/learned.js';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const type = opt('--type', 'reverse');
const root = opt('--root', process.env.RSA_CORPUS || '../rsa-oa-corpus');
const gtFiles = (opt('--gt', '') || '').split(',').filter(Boolean);
const runFiles = (opt('--frames', '') || '').split(',').filter(Boolean);
const modelPath = opt('--model', join(here, '../../src/detect/model.json'));
const outPath = opt('--out', null);
const W = +opt('--weight', '1');
const only = opt('--only', null) ? new Set(opt('--only').split(',')) : null;
const OUTLINE = { reverse: { gtl: 'lateral', acr: 'lateral', gts: 'superior' }, hemi: { pcA: 'lateral', acr: 'lateral', gts: 'superior', pcB: 'superior' } }[type] || {};
const LAMBDAS = [0.05, 0.15, 0.35];
const MIX = +opt('--mix', '0');   // > 0: also try the mean template plus up to MIX cluster templates

// spherical k-means of patches into k cluster templates, each rescaled to the RMS of the mean template so the
// position penalty keeps its meaning; clusters with fewer than 4 films are dropped
function clusters(ps, k, ref) {
  if (k < 1 || ps.length < 4 * k) return [];
  const len = ref.length, rms = (v) => Math.sqrt(v.reduce((a, x) => a + x * x, 0) / v.length) || 1;
  const dot = (a, b) => { let s = 0; for (let t = 0; t < len; t++) s += a[t] * b[t]; return s; };
  const C = [];
  // farthest-point start: the patch least like the mean template, then least like those chosen
  while (C.length < k) {
    let bi = -1, bv = Infinity;
    ps.forEach((r, i) => { const v = Math.max(dot(r.p, ref) / rms(ref), ...C.map((c) => dot(r.p, c) / rms(c))); if (v < bv) { bv = v; bi = i; } });
    C.push(ps[bi].p.slice());
  }
  let lab = [];
  for (let it = 0; it < 8; it++) {
    lab = ps.map((r) => { let b = 0, bv = -Infinity; C.forEach((c, j) => { const v = dot(r.p, c) / rms(c); if (v > bv) { bv = v; b = j; } }); return b; });
    for (let j = 0; j < k; j++) {
      const mem = ps.filter((_, i) => lab[i] === j);
      if (!mem.length) continue;
      for (let t = 0; t < len; t++) C[j][t] = mem.reduce((a, r) => a + r.p[t], 0) / mem.length;
    }
  }
  const R = rms(ref);
  return C.filter((_, j) => lab.filter((l) => l === j).length >= 4).map((c) => { const f = R / rms(c); return c.map((v) => v * f); });
}

const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const q75 = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(0.75 * s.length))] : NaN; };
const score = (e) => (e.length ? med(e) + 0.25 * q75(e) : Infinity);
const isPt = (v) => Array.isArray(v) && v.length === 2 && Number.isFinite(v[0]) && Number.isFinite(v[1]);
const isLn = (v) => Array.isArray(v) && v.length === 2 && isPt(v[0]) && isPt(v[1]);

function load(file) {
  const buf = execFileSync('python3', ['-I', join(here, 'decode.py'), file], { maxBuffer: 1 << 30 });
  const w = buf.readUInt32LE(0), h = buf.readUInt32LE(4);
  return { width: w, height: h, data: grayWithoutOverlay(new Uint8Array(buf.buffer, buf.byteOffset + 8, w * h * 4), w, h).gray };
}

const model = JSON.parse(readFileSync(modelPath, 'utf8'));
const base = model.types[type];
if (!base) throw new Error(`no ${type} in model`);

// ground truth: later stores do not override earlier ones (list the most trusted store first)
const gt = {};
for (const f of gtFiles) for (const [k, v] of Object.entries(JSON.parse(readFileSync(f, 'utf8')))) if (!gt[k]) gt[k] = v;
const det = {};
for (const f of runFiles) for (const l of readFileSync(f, 'utf8').trim().split('\n')) { if (!l) continue; const r = JSON.parse(l); det[r.file] = r; }

// films of one article often show the same patient or implant: they are always held out together
const article = (file) => (/PMC\d+/.exec(file) || [file])[0];
const circleKey = type === 'reverse' ? 'gs' : 'head';
const films = [];
let skipped = { bad: 0, nocircle: 0, noframe: 0, missing: 0 };
for (const [file, a] of Object.entries(gt)) {
  if (a.quality === 'bad') { skipped.bad++; continue; }
  const c = a[circleKey];
  if (!Array.isArray(c) || !(c[2] > 0)) { skipped.nocircle++; continue; }
  if (!existsSync(join(root, file))) { skipped.missing++; continue; }
  const d = det[file];
  const dc = d && (type === 'reverse' ? d.gs : d.head);
  const agree = dc && Math.hypot(dc.cx - c[0], dc.cy - c[1]) < 0.3 * c[2];
  let imp;
  const st = (s) => { const [p, q] = s[0][1] < s[1][1] ? s : [s[1], s[0]]; return { a: p, b: q }; };
  if (agree && d.stem && (type !== 'reverse' || dc.face)) {
    imp = { centre: [dc.cx, dc.cy], r: dc.r, face: type === 'reverse' ? { a: dc.face.a, b: dc.face.b } : null, stem: st([d.stem.a, d.stem.b]) };
  } else {
    const face = isLn(a.face) ? { a: a.face[0], b: a.face[1] } : agree && dc.face ? dc.face : null;
    const stem = isLn(a.stem) ? st(a.stem) : agree && d.stem ? st([d.stem.a, d.stem.b]) : null;
    if ((type === 'reverse' && !face) || !stem) { skipped.noframe++; continue; }
    imp = { centre: [c[0], c[1]], r: c[2], face: type === 'reverse' ? face : null, stem };
  }
  const tub = [a.pcA, a.gtl, a.gts].find(isPt);
  const F = frames(imp, tub ? Math.sign(tub[0] - imp.centre[0]) : 0);
  if (!F) { skipped.noframe++; continue; }
  films.push({ file, a, F, art: article(file), detAgree: !!agree });
}
console.log(`${type}: ${films.length} usable new films (skipped ${JSON.stringify(skipped)}); shipped model n ${base.n}`);
for (const f of films) { f.g = load(join(root, f.file)); f.span = intensitySpan(f.g); }

const out = { ...base, landmarks: { ...base.landmarks }, lines: { ...(base.lines || {}) } };
const report = [];
for (const [id, m] of Object.entries(base.landmarks)) {
  if (m.method === 'heuristic' || (only && !only.has(id))) continue;
  const fr = m.frame;
  const P = m.patch || DEFAULT_PATCH, len = P.N * P.N;
  const have = films.filter((f) => f.F[fr] && isPt(f.a[id])).map((f) => {
    const q = toFrame(f.F[fr], f.a[id]);
    const p = patch(f.g, f.F[fr], q, P.N, P.half);
    return { f, q, p: p && p.length === len ? Array.from(p) : null };
  });
  if (have.length < 5) { console.log(`  ${id}: ${have.length} films — kept as shipped`); continue; }
  const n0 = W * (m.n || 0), T0 = m.template && m.template.length === len ? m.template : null;
  // pooled statistics over the shipped model and the given new films
  const pool = (rows) => {
    const k = rows.length;
    const qn = [med(rows.map((r) => r.q[0])), med(rows.map((r) => r.q[1]))];
    const q = [0, 1].map((j) => (n0 * m.q[j] + k * qn[j]) / (n0 + k));
    const vn = [0, 1].map((j) => rows.reduce((s, r) => s + (r.q[j] - qn[j]) ** 2, 0) / Math.max(1, k));
    const sd = [0, 1].map((j) => Math.max(0.15, Math.sqrt((n0 * m.sd[j] ** 2 + k * vn[j] + (n0 * k / Math.max(1, n0 + k)) * (m.q[j] - qn[j]) ** 2) / Math.max(1, n0 + k))));
    const ps = rows.filter((r) => r.p);
    let template = null;
    if (ps.length || T0) {
      const nT = T0 ? n0 : 0;
      template = new Array(len);
      for (let t = 0; t < len; t++) { let s = nT * (T0 ? T0[t] : 0); for (const r of ps) s += r.p[t]; template[t] = s / Math.max(1e-9, nT + ps.length); }
    }
    const templates = MIX && template ? clusters(ps, MIX, template) : [];
    return { q, sd, template, templates, patch: P };
  };
  const err = { shipped: [], prior: [], outline: [] };
  for (const l of LAMBDAS) { err[`template:${l}`] = []; if (MIX) err[`mix:${l}`] = []; }
  for (const t of have) {
    const d = (q) => Math.hypot(q[0] - t.q[0], q[1] - t.q[1]);
    const g = t.f.g, Fr = t.f.F[fr];
    // the shipped model as the app runs it
    let qs = m.q;
    if (m.method === 'template' && m.template) { const r = templateSearch(g, Fr, m); if (r) qs = r.q; }
    else if (m.method === 'outline') { const r = outlineExtreme(g, Fr, m.q, m.sd, m.outline, t.f.span); if (r) qs = r; }
    err.shipped.push(d(qs));
    const pm = pool(have.filter((r) => r.f.art !== t.f.art));
    err.prior.push(d(pm.q));
    if (pm.template) for (const l of LAMBDAS) {
      const r = templateSearch(g, Fr, { ...pm, templates: [], lambda: l }); err[`template:${l}`].push(d(r ? r.q : pm.q));
      if (MIX) { const rm = templateSearch(g, Fr, { ...pm, lambda: l }); err[`mix:${l}`].push(d(rm ? rm.q : pm.q)); }
    }
    if (OUTLINE[id]) { const r = outlineExtreme(g, Fr, pm.q, pm.sd, OUTLINE[id], t.f.span); err.outline.push(d(r || pm.q)); }
  }
  const cands = Object.keys(err).filter((k) => k !== 'shipped' && err[k].length);
  const best = cands.reduce((b, k) => (score(err[k]) < score(err[b]) ? k : b), 'prior');
  // what the choice itself is worth: for each article, choose the method on the other articles' films only
  const choose = (idx) => {
    const sc = (k) => score(idx.map((i) => err[k][i]));
    const b = cands.reduce((x, k) => (sc(k) < sc(x) ? k : x), 'prior');
    return sc('shipped') <= sc(b) + 0.02 ? 'shipped' : b;
  };
  const arts = [...new Set(have.map((r) => r.f.art))], nested = new Array(have.length);
  for (const x of arts) {
    const k = choose(have.map((r, i) => i).filter((i) => have[i].f.art !== x));
    have.forEach((r, i) => { if (r.f.art === x) nested[i] = err[k][i]; });
  }
  // article bootstrap of the change in median error (nested choice minus shipped)
  let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const byArt = arts.map((x) => have.map((r, i) => i).filter((i) => have[i].f.art === x)), diffs = [];
  for (let b = 0; b < 2000; b++) {
    const idx = arts.flatMap(() => byArt[Math.floor(rnd() * byArt.length)]);
    diffs.push(med(idx.map((i) => nested[i])) - med(idx.map((i) => err.shipped[i])));
  }
  diffs.sort((a, b) => a - b);
  const ci = [diffs[50], diffs[1949]], nst = { median: med(nested), p75: q75(nested), ci };
  console.log(`  ${id.padEnd(4)} n ${have.length} (${arts.length} articles): nested ${nst.median.toFixed(2)} (p75 ${nst.p75.toFixed(2)}) vs shipped ${med(err.shipped).toFixed(2)} (p75 ${q75(err.shipped).toFixed(2)}); change ${(nst.median - med(err.shipped)).toFixed(2)}, 95% CI ${ci.map((v) => v.toFixed(2)).join(' to ')}`);
  if (score(err.shipped) <= score(err[best]) + 0.02 || ci[1] >= 0) {     // no gain, or one that chance could explain
    // the shipped landmark already does as well on films it never saw: keep it untouched
    out.landmarks[id] = m;
    console.log(`  ${id.padEnd(4)} n ${have.length}: shipped ${med(err.shipped).toFixed(2)} (p75 ${q75(err.shipped).toFixed(2)}) not beaten beyond chance by pooled ${best} ${med(err[best]).toFixed(2)} (p75 ${q75(err[best]).toFixed(2)}) → kept as shipped`);
    report.push({ id, n: have.length, shipped: [med(err.shipped), q75(err.shipped)], pooled: [med(err[best]), q75(err[best])], method: 'shipped', nested: nst });
    continue;
  }
  const full = pool(have);
  const method = best.startsWith('template:') || best.startsWith('mix:') ? 'template' : best;
  const nm = { frame: fr, method, q: full.q.map((v) => +v.toFixed(3)), sd: full.sd.map((v) => +v.toFixed(3)), n: Math.round((m.n || 0) + have.length), looMedian: +med(err[best]).toFixed(3) };
  if (method === 'outline') nm.outline = OUTLINE[id];
  if (method === 'template') {
    nm.template = full.template.map((v) => +v.toFixed(3)); nm.patch = P; nm.lambda = +best.split(':')[1];
    if (best.startsWith('mix:') && full.templates.length) nm.templates = full.templates.map((t) => t.map((v) => +v.toFixed(3)));
  }
  else if (full.template) { nm.template = full.template.map((v) => +v.toFixed(3)); nm.patch = P; }   // kept for training mode
  out.landmarks[id] = nm;
  const line = `  ${id.padEnd(4)} n ${have.length}: shipped ${med(err.shipped).toFixed(2)} (p75 ${q75(err.shipped).toFixed(2)}) | pooled prior ${med(err.prior).toFixed(2)} | ${LAMBDAS.map((l) => `t${l} ${med(err[`template:${l}`]).toFixed(2)}${MIX ? `/m ${med(err[`mix:${l}`]).toFixed(2)}` : ''}`).join(' ')}${err.outline.length ? ` | outline ${med(err.outline).toFixed(2)}` : ''} → ${best} ${med(err[best]).toFixed(2)} (p75 ${q75(err[best]).toFixed(2)})`;
  console.log(line);
  report.push({ id, n: have.length, shipped: [med(err.shipped), q75(err.shipped)], pooled: [med(err[best]), q75(err[best])], method: best, nested: nst });
}
// lines (supraspinatus fossa): pooled medial / lateral end positions
for (const [id, l0] of Object.entries(base.lines || {})) {
  const fr = l0.frame;
  const rows = films.filter((f) => f.F[fr] && isLn(f.a[id])).map((f) => { const e = [toFrame(f.F[fr], f.a[id][0]), toFrame(f.F[fr], f.a[id][1])]; return e[0][0] <= e[1][0] ? e : [e[1], e[0]]; });
  if (rows.length < 5) continue;
  const n0 = W * (l0.n || 0), k = rows.length;
  const mid = (j, e) => (n0 * l0[e][j] + k * med(rows.map((r) => r[e === 'a' ? 0 : 1][j]))) / (n0 + k);
  out.lines[id] = { ...l0, a: [mid(0, 'a'), mid(1, 'a')].map((v) => +v.toFixed(3)), b: [mid(0, 'b'), mid(1, 'b')].map((v) => +v.toFixed(3)), n: (l0.n || 0) + k };
  console.log(`  line ${id}: ${k} new films pooled`);
}
out.n = (base.n || 0) + films.length;
if (outPath) {
  const m2 = { ...model, created: new Date().toISOString().slice(0, 10), types: { ...model.types, [type]: out } };
  writeFileSync(outPath, JSON.stringify(m2) + '\n');
  writeFileSync(outPath.replace(/\.json$/, '') + `.${type}.report.json`, JSON.stringify(report, null, 1));
  console.log(`wrote ${outPath}`);
}
