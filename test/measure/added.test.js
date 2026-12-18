// HARA / SHARA, deltoid geometry, Schippers' frame, lateral acromial angle, posterior acromial morphology and the
// comparison of two films. Each scene is built on both sides of the image (mirrored) to check the sign conventions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { PROTOCOLS, protocolFor, viewsFor } from '../../src/measure/protocols/index.js';
import { evaluate, evaluateFindings } from '../../src/measure/core.js';
import { compareFilms, commonScale, erosionPace } from '../../src/measure/compare.js';
import { ssfFromGlenoid } from '../../src/measure/protocols/xray-common.js';
import { seedXray } from '../../src/measure/seed.js';

const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg || ''} expected ${b} ± ${tol}, got ${a}`);
const byId = (rs) => Object.fromEntries(rs.map((r) => [r.id, r]));
const rad = (d) => d * Math.PI / 180;

/** Mirror a landmark set about x = 500 (point, line or circle values). */
function mirror(L) {
  const m = (p) => ({ x: 1000 - p.x, y: p.y });
  return Object.fromEntries(Object.entries(L).map(([k, v]) => [k, v.cx !== undefined ? { ...v, cx: 1000 - v.cx } : v.a ? { a: m(v.a), b: m(v.b) } : m(v)]));
}
const ctxOf = (L, side, mm = 0.2, src = 'implant') => ({ L: side > 0 ? L : mirror(L), state: {}, mm, mmSource: src, lateralSign: side });

test('HARA and SHARA: arm at the side, abducted, on both sides', () => {
  for (const side of [1, -1]) {
    // humerus on the image's right of the glenoid (side +1); stem tilted so the distal end points lateral by 15°
    const top = { x: 600, y: 300 }, len = 400;
    const L = {
      gs: { cx: 560, cy: 280, r: 90 }, face: { a: { x: 470, y: 190 }, b: { x: 470, y: 370 } },
      stem: { a: top, b: { x: top.x + len * Math.sin(rad(15)), y: top.y + len * Math.cos(rad(15)) } },
      ssf: { a: { x: 450, y: 200 }, b: { x: 150, y: 200 } },
    };
    const r = byId(evaluate(PROTOCOLS['rsa-ap'], ctxOf(L, side)));
    near(r.hara.value, 15, 1e-6, `HARA side ${side}`);
    assert.match(r.hara.text, /abduction/);
    near(r.shara.value, 105, 1e-6, `SHARA side ${side}`);   // 90° to a horizontal fossa line + 15° abduction
    assert.match(r.shara.text, /RSA-HARA 15\.0°/);
  }
});

test('deltoid moment arm and wrapping angle (Rhee)', () => {
  for (const side of [1, -1]) {
    const L = {
      gs: { cx: 500, cy: 300, r: 90 }, acr: { x: 700, y: 150 }, gtl: { x: 760, y: 300 }, dtu: { x: 700, y: 900 },
    };
    const r = byId(evaluate(PROTOCOLS['rsa-ap'], ctxOf(L, side, 0.2)));
    near(r.dma.value, 260 * 0.2, 1e-6, 'DMA');
    const a = Math.atan2(60, 150) + Math.atan2(60, 600);   // angles of the two arms from the vertical at gtl
    near(r.dwa.value, 180 - a * 180 / Math.PI, 1e-6, 'DWA');
    assert.equal(r.dwa.status, 'good');   // inside the 95% range of Rhee's series (160 ± 8.5°)
    assert.match(r.dwa.normText, /Within the range of 95%/);
  }
});

test('Schippers frame: OX and OY as a share of the shaft diameter', () => {
  for (const side of [1, -1]) {
    const L = {
      head: { cx: 650, cy: 320, r: 100 },
      ssf: { a: { x: 600, y: 300 }, b: { x: 200, y: 300 } },   // horizontal fossa line
      acr: { x: 780, y: 180 },
      shaftD: { a: { x: 600, y: 700 }, b: { x: 700, y: 700 } },  // d = 100 px
    };
    const r = byId(evaluate(PROTOCOLS['pyc-ap'], ctxOf(L, side)));
    // O = (780, 300); medial head edge at x 550 → OX 230 px; head top at y 220 → OY 80 px
    near(r.schOX.value, 230, 1e-6, `OX side ${side}`);
    near(r.schOY.value, 80, 1e-6, `OY side ${side}`);
    assert.match(r.schOX.text, /46\.0 mm/);
  }
});

test('lateral acromial angle (Banas) and acromion–tuberosity distance on a native film', () => {
  for (const side of [1, -1]) {
    for (const slope of [0, 20]) {
      const s = Math.tan(rad(slope));
      const L = {
        sgt: { x: 500, y: 300 }, igr: { x: 500, y: 500 },
        acLine: { a: { x: 520, y: 200 }, b: { x: 720, y: 200 + 200 * s } },   // lateral end lower by `slope`
        acu: { x: 650, y: 210 }, gts: { x: 680, y: 330 },
      };
      const r = byId(evaluate(PROTOCOLS['native-ap'], ctxOf(L, side, 0.2, 'dicom')));
      near(r.laa.value, 90 - slope, 1e-6, `LAA slope ${slope} side ${side}`);
      assert.equal(r.laa.status, slope === 20 ? 'out' : 'good');
      near(r.atd.value, Math.hypot(30, 120) * 0.2, 1e-6);
    }
  }
});

test('posterior acromial height, tilt and coverage on the Y-view (Meyer)', () => {
  assert.equal(protocolFor('native', 'xray', 'y').id, 'native-y');
  assert.deepEqual(viewsFor('native'), ['ap', 'axillary', 'y']);
  assert.deepEqual(viewsFor('reverse'), ['ap']);
  // reference line vertical through the centre of the Y; the image may be either way round
  for (const flip of [1, -1]) {
    const L = { yc: { x: 500, y: 500 }, ia: { x: 500, y: 900 }, pa: { x: 500 - flip * 150, y: 375 }, aa: { x: 500 + flip * 100, y: 300 } };
    const r = byId(evaluate(PROTOCOLS['native-y'], { L, state: {}, mm: 0.2, lateralSign: 1 }));
    near(r.pah.value, 125 * 0.2, 1e-6, 'PAH');
    assert.equal(r.pah.status, 'out');                                   // 25 mm > 23 mm
    near(r.pac.value, Math.atan2(150, 125) * 180 / Math.PI, 1e-6, 'PAC');
    near(r.pat.value, Math.acos(75 / Math.hypot(250, 75)) * 180 / Math.PI, 1e-6, 'PAT');
    const s = PROTOCOLS['native-y'].synthesis(r);
    assert.equal(s[0].status, 'out');
  }
});

test('SSF estimate from the glenoid rim is medial, rising and tied to the rim', () => {
  for (const side of [1, -1]) {
    const sgt = { x: 500, y: 300 }, igr = { x: 500, y: 500 };
    const l = ssfFromGlenoid(sgt, igr, side, 15);
    assert.ok((l.b.x - l.a.x) * side < 0, 'runs medially');
    assert.ok(l.b.y < l.a.y, 'rises medially');
    near(Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y), 2.1 * 200, 1e-6);
  }
  // seeding fills it on hemi films from the estimated rim points, and never on reverse films
  const det = { side: 'right-of-glenoid', estimates: { 'pyc-ap': { sgt: { x: 500, y: 300, confidence: 0.4 }, igr: { x: 500, y: 500, confidence: 0.4 } } } };
  const s = seedXray(PROTOCOLS['pyc-ap'], det);
  assert.ok(s.values.ssf && s.state.ssf === 'estimated');
  const s2 = seedXray(PROTOCOLS['rsa-ap'], { side: 'right-of-glenoid', estimates: { 'rsa-ap': { sgt: { x: 500, y: 300, confidence: 0.4 }, igr: { x: 500, y: 500, confidence: 0.4 } } } });
  assert.equal(s2.values.ssf, undefined);
});

// ── comparison ──
const bundle = (pid, L, side, mm, src, findings = {}) => {
  const p = PROTOCOLS[pid];
  const ctx = ctxOf(L, side, mm, src);
  return { protocol: p, ctx, results: evaluate(p, ctx), findings: evaluateFindings(p, findings) };
};

test('comparison: pre-operative native film against a reverse, scale carried over by glenoid height', () => {
  for (const side of [1, -1]) {
    // pre-op film at half the pixel size of the post-op film (different magnification), uncalibrated
    const pre = {
      head: { cx: 290, cy: 160, r: 50 }, sgt: { x: 250, y: 140 }, igr: { x: 250, y: 220 }, acr: { x: 320, y: 100 }, acu: { x: 300, y: 104 },
      gts: { x: 315, y: 135 }, gtl: { x: 335, y: 160 },
    };
    const post = {
      gs: { cx: 520, cy: 360, r: 90 }, face: { a: { x: 500, y: 280 }, b: { x: 500, y: 440 } }, stem: { a: { x: 600, y: 420 }, b: { x: 600, y: 900 } },
      sgt: { x: 500, y: 280 }, igr: { x: 500, y: 440 }, acr: { x: 640, y: 200 }, acu: { x: 600, y: 208 },
      gts: { x: 630, y: 330 }, gtl: { x: 690, y: 380 },
    };
    const e = bundle('native-ap', pre, side, null, null);
    const c = bundle('rsa-ap', post, side, 0.2, 'implant');
    const sc = commonScale(e, c);
    assert.equal(sc.mode, 'glenoid');
    near(sc.f[1], 0.2, 1e-9); near(sc.f[0], 0.4, 1e-9);   // glenoid height 160 px × 0.2 = 32 mm = 80 px × 0.4
    const r = compareFilms(e, c);
    assert.equal(r.type, 'preop-reverse');
    const atd = r.rows.find((x) => x.id === 'atd');
    near(atd.earlier, Math.hypot(15, 31) * 0.4, 1e-6);
    near(atd.current, Math.hypot(30, 122) * 0.2, 1e-6);
    assert.equal(atd.status, atd.change >= 0 && atd.change <= 20 ? 'good' : atd.change < 0 ? 'out' : 'borderline');
    assert.match(atd.label, /lengthening/i);
    assert.ok(r.rows.find((x) => x.id === 'lsa') && r.rows.find((x) => x.id === 'dsa'));
  }
});

test('comparison: reverse follow-up flags acromion–tuberosity rise, baseplate tilt and notching progression', () => {
  const base = {
    gs: { cx: 520, cy: 360, r: 90 }, face: { a: { x: 500, y: 280 }, b: { x: 500, y: 440 } }, stem: { a: { x: 600, y: 420 }, b: { x: 600, y: 900 } },
    sgt: { x: 500, y: 280 }, igr: { x: 500, y: 440 }, acr: { x: 640, y: 200 }, acu: { x: 600, y: 208 }, ssf: { a: { x: 480, y: 290 }, b: { x: 200, y: 290 } },
    gts: { x: 630, y: 330 }, gtl: { x: 690, y: 380 },
  };
  const later = JSON.parse(JSON.stringify(base));
  later.acu = { x: 600, y: 168 };                                         // acromion 40 px = 8 mm higher
  const t = rad(12);                                                       // face tilted 12°
  later.face = { a: { x: 500 - 80 * Math.sin(t), y: 360 - 80 * Math.cos(t) }, b: { x: 500 + 80 * Math.sin(t), y: 360 + 80 * Math.cos(t) } };
  for (const side of [1, -1]) {
    const e = bundle('rsa-ap', base, side, 0.2, 'implant', { notching: '1' });
    const c = bundle('rsa-ap', later, side, 0.2, 'implant', { notching: '3' });
    const r = compareFilms(e, c, { months: 12 });
    const by = Object.fromEntries(r.rows.map((x) => [x.id, x]));
    assert.equal(r.type, 'followup-reverse');
    assert.equal(r.scale.mode, 'implant');
    near(by.atd.change, Math.hypot(30, 162) * 0.2 - Math.hypot(30, 122) * 0.2, 1e-6);
    assert.equal(by.atd.status, 'out');
    near(Math.abs(by.tilt.change), 12, 1e-6);
    assert.equal(by.tilt.status, 'out');
    assert.equal(by.gtCor.status, 'good');
    const n = r.findings.find((f) => f.id === 'notching');
    assert.equal(n.status, 'out');
    assert.match(n.say, /Progressed/);
  }
});

test('comparison: Schippers medialisation graded by rate when the interval is given', () => {
  const mk = (cx) => ({
    head: { cx, cy: 320, r: 100 }, ssf: { a: { x: 600, y: 300 }, b: { x: 200, y: 300 } }, acr: { x: 780, y: 180 },
    shaftD: { a: { x: 600, y: 700 }, b: { x: 700, y: 700 } }, stem: { a: { x: 650, y: 420 }, b: { x: 650, y: 900 } },
  });
  for (const side of [1, -1]) {
    const e = bundle('pyc-ap', mk(650), side, null, null), c = bundle('pyc-ap', mk(630), side, null, null);   // 20 px = 20% of d
    const slow = compareFilms(e, c, { months: 60 }), fast = compareFilms(e, c, { months: 12 }), none = compareFilms(e, c);
    const ox = (r) => r.rows.find((x) => x.id === 'schOX');
    near(ox(slow).change, 20, 1e-6);
    assert.equal(ox(slow).status, 'good');        // 0.33% a month
    assert.equal(ox(fast).status, 'out');         // 1.67% a month
    assert.equal(ox(none).status, 'borderline');  // 20%: measurable, under mean + SD
    assert.equal(none.scale.mode, 'none');        // no rim points, no calibration: distances skipped
    assert.ok(!none.rows.some((x) => x.id === 'ahdHead'));
  }
});

test('glenoid erosion pace against the pyrocarbon series (0.8 mm year one, 1.4 mm at 5.5 years)', () => {
  assert.match(erosionPace(1, 12), /about 0\.8 mm over 12 months.*within that pace/);
  assert.match(erosionPace(1.4, 66), /about 1\.4 mm over 66 months.*within that pace/);
  assert.match(erosionPace(3, 12), /faster/);
});

test('comparison warns when arm position differs by more than 10°', () => {
  const mk = (deg) => ({
    gs: { cx: 520, cy: 360, r: 90 }, face: { a: { x: 500, y: 280 }, b: { x: 500, y: 440 } },
    stem: { a: { x: 600, y: 420 }, b: { x: 600 + 400 * Math.sin(rad(deg)), y: 420 + 400 * Math.cos(rad(deg)) } },
    sgt: { x: 500, y: 280 }, igr: { x: 500, y: 440 }, acr: { x: 640, y: 200 }, gts: { x: 630, y: 330 }, gtl: { x: 690, y: 380 },
  });
  const r = compareFilms(bundle('rsa-ap', mk(5), 1, 0.2, 'implant'), bundle('rsa-ap', mk(25), 1, 0.2, 'implant'));
  near(r.rows.find((x) => x.id === 'hara').change, 20, 1e-6);
  assert.ok(r.notes.some((n) => /abducted/.test(n)));
});

// ── arm-position normalisation ──
import { neutralise, rotateHumerus, SHARA_NEUTRAL } from '../../src/measure/neutral.js';
import { hara as haraOf, shara as sharaOf } from '../../src/measure/protocols/xray-common.js';

test('normalisation rotates the humerus about the centre of rotation to HARA 0° or to the scapula', () => {
  for (const side of [1, -1]) {
    const top = { x: 600, y: 330 }, len = 400, ab = 20;
    const L = {
      gs: { cx: 520, cy: 300, r: 90 }, face: { a: { x: 470, y: 210 }, b: { x: 470, y: 390 } },
      stem: { a: top, b: { x: top.x + len * Math.sin(rad(ab)), y: top.y + len * Math.cos(rad(ab)) } },
      sgt: { x: 470, y: 210 }, igr: { x: 470, y: 390 }, acr: { x: 690, y: 170 }, acu: { x: 640, y: 180 },
      ssf: { a: { x: 450, y: 220 }, b: { x: 150, y: 190 } }, gts: { x: 660, y: 290 }, gtl: { x: 720, y: 340 },
    };
    const ctx = ctxOf(L, side);
    const n = neutralise(PROTOCOLS['rsa-ap'], ctx, 'vertical');
    assert.ok(n.ok);
    near(haraOf({ ...ctx, L: n.L }), 0, 1e-9, 'HARA after');
    near(Math.abs(n.deg), ab, 1e-9);
    // rigid: distances to the centre of rotation and within the humerus are kept; scapular landmarks do not move
    const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y), c = { x: ctx.L.gs.cx, y: ctx.L.gs.cy };
    near(d(n.L.gtl, c), d(ctx.L.gtl, c), 1e-9); near(d(n.L.gts, n.L.gtl), d(ctx.L.gts, ctx.L.gtl), 1e-9);
    assert.deepEqual(n.L.acr, ctx.L.acr); assert.deepEqual(n.L.gs, ctx.L.gs);
    // bringing an abducted arm down raises the DSA and lowers the LSA (the direction reported by Mitrousias 2026)
    const raw = byId(evaluate(PROTOCOLS['rsa-ap'], ctx)), neu = byId(evaluate(PROTOCOLS['rsa-ap'], { ...ctx, L: n.L, raw: ctx }));
    assert.ok(neu.dsa.value > raw.dsa.value, `DSA ${raw.dsa.value} → ${neu.dsa.value}`);
    assert.ok(neu.lsa.value < raw.lsa.value, `LSA ${raw.lsa.value} → ${neu.lsa.value}`);
    near(neu.hara.value, ab, 1e-9, 'HARA is reported as taken');
    const s = neutralise(PROTOCOLS['rsa-ap'], ctx, 'scapula');
    near(sharaOf({ ...ctx, L: s.L }), SHARA_NEUTRAL, 1e-9, 'SHARA after');
  }
});

test('normalisation of a native film turns the head about its own centre and needs the shaft line', () => {
  const L = {
    head: { cx: 600, cy: 300, r: 100 }, sgt: { x: 480, y: 220 }, igr: { x: 480, y: 400 }, acr: { x: 700, y: 160 }, acu: { x: 640, y: 170 },
    gts: { x: 680, y: 250 }, gtl: { x: 720, y: 300 },
  };
  assert.equal(neutralise(PROTOCOLS['native-ap'], ctxOf(L, 1), 'vertical').ok, false);
  const L2 = { ...L, hcl: { a: { x: 600, y: 420 }, b: { x: 700, y: 820 } } };
  const ctx = ctxOf(L2, 1);
  const n = neutralise(PROTOCOLS['native-ap'], ctx, 'vertical');
  assert.ok(n.ok);
  assert.deepEqual(n.L.head, ctx.L.head);
  const a = byId(evaluate(PROTOCOLS['native-ap'], ctx)), b = byId(evaluate(PROTOCOLS['native-ap'], { ...ctx, L: n.L }));
  near(a.ahd.value, b.ahd.value, 1e-9, 'AHD unchanged');
  assert.notEqual(a.atd.value, b.atd.value);
  // the rotation helper leaves scapular landmarks untouched
  const r = rotateHumerus(ctx.L, { x: 600, y: 300 }, 30);
  assert.deepEqual(r.acu, ctx.L.acu);
});

test('comparison matches arm position in either direction or to the standard, and gives headline cards', () => {
  const mk = (deg) => ({
    gs: { cx: 520, cy: 360, r: 90 }, face: { a: { x: 500, y: 280 }, b: { x: 500, y: 440 } },
    stem: { a: { x: 600, y: 420 }, b: { x: 600 + 400 * Math.sin(rad(deg)), y: 420 + 400 * Math.cos(rad(deg)) } },
    sgt: { x: 500, y: 280 }, igr: { x: 500, y: 440 }, acr: { x: 640, y: 200 }, gts: { x: 630, y: 330 }, gtl: { x: 690, y: 380 },
  });
  // the same construct with the humerus turned 20° about the centre of rotation
  const e = bundle('rsa-ap', mk(5), 1, 0.2, 'implant'), c = bundle('rsa-ap', rotateHumerus(mk(5), { x: 520, y: 360 }, 20), 1, 0.2, 'implant');
  near(Math.abs(c.results.find((x) => x.id === 'hara').value - e.results.find((x) => x.id === 'hara').value), 20, 1e-6);
  // same construct, different arm position: once matched (either way) the angles agree
  for (const mode of ['toEarlier', 'toCurrent', 'standard']) {
    const r = compareFilms(e, c, { match: mode });
    assert.ok(r.match.ok, mode);
    near(r.rows.find((x) => x.id === 'dsa').change, 0, 1e-6, `${mode} DSA`);
    near(r.rows.find((x) => x.id === 'lsa').change, 0, 1e-6, `${mode} LSA`);
    assert.deepEqual(r.key.map((k) => k.id), ['dist', 'lat']);
  }
  const t = compareFilms(e, c, { match: 'toCurrent' });
  assert.ok(t.match.per.earlier && !t.match.per.current);
  near(t.match.want, t.match.before.current, 1e-6);
  const s = compareFilms(e, c, { match: 'standard' });
  assert.ok(s.match.per.earlier && s.match.per.current);
});

test('population reference range grades metrics with no cut-off and adds a z-score', async () => {
  const { normRange } = await import('../../src/measure/core.js');
  const n = normRange({ mean: 53, sd: 4, n: 156, src: 'X' }, 62);
  near(n.lo, 53 - 7.84, 1e-9); assert.equal(n.inside, false); near(n.z, 2.25, 1e-9);
  assert.match(n.text, /Outside the range of 95%/);
});

test('training: adapt() moves a learned landmark towards reader corrections, the corpus counting as a few films', async () => {
  const { adapt } = await import('../../src/detect/learned.js');
  const model = { landmarks: { acr: { frame: 'scap', method: 'prior', q: [0, 0], sd: [0.2, 0.2], n: 90 }, gts: { frame: 'hum', method: 'heuristic', q: [1, 1], sd: [0.2, 0.2] } }, lines: {} };
  const rec = [{ type: 'reverse', id: 'acr', frame: 'scap', q: [1, 2], t: 1 }, { type: 'reverse', id: 'acr', frame: 'scap', q: [1, 2], t: 1 }, { type: 'hemi', id: 'acr', frame: 'scap', q: [9, 9] }, { type: 'reverse', id: 'gts', frame: 'hum', q: [2, 2] }];
  const a = adapt(model, rec, 'reverse', { prior: 3 });
  assert.deepEqual(a.landmarks.acr.q, [0.25, 0.5]);            // (3·0 + 1) / 4, (3·0 + 2) / 4: the repeated record counts once
  assert.equal(a.landmarks.acr.adapted, 1);
  assert.ok(a.landmarks.acr.sd[1] >= 0.75);                     // the search still reaches the corrected position
  assert.equal(a.landmarks.gts.method, 'heuristic');            // fewer than three corrections: left alone
  assert.deepEqual(model.landmarks.acr.q, [0, 0]);              // input untouched
  const b = adapt(model, [1, 2, 3].map((t) => ({ type: 'reverse', id: 'gts', frame: 'hum', q: [2, 3], t })), 'reverse');
  assert.equal(b.landmarks.gts.method, 'prior');
  assert.deepEqual(b.landmarks.gts.q, [2, 3]);
});

test('training: corrected patches are kept as examples and found again on the same image', async () => {
  const { adapt, frames, patch, placeLearned, toFrame, DEFAULT_PATCH } = await import('../../src/detect/learned.js');
  // a textured synthetic image; a landmark the model only knows by position
  const w = 400, h = 400, data = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data[y * w + x] = 100 + 60 * Math.sin(x / 7) * Math.cos(y / 11) + 40 * Math.sin((x + 2 * y) / 23) + ((x * 7919 + y * 104729) % 97) / 5;
  const g = { width: w, height: h, data };
  const F = frames({ centre: [200, 200], r: 40, stem: { a: [230, 260], b: [250, 390] } }, 1);
  const model = { landmarks: { gtl: { frame: 'hum', method: 'prior', q: [1, 0.7], sd: [0.37, 0.55], n: 100 } }, lines: {} };
  const truth = [1.5, 1.05];
  const p = Array.from(patch(g, F.hum, truth, DEFAULT_PATCH.N, DEFAULT_PATCH.half));
  const m = adapt(model, [{ type: 'reverse', id: 'gtl', frame: 'hum', q: truth, patch: p, t: 1 }], 'reverse');
  assert.equal(m.landmarks.gtl.method, 'template');
  assert.equal(m.landmarks.gtl.exemplars.length, 1);
  const est = placeLearned(g, F, m).gtl;
  const q = toFrame(F.hum, [est.x, est.y]);
  assert.ok(Math.hypot(q[0] - truth[0], q[1] - truth[1]) < 0.05, `found at ${q}`);
  assert.ok(est.confidence > 0.5);
});

test('training: build-time merge validates records and lists what it merged', async () => {
  const { validRecords, mergeModel } = await import('../../src/detect/training-merge.js');
  const good = { type: 'reverse', id: 'acr', frame: 'scap', q: [1, 2], t: 5 };
  const recs = validRecords({ kind: 'landmark-corrections', records: [good, { ...good, id: '<script>' }, { ...good, q: [1, NaN] }, { ...good, type: 'x' }, { ...good, q: [99, 0] }] });
  assert.equal(recs.length, 1);
  assert.deepEqual(validRecords({ kind: 'other', records: [good] }), []);
  const model = { version: 1, types: { reverse: { landmarks: { acr: { frame: 'scap', method: 'prior', q: [0, 0], sd: [0.2, 0.2], n: 9 } }, lines: {} } } };
  const m = mergeModel(model, [...recs, ...recs], { prior: 3 });
  assert.deepEqual(m.types.reverse.landmarks.acr.q, [0.25, 0.5]);
  assert.equal(m.types.reverse.landmarks.acr.adapted, undefined);
  assert.deepEqual(m.merged, ['reverse:acr:5']);
  assert.equal(mergeModel(model, []), model);
});

test('training: glenosphere corrections are learned relative to the detected circle and pick a found circle', async () => {
  const { adapt, correctCircle, detFrame, toFrame } = await import('../../src/detect/learned.js');
  const { validRecords, mergeModel } = await import('../../src/detect/training-merge.js');
  // detected: a small circle on the upper dome; face vertical at x = 100, humerus to the left (lateral = -x)
  const g = { cx: 90, cy: 100, r: 40, face: { a: [100, 60], b: [100, 140] },
    alts: [{ cx: 92, cy: 130, r: 60 }, { cx: 30, cy: 200, r: 30 }] };
  const F = detFrame(g, -1);
  assert.deepEqual(F.lat, [-1, 0]);
  // the reader drew the larger, lower circle on three films
  const q = toFrame(F, [93, 128]).map((v) => +v.toFixed(3));
  const recs = [1, 2, 3].map((t) => ({ type: 'reverse', id: 'gs', frame: 'det', q, s: 1.45, t }));
  const m = adapt({ landmarks: {} }, [...recs, recs[0]], 'reverse');
  assert.equal(m.circle.n, 3);
  assert.ok(Math.abs(m.circle.sc - 1.45) < 1e-9 && m.circle.s > 1.1 && m.circle.s < 1.2, 'shrunk towards no change, corpus counting as 8 films');
  // a found circle near where readers put it is taken as is
  const c = correctCircle(g, m.circle, -1);
  assert.equal(c.from, 'alt');
  assert.deepEqual([c.cx, c.cy, c.r], [92, 130, 60]);
  // no such circle: moved part of the way
  const c2 = correctCircle({ ...g, alts: [] }, m.circle, -1);
  assert.equal(c2.from, 'shift');
  assert.ok(c2.r > 44 && c2.r < 48 && c2.cy > 100);
  assert.equal(correctCircle(g, undefined, -1), null);
  // build-time merge: circle records validated and compacted; the shipped model keeps learning on top
  const ok = validRecords({ kind: 'landmark-corrections', records: [...recs, { ...recs[0], s: 9 }, { ...recs[0], s: undefined }, { ...recs[0], type: 'native' }] });
  assert.equal(ok.length, 3);
  const shipped = mergeModel({ version: 1, types: { reverse: { landmarks: {}, lines: {} } } }, ok);
  assert.deepEqual(Object.keys(shipped.types.reverse.circle).sort(), ['n', 'q', 'qc', 's', 'sc']);
  assert.deepEqual(shipped.merged, ['reverse:gs:1', 'reverse:gs:2', 'reverse:gs:3']);
  const more = adapt(shipped.types.reverse, [{ ...recs[0], t: 9 }], 'reverse');
  assert.equal(more.circle.n, 4);
  assert.ok(more.circle.s > shipped.types.reverse.circle.s);
});

test('reverse: mDSA at the superior glenoid tubercle, and the LSA reference follows the chosen humeral design', async () => {
  const { evaluate } = await import('../../src/measure/core.js');
  const P = (await import('../../src/measure/protocols/rsa-ap.js')).default;
  const L = { sgt: { x: 0, y: 0 }, acr: { x: 10, y: -10 }, hoc: { x: 0, y: 10 }, gtl: { x: 20, y: 12 } };
  const get = (findings) => Object.fromEntries(evaluate(P, { L, state: {}, mm: 0.2, findings }).map((r) => [r.id, r]));
  const r = get({});
  near(r.mdsa.value, 135, 1e-9);                                   // 45° above the horizontal + 90° below
  assert.equal(r.mdsa.norm.src, 'Yanagi 2026');
  assert.equal(r.lsa.norm.src, 'Sahin 2025');
  assert.equal(get({ design: 'onlay' }).lsa.norm.mean, 79);
  assert.equal(get({ design: 'inlay' }).lsa.norm.mean, 85);
  assert.match(get({ design: 'inlay' }).lsa.normText, /Yanagi 2026 \(inlay\)/);
});
