import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rankCircles, sideCues, humeralStem, CIRCLE_FEATURES, SIDE_CUES } from '../../src/detect/auto.js';
import RANK from '../../src/detect/circle-rank.json' with { type: 'json' };

// a plausible glenosphere, then the same candidate with some features changed
const mean = Object.fromEntries(CIRCLE_FEATURES.map((k, i) => [k, RANK.mu[i]]));
const cand = (cx, cy, r, f = {}) => ({ cx, cy, r, run: 120, deg: 130, arc: [0, 120], f: CIRCLE_FEATURES.map((k) => ({ ...mean, ...f })[k]) });

test('the stored weights belong to the features the code computes', () => {
  assert.deepEqual(RANK.features, CIRCLE_FEATURES);
  for (const k of ['mu', 'sd', 'w']) assert.equal(RANK[k].length, CIRCLE_FEATURES.length);
});

test('a small round beside the glenosphere does not win on a tidy arc alone', () => {
  const dome = cand(100, 100, 40, { run: 0.25, sizeStem: 0.2, sizeFilm: 0.2 });
  const collar = cand(150, 160, 14, { run: 0.6, sizeStem: -0.9, sizeFilm: -0.9, along: 0.8, off: 0.2 });
  const c = rankCircles([collar, dome]);
  assert.equal(c.cx, 100);
  assert.ok(c.alts.some((a) => a.cx === 150), 'the other circle stays available as an alternative');
});

test('probability and score are finite, also for a film without a stem; ambiguity lowers them', () => {
  const sure = rankCircles([cand(100, 100, 40, { noStem: 1 }), cand(200, 200, 12, { fill: 0.2, sizeStem: -1.5, sizeFilm: -1.5 })]);
  const torn = rankCircles([cand(100, 100, 40), cand(200, 100, 40)]);
  for (const c of [sure, torn]) assert.ok(c.p > 0 && c.p <= 1 && c.score > 0 && c.score <= 0.96);
  assert.ok(sure.score > 0.6, 'a clear winner is not flagged');
  assert.ok(torn.score < 0.6, 'two equal candidates are flagged for checking');
  assert.equal(rankCircles([]), null);
});

test('a mirrored film gives mirrored left/right cues', () => {
  const w = 200, h = 200, scene = (flip) => {
    const ub = new Float32Array(w * h), mask = new Uint8Array(w * h), X = (x) => (flip ? w - 1 - x : x);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      ub[y * w + X(x)] = x < 90 ? 0.6 : 0.2;                             // chest side on the left
      if (Math.hypot(x - 90, y - 60) < 20 || (x > 60 && x < 75 && Math.abs(y - 60) < 6) || (Math.abs(x - 115) < 6 && y > 70)) mask[y * w + X(x)] = 1;
    }
    const s = flip ? -1 : 1;
    return sideCues({ w, h, ub }, { mask }, { prox: [X(115), 70], tip: [X(115), 195], d: [0, -1], n: [1, 0], len: 125, wd: 12 }, { cx: X(90), cy: 60, r: 20, arc: s > 0 ? [-60, 60] : [120, 240] });
  };
  const a = scene(false), b = scene(true);
  assert.equal(a.length, SIDE_CUES.length);
  a.forEach((v, i) => assert.ok(Math.abs(v + b[i]) < 0.05, `${SIDE_CUES[i]} ${v} ${b[i]}`));
  assert.ok(a[0] > 0 && a[2] > 0 && a[6] < 0);
});

test('a stem that starts on the humeral side is left alone; screws traced as a stem are not kept', () => {
  const w = 160, h = 200, n = w * h, u = new Float32Array(n).fill(0.3), P = { f: 1, w, h, n, u, ub: u }, M = { mask: new Uint8Array(n), labels: new Int32Array(n) };
  const c = { cx: 70, cy: 60, r: 20 };
  const real = { prox: [95, 75], tip: [100, 190], d: [0, -1], n: [1, 0], len: 115, wd: 12 };
  assert.equal(humeralStem(P, M, real, c, 1), real);
  const screws = { prox: [30, 50], tip: [95, 70], d: [-0.95, -0.3], n: [0.3, -0.95], len: 68, wd: 8 };
  assert.equal(humeralStem(P, M, screws, c, 1), null, 'nothing else to trace on an empty film');
});
