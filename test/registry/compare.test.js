import test from 'node:test';
import assert from 'node:assert/strict';
import DATA from '../../src/registry/data.json' with { type: 'json' };
import { rankGroup, cellValue, survivalPoints, groupRegistries, details, MIN_RANK_N } from '../../src/registry/compare.js';

const im = (id, entries) => ({ id, entries });
const km = (n, five) => ({ n, cpr: { 5: [five, five - 1, five + 1] } });

test('ranking: best green, next two blue, worst three red', () => {
  const ims = [1, 2, 3, 4, 5, 6, 7, 8].map((v) => im(`i${v}`, { X: km(500, v) }));
  const r = rankGroup(ims, ['X'], 5);
  assert.deepEqual(ims.map((x) => r[x.id].X.tone), ['best', 'good', 'good', '', '', 'worst', 'worst', 'worst']);
});

test('ranking: with few implants red never overwrites green or blue; ties share a rank', () => {
  const ims = [im('a', { X: km(500, 2) }), im('b', { X: km(500, 3) }), im('c', { X: km(500, 3) }), im('d', { X: km(500, 9) })];
  const r = rankGroup(ims, ['X'], 5);
  assert.deepEqual(['a', 'b', 'c', 'd'].map((k) => r[k].X.tone), ['best', 'good', 'good', 'worst']);
  assert.equal(r.c.X.rank, 2);
});

test(`ranking skips small series (< ${MIN_RANK_N}) and missing horizons; NZJR ranks by rate`, () => {
  const ims = [im('a', { X: km(50, 0) }), im('b', { X: { n: 300, cpr: { 1: [1, 0, 2] } } }), im('c', { X: km(300, 4) }), im('d', { Z: { n: 400, rate: [0.5, 0.3, 0.8], cy: 2000 } })];
  const r = rankGroup(ims, ['X', 'Z'], 5);
  assert.equal(r.a, undefined);
  assert.equal(r.b, undefined);
  assert.equal(r.c.X.tone, 'best');
  assert.equal(r.d.Z.rank, 1);
  assert.equal(cellValue(ims[3].entries.Z, 5), 0.5);
});

test('survival curves: KM points from 100 %, constant-rate curve for revision rates', () => {
  const k = survivalPoints({ n: 100, cpr: { 1: [2, 1, 3], 5: [5, 4, 6] } });
  assert.equal(k.modelled, false);
  assert.deepEqual(k.pts.map((p) => p.s), [100, 98, 95]);
  assert.equal(k.pts[2].lo, 94);
  const z = survivalPoints({ n: 100, cy: 500, rate: [1, 0.5, 2] });
  assert.equal(z.modelled, true);
  const at5 = z.pts.find((p) => p.t === 5);
  assert.ok(Math.abs(at5.s - 100 * Math.exp(-0.05)) < 1e-9);
  assert.ok(at5.lo < at5.s && at5.s < at5.hi);
  assert.equal(z.pts.at(-1).t, 10);   // twice the 5-year mean follow-up
});

test('bundled registry data: four groups, every registry cited, numbers internally consistent', () => {
  assert.deepEqual(DATA.groups.map((g) => g.id), ['reverse', 'hemi', 'stemless', 'tsa']);
  for (const r of Object.values(DATA.registries)) { assert.ok(r.report && r.url && r.metric); }
  for (const g of DATA.groups) assert.ok(DATA.implants.filter((x) => x.group === g.id).length >= 5, g.id);
  for (const x of DATA.implants) {
    assert.ok(Object.keys(x.entries).length >= 1, x.id);
    for (const [reg, e] of Object.entries(x.entries)) {
      for (const one of [e, ...(e.alts || [])]) {
        assert.ok(one.n > 0 && one.ref, `${x.id} ${reg}`);
        let prev = 0;
        for (const [y, [v, lo, hi]] of Object.entries(one.cpr || {}).sort((a, b) => a[0] - b[0])) {
          assert.ok(lo <= v && v <= hi, `${x.id} ${reg} ${y} yr CI`);
          assert.ok(v >= prev, `${x.id} ${reg}: cumulative revision falls at ${y} yr`);
          prev = v;
        }
        if (one.rate) assert.ok(one.rate[1] <= one.rate[0] && one.rate[0] <= one.rate[2]);
      }
    }
  }
  // anchors copied by hand from the reports
  const dx = DATA.implants.find((x) => x.id === 'delta-xtend').entries;
  assert.deepEqual(dx.AOA.cpr[5], [3.2, 2.8, 3.8]);         // AOANJRR 2026 SSR171
  assert.deepEqual(dx.NJR.cpr[5], [2.1, 1.68, 2.62]);       // NJR 23rd report Table 3.S10
  assert.deepEqual(dx.LROI.cpr[5], [2.74, 2.03, 3.45]);     // LROI 2026 S020
  assert.equal(dx.NZJR.rate[0], 0.68);
  const pyc = DATA.implants.find((x) => x.id === 'ascend-flex-pyc').entries;
  assert.equal(pyc.AOA.n, 905);
  assert.deepEqual(groupRegistries(DATA, 'reverse'), ['AOA', 'NJR', 'LROI', 'NZJR', 'NAR']);
});

test('hover details name the source and list alternative constructs', () => {
  const x = DATA.implants.find((i) => i.id === 'delta-xtend');
  const rows = details(x, 'NJR', x.entries.NJR, DATA.registries.NJR, null);
  const map = Object.fromEntries(rows.map(([k, v]) => [k, v]));
  assert.match(map.Source, /23rd Annual Report 2026/);
  assert.ok(rows.some(([k, v]) => k === 'Also listed' && /Delta Xtend/.test(v)));
});

test('pooled line: inverse-variance mean at each year, monotonic, lists its registries', async () => {
  const { pooledPoints } = await import('../../src/registry/compare.js');
  const x = { entries: { A: { n: 1000, cpr: { 1: [2, 1.6, 2.4], 5: [4, 3, 5] } }, B: { n: 100, cpr: { 1: [4, 2, 6], 5: [3, 0, 8] } } } };
  const p = pooledPoints(x).pts;
  assert.deepEqual(p.map((q) => q.t), [0, 1, 5]);
  // year 1: weights 1/(0.204)^2 and 1/(1.02)^2 → dominated by A
  assert.ok(p[1].s < 98 && p[1].s > 97.7, String(p[1].s));
  assert.deepEqual(p[2].regs, ['A', 'B']);
  assert.ok(p[2].s <= p[1].s);
  const perform = DATA.implants.find((i) => i.id === 'perform-perform');
  assert.ok(perform && perform.entries.NJR && perform.entries.NZJR, 'Perform / Perform Reversed is listed');
  const pp = pooledPoints(perform).pts;
  assert.ok(pp.length >= 3 && pp.every((q, i) => i === 0 || q.s <= pp[i - 1].s));
});
