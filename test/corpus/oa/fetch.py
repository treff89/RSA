#!/usr/bin/env python3
"""Rebuild the open-access regression set from recipe.json: download each source figure from the PMC CDN and crop
it. Images are third-party (CC BY / BY-NC / BY-SA, see each entry's licence) and are NOT committed to this repo;
they go to test/corpus/oa/img/ (git-ignored).  Usage: python3 -I test/corpus/oa/fetch.py [--only post|pre]"""
import io, json, os, sys, time, urllib.request
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(D, 'img')
only = sys.argv[sys.argv.index('--only') + 1] if '--only' in sys.argv else None
rec = json.load(open(os.path.join(D, 'recipe.json')))
cache = {}
for r in rec:
    if only and not r['pre_or_post'].startswith(only):
        continue
    dst = os.path.join(OUT, r['file'])
    if os.path.exists(dst):
        continue
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    if r['url'] not in cache:
        req = urllib.request.Request(r['url'], headers={'User-Agent': 'rsa-check-regression/1.0'})
        for attempt in range(3):
            try:
                cache[r['url']] = urllib.request.urlopen(req, timeout=60).read(); break
            except Exception as e:
                print('retry', r['url'], e); time.sleep(3)
        else:
            print('FAILED', r['file']); continue
        time.sleep(0.5)
    im = Image.open(io.BytesIO(cache[r['url']]))
    if list(im.size) != r['src_size']:
        print('size mismatch', r['file'], im.size, r['src_size'])
    im.crop(tuple(r['box'])).convert('RGB').save(dst, 'JPEG', quality=92)
print('done')
