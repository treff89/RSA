// Batch detection over the open-access regression set (fetch.py first): one JSON line per film; resumes.
// node test/corpus/oa/run.mjs <list of recipe file paths> <out.jsonl>
// batch reverse detection over the OA corpus: one JSON line per film
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { grayWithoutOverlay } from '../../../src/detect/overlay.js';
import { detectXray } from '../../../src/detect/radiograph.js';
const list = fs.readFileSync(process.argv[2], 'utf8').trim().split('\n');
const out = process.argv[3];
const done = new Set(fs.existsSync(out) ? fs.readFileSync(out, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l).file) : []);
for (const f of list) {
  if (done.has(f)) continue;
  const t = Date.now();
  let row;
  try {
    const buf = execFileSync('python3', ['-I', new URL('../decode.py', import.meta.url).pathname, new URL('img/' + f, import.meta.url).pathname], { maxBuffer: 1 << 30 });
    const w = buf.readUInt32LE(0), h = buf.readUInt32LE(4);
    const { gray } = grayWithoutOverlay(new Uint8Array(buf.buffer, buf.byteOffset + 8, w * h * 4), w, h);
    const d = detectXray({ width: w, height: h, data: gray }, { implant: 'reverse' });
    row = { file: f, w, h, kind: d.kind, conf: d.confidence, gs: d.reverse && d.reverse.glenosphere, stem: d.stem, side: d.side, est: d.estimates['rsa-ap'] || d.estimates['native-ap'] || null, head: d.head || null, ms: Date.now() - t, err: d.error || null };
  } catch (e) { row = { file: f, err: String(e.message || e).slice(0, 200), ms: Date.now() - t }; }
  fs.appendFileSync(out, JSON.stringify(row) + '\n');
}
