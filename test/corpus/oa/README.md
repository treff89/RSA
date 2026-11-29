# Open-access regression set

`recipe.json` lists 275 shoulder radiographs from open-access papers in PubMed Central, collected in November 2026:

| Set | Post-op reverse AP | Pre-op AP |
|---|---|---|
| `pmc/` | 167 | 50 |
| `pmc2/` | 45 | 13 |

Each entry gives:
- the PMC CDN URL of the source figure, and the crop box;
- the paper (PMCID, DOI, first author, year, figure) and its licence;
- whether it is pre- or post-op, the view, the side and the design where stated.

The images belong to their authors under CC BY, CC BY-NC or CC BY-SA, so they are **not** stored here and must
not be bundled into the app. Fetch them locally:

    python3 -I test/corpus/oa/fetch.py                    # → test/corpus/oa/img/ (git-ignored)
    node test/corpus/oa/run.mjs <list> <out.jsonl>        # list: one recipe "file" per line, e.g. pmc/PMC…_fig2.jpg

30 native pre-op entries carry an eyeballed `head_label`: the humeral head circle as fractions of the crop, centre
x and radius of the width and centre y of the height, about ±0.05. Score native head detection against them with a
tolerance of 0.5 R on the centre and 35% on the radius.

## Baseline, 29 November 2026

- **Reverse detection** on the 167 `pmc` post-op films: 147 detected.
  - The misses are mostly figure artefacts: frame lines, ECG wires, burnt-in text.
  - Also missed: lobed lateralised domes, and one dislocated reverse.
  - 4 films have no metal found at all.
- **Glenosphere circle** on detected films: right on about 85%. The usual error is the circle fitted to the humeral
  cup or tray instead of the glenosphere.
- **Native head** on the 30 labelled pre-op films: correct on 5.
  - With 40 Hough peaks a correct candidate exists for 20 of them; the scoring picks it on 6.
