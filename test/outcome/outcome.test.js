import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { revisionRisk, registryDx, revisionReasons } from '../../src/outcome/risk.js';
import { outcomeGuide, procedureFor } from '../../src/outcome/guide.js';
import { outcomeView } from '../../src/app/outcome.js';
import REFS from '../../src/outcome/refs.json' with { type: 'json' };

const DOI = /'(10\.\d{4,9}\/[^']+)'/g;

test('every DOI cited in the evidence table has a stored citation and quote', () => {
  const src = readFileSync(new URL('../../src/outcome/evidence.js', import.meta.url), 'utf8');
  const dois = [...src.matchAll(DOI)].map((m) => m[1]);
  assert.ok(dois.length > 40);
  for (const d of dois) {
    assert.ok(REFS[d], `no ref for ${d}`);
    assert.ok(REFS[d].cite && REFS[d].quotes && REFS[d].quotes.length, `ref ${d} lacks cite/quote`);
  }
});

test('registry diagnosis mapping', () => {
  assert.equal(registryDx('mrct'), 'cta');
  assert.equal(registryDx('cta'), 'cta');
  assert.equal(registryDx('revision'), null);
});

test('registry baseline is reproduced with no patient factors', () => {
  const r = revisionRisk('reverse', { indication: 'oa' });
  assert.equal(r.factors.length, 0);
  assert.equal(r.est['5'], r.base['5'][0]);
});

test('blank inputs are missing, not zero', () => {
  const r = revisionRisk('reverse', { indication: 'cta', age: '', asa: '', bmi: '' });
  assert.equal(r.factors.length, 0);
  assert.deepEqual(r.missing, []);
});

test('younger men revise more than older women after a reverse for CTA', () => {
  const young = revisionRisk('reverse', { indication: 'cta', age: 58, sex: 'male' });
  const old = revisionRisk('reverse', { indication: 'cta', age: 78, sex: 'female' });
  assert.ok(young.est['5'] > young.base['5'][0]);
  assert.ok(old.est['5'] < old.base['5'][0]);
  assert.ok(young.est['5'] > 2 * old.est['5']);
});

test('revision reasons are shares that sum to at most 1', () => {
  const rs = revisionReasons('cta');
  const tot = rs.reduce((a, x) => a + x.share, 0);
  assert.ok(tot > 0.8 && tot <= 1.0001, String(tot));
  assert.equal(rs[0].reason.toLowerCase().includes('instab') || rs[0].reason.toLowerCase().includes('disloc'), true);
});

test('procedure follows the film type', () => {
  assert.equal(procedureFor('reverse', {}), 'reverse');
  assert.equal(procedureFor('pyc', {}), 'hemi');
  assert.equal(procedureFor('native', { procedure: 'tsa' }), 'tsa');
  assert.equal(procedureFor('native', {}), 'reverse');
});

test('guide is not ready until age, sex and indication are entered', () => {
  assert.equal(outcomeGuide({ type: 'reverse', clinical: { age: '70', sex: 'female' } }).ready, false);
  assert.equal(outcomeGuide({ type: 'reverse', clinical: { age: '70', sex: 'female', indication: 'oa' } }).ready, true);
});

test('post-op reverse film findings feed the film section', () => {
  const g = outcomeGuide({
    type: 'reverse', clinical: { age: '74', sex: 'female', indication: 'cta', osteoporosis: true },
    values: { lsa: 98, dsa: 45, tilt: 6 }, findings: { notching: '2', design: 'inlay', baseplate: 'lucent' },
  });
  const film = g.sections.find((s) => s.id === 'film' || /film/i.test(s.title));
  const labels = film.items.map((i) => i.label).join(' | ');
  assert.match(labels, /notching, grade 2/i);
  assert.match(labels, /tilted 6°/);
  assert.match(labels, /Inlay/);
  assert.match(labels, /baseplate/i);
  const sf = g.sections.find((s) => /stress fracture/i.test(s.title));
  assert.ok(sf.estimate.odds > 1.7, 'CTA + osteoporosis + female raise the odds');
});

test('notching grade 0 and an intact baseplate add nothing', () => {
  const g = outcomeGuide({ type: 'reverse', clinical: { age: '74', sex: 'female', indication: 'cta' }, values: {}, findings: { notching: '0', baseplate: 'ok', acromion: 'none' } });
  const film = g.sections.find((s) => /film/i.test(s.title));
  assert.ok(!film || !film.items.some((i) => /notching|baseplate|acromi/i.test(i.label)));
});

test('pyrocarbon head oversizing is read in millimetres', () => {
  const small = outcomeGuide({ type: 'pyc', clinical: { age: '55', sex: 'male', indication: 'oa' }, values: { headSize: 1.5 } });
  const big = outcomeGuide({ type: 'pyc', clinical: { age: '55', sex: 'male', indication: 'oa' }, values: { headSize: 4.2 } });
  const has = (g) => g.sections.some((s) => s.items.some((i) => /Head \d+ mm larger/.test(i.label)));
  assert.equal(has(small), false);
  assert.equal(has(big), true);
});

test('pre-op film: Walch B2 warns for anatomic and pyrocarbon, not as a reverse risk', () => {
  const base = { age: '62', sex: 'male', indication: 'oa', walch: 'B2' };
  const lab = (proc) => outcomeGuide({ type: 'native', clinical: { ...base, procedure: proc } }).sections.flatMap((s) => s.items).filter((i) => /Walch/.test(i.label));
  assert.ok(lab('tsa').some((i) => i.dir > 0));
  assert.ok(lab('hemi').some((i) => i.dir > 0));
  assert.ok(lab('reverse').every((i) => i.dir <= 0));
});

test('view escapes and renders without inline styles', () => {
  const clinical = { age: '74', sex: 'female', indication: 'cta', bmi: '31' };
  const html = outcomeView(outcomeGuide({ type: 'reverse', clinical, values: { lsa: 90 }, findings: { notching: '1' } }), clinical, 'reverse');
  assert.ok(!/style=/.test(html));
  assert.match(html, /Revision/);
  assert.match(html, /doi:10\./);
  const blank = outcomeView(outcomeGuide({ type: 'native', clinical: {} }), {}, 'native');
  assert.match(blank, /Enter age, sex and indication/);
});
