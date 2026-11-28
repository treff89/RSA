// Fold training-mode exports (rsa-check-training.json from the app's Landmarks tab) into the shipped landmark
// model permanently:  node test/corpus/merge-training.mjs <export.json>… [--prior 8] [--dry]
// The build already folds everything in training/ in at bundle time (build.mjs); use this only to bake a set of
// corrections into src/detect/model.json itself. --prior: how many films the annotated corpus counts as against the
// corrections (see adapt() in src/detect/learned.js). Repeated records count once.
import fs from 'node:fs';
import { CORPUS_PRIOR } from '../../src/detect/learned.js';
import { validRecords, mergeModel } from '../../src/detect/training-merge.js';

const args = process.argv.slice(2);
const pi = args.indexOf('--prior');
const prior = pi >= 0 ? Number(args.splice(pi, 2)[1]) : CORPUS_PRIOR;
const dry = args.includes('--dry');
const files = args.filter((a) => a !== '--dry');
if (!files.length) { console.error('usage: node test/corpus/merge-training.mjs <export.json>… [--prior 8] [--dry]'); process.exit(1); }
const path = new URL('../../src/detect/model.json', import.meta.url);
const model = JSON.parse(fs.readFileSync(path, 'utf8'));
const rec = [];
for (const f of files) {
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  if (j.kind !== 'landmark-corrections' || !Array.isArray(j.records)) throw new Error(`${f}: not an RSA Check training export`);
  rec.push(...validRecords(j));
}
const out = mergeModel(model, rec, { prior });
for (const [type, m] of Object.entries(out.types)) {
  for (const [id, l] of Object.entries(m.landmarks)) {
    const o = model.types[type].landmarks[id];
    if (l === o) continue;
    console.log(`${type} ${id}: q ${o.q.map((v) => v.toFixed(3))} → ${l.q.map((v) => v.toFixed(3))}; ${(l.exemplars || []).length} examples${o.method !== l.method ? `; ${o.method} → ${l.method}` : ''}`);
  }
}
delete out.merged;   // baked in: the app should not treat these as already counted from training/
out.note = `${model.note || ''}${model.note ? ' ' : ''}Merged ${rec.length} reader corrections (${new Date().toISOString().slice(0, 10)}).`;
if (!dry) fs.writeFileSync(path, JSON.stringify(out));
console.log(dry ? 'dry run: model.json not changed' : 'model.json updated');
