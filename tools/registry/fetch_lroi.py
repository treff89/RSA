"""LROI (Dutch Arthroplasty Register): the online annual report's tables are served as JSON. Downloads the shoulder
'survival by component' tables. usage: python -I fetch_lroi.py outdir"""
import sys, os, json, urllib.request
TABLES = ['jaarrap_S19_SurLon', 'jaarrap_S20_SurLon', 'jaarrap_S21_SurLon', 'jaarrap_s48_surlon', 'jaarrap_s71_surlon', 'jaarrap_s72_surlon']
os.makedirs(sys.argv[1], exist_ok=True)
for t in TABLES:
    req = urllib.request.Request(f'https://vragenlijst.lroi.nl/graph-json/{t}', headers={'User-Agent': 'Mozilla/5.0'})
    j = json.load(urllib.request.urlopen(req, timeout=60))
    json.dump(j, open(os.path.join(sys.argv[1], t + '.json'), 'w'))
    print(t, j['graphMetadata']['caption'][:120])
