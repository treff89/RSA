# RSA Check

**Shoulder arthroplasty X-ray and CT assessment, entirely in your browser.**

Live site: **https://treff89.github.io/RSA/**

Open a shoulder radiograph or CT. Metal implants are found automatically, you place or confirm a handful of bony
landmarks, and every parameter is reported as a raw number, colour-coded against its published range, with the source
of that range and a frank appraisal of what is and is not within it.

| Study type | X-ray | CT |
|---|---|---|
| **Reverse replacement** | Lateralisation and distalisation shoulder angles, acromion–tuberosity distance, lateral offsets, deltoid moment arm and wrapping angle, glenosphere inclination, inferior overhang, stem alignment, filling ratios, arm position (HARA, SHARA); notching, fixation, acromial fracture | Glenosphere version and inclination in 3D, measured diameter, overhang, centre-of-rotation offset; seating, screws, notching, fractures; muscles |
| **Pyrocarbon hemiarthroplasty** | Centre-of-rotation deviation from the native best-fit circle, head size mismatch, head height, an explicit **overstuffing** verdict, acromiohumeral distance, glenoid medialisation, Schippers' medialisation and upward migration (as a share of shaft diameter), stem fit; axillary subluxation | Glenoid version and inclination, head centring (two subluxation indices), erosion; muscles |
| **Native shoulder** | Critical shoulder angle, acromion index, lateral acromial angle, acromiohumeral and acromion–tuberosity distances, inclination, RSA angle, head size, Samilson–Prieto, deltoid tuberosity index; Hamada, Favard; axillary version and subluxation; **scapular Y-view**: posterior acromial height, tilt and coverage (Gerber's group, posterior instability) | 3D Friedman version, inclination, subluxation, Walch type suggestion; muscle fat fraction and atrophy |

**Arm position normalised.** The arm hangs in different abduction on every film, and that alone moves the LSA, DSA,
acromion–tuberosity distance and offsets. *Arm position* (under the implant size) can take the measurements as the film
was taken, with the **arm vertical** (HARA 0°), or **relative to the scapula** (SHARA 104°, the mean scapular
orientation of standing films with the arm vertical, which also removes scapular rotation). The humerus and its implant
are rotated rigidly about the centre of rotation (the glenosphere centre, or the head centre on hemi and native films)
and everything is measured on the rotated landmarks; a purple outline shows the humerus as measured, and the landmarks
you placed are not moved. On 24 annotated reverse films the DSA correlated with HARA at r = −0.51 as taken and 0.07
after normalising (LSA 0.36 → −0.19), and across those films LSA rose about 4° and DSA fell about 6° per 10° of
abduction, close to the 5° and 7° the rotation predicts. It is an in-plane correction: humeral rotation, flexion and
scapular tilt are not corrected, and on native and hemi films the acromiohumeral distance does not change (the head
turns about its own centre). Native films need the humeral shaft line, found automatically when enough shaft is on the
film. With both films normalised, the Compare tab compares them at the same arm position.

**Comparison.** Drop the post-operative and pre-operative films together: on a reverse study a film with no implant
is taken as the pre-operative film, analysed as a native shoulder (head, glenoid, acromion, tuberosity and shaft line
placed automatically), and the Compare tab opens with two headline cards — **distalisation** (DSA change and arm
lengthening) and **lateralisation** (LSA change and humeral lateralisation) — at matched arm position. The match can run
either way (post-op humerus turned to the pre-op arm position, or pre-op to post-op) or bring both to the standard
position (SHARA 104°). Alternatively, on a reverse film, *Add pre-op X-ray* in the *Comparison* tab loads the pre-operative film (anonymised
like the rest); the post-operative humerus is turned about the glenosphere centre to the pre-operative arm position
(relative to the scapula when both films have the fossa line), and distalisation, lateralisation, acromiohumeral and
acromion–tuberosity distances, global lateral offset, tuberosity-to-centre distance and centre-of-rotation shift are
listed before and after. With two films of the same implant, the tab pairs them (earlier and current) and lists
what changed: arm lengthening and humeral lateralisation from a pre-operative film; on follow-up, the acromion–tuberosity
distance (a rise suggests acromial fracture), stem subsidence relative to the tuberosity, glenosphere tilt and centre of
rotation (baseplate shift), stem tilt, Schippers' medialisation and upward migration (graded per month when you enter the
interval), and progression of the gradings (notching, erosion, lucency). Distances are put on a common scale — the
implant on both films, or the glenoid height carried over from a calibrated film — and the tab warns when the arm hangs
in a different position (HARA differs by more than 10°), because that alone moves the LSA and DSA. Open both films
together; each image can be given its own study type (for example a pre-operative native film next to a reverse).

For native shoulders an **Implant choice** tab combines the measurements with age and cuff status into a transparent,
weighted reading of anatomic versus reverse replacement.

> Not a medical device. For audit, teaching and research; not for diagnosis. Every number depends on where the
> landmarks are put and on the quality of the view. Check it against the images.

## Privacy: nothing is uploaded

* The site is a static page. Reading, anonymisation, decoding, detection and measurement run in a Web Worker **on your
  device**.
* The page is served with a Content-Security-Policy of `connect-src 'none'`: the browser itself refuses every outgoing
  request from the page and its worker, so an image *cannot* be sent anywhere — not overseas, not anywhere. You can
  confirm it in the browser's developer tools (Network tab): after the page has loaded, nothing else is requested.
  The end-to-end test asserts this.
* **Anonymisation happens as each DICOM file is read.** A whitelist keeps only what is needed to display and measure
  the image (matrix size, pixel spacing and magnification, bit depth, photometric interpretation, window, laterality,
  view position, slice geometry for CT). Patient name, ID, birth date, every date and time, accession numbers,
  institution, staff, device serial numbers, UIDs, comments and private tags are discarded and never stored, shown or
  logged. Descriptions containing fragments of the patient's name are blanked. File and folder names are never kept.
* Reports and exports are built from measurements only. The test suite plants identifiers in a synthetic DICOM file
  and checks that none of them — nor the file name — appears anywhere in the page, its state or any export.
* One thing the software cannot remove: text **burned into the pixels** of a screenshot or secondary capture. It never
  leaves your device, but it would be visible in an exported annotated image; the app warns when that is possible.

## What is automatic, and what is not

You choose the study type (reverse, pyrocarbon/hemi, native) when you open the images; each radiograph is then
analysed as that type. On a radiograph **every landmark is placed automatically**; you check and drag.

* **Implant landmarks are measured.** Metal is found by two independent, validated methods combined: a threshold
  search for the region whose outline lies on crisp edges, and a marker-controlled watershed on the gradient image
  (which finds metal even where it is barely brighter than the tissue beside it, as on many processed and
  published films). Figure margins are peeled off, coloured annotations and viewer text are painted out, and label
  boxes are ignored. The stem is traced on the most elongated metal body; the glenosphere or head is the best
  convex arc of the metal outline that is anatomically placed (beyond the stem for a glenosphere, on it for a head);
  when the outline is lobed (a lateralised glenosphere overlapped by the humeral tray) a looser second search is
  made and the result flagged low-confidence. On reverse films the choice among the candidate circles, and which side
  is lateral, are learned (`src/detect/circle-rank.json`). On 85 published films annotated only afterwards it chose the
  right glenosphere on 72%, against 60% for the earlier rules; when the app does not ask you to check the circle it was
  right on 88% of them. (Cross-validation on the films it was developed on had suggested 84% and 95%: too
  optimistic.) A "stem" that starts medial to the glenosphere is really the glenoid screws, and is searched for again on
  the humeral side. When nothing is read, a second, more tolerant metal search looks for a glenosphere that is grainy
  or a little darker than the ribs; what it finds is always offered for checking. A film with hardly any metal on it
  (under 1.5%) is not read as an implant. Glenospheres of polyethylene cannot be measured: place the circle by hand.
  The glenosphere face comes from the implant's own straight back edge.
* **Bony landmarks are learned.** Positions of the acromion, glenoid rim, tuberosity, fossa floor and best-fit-circle
  points were learned from annotated radiographs, relative to the implant (`src/detect/model.json`, written by
  `test/corpus/learn.mjs`). Each landmark uses whichever method scored best in leave-one-out testing: its learned
  position, a search for its learned local appearance, or the extreme point of the bony outline nearby. In December
  2026 about 330 more reverse films were annotated and scored against the model (`test/corpus/learn-pool.mjs`; whole
  articles held out, so films of one patient never help each other). Only the acromion undersurface improved beyond
  chance (median error 0.46 → 0.34 glenosphere radii on 266 films, 95% interval of the change −0.16 to −0.09); the
  other landmarks were already as good and are unchanged. They are
  drawn dashed and listed as "Estimated — check"; measurements resting on them are **provisional** until confirmed.
* **Correct the implant and the rest follows.** Dragging or re-placing the glenosphere, its face, the head or the
  stem re-places every bony landmark that is still an estimate; anything you placed or confirmed stays where it is.
* **Training mode teaches it your way.** Switch on *Training mode* in the Landmarks tab and every bony landmark you
  drag is recorded in this browser (localStorage): its corrected position in the implant's frame and a small
  normalised appearance patch — no image, nothing identifying. Later films are placed with the model adapted to your
  corrections: the annotated corpus counts as only eight films against them, and every corrected patch is kept as
  an example of its own, so a film like one you corrected (or the same film opened again) gets the landmark where you
  put it, and landmarks the model placed by position alone (the tuberosity on reverse films) become image-searched.
  A corrected glenosphere circle is learned too, as a shift and size change relative to the circle the detector
  found: on later reverse films the circle moves the same way, or, when the detector found another circle where your
  corrections point (the whole dome rather than its upper part, say), that circle is taken.
  *Export corrections* writes them to a file and *Add to the
  repo* opens GitHub's upload page for `training/`: commit the file there and every build folds all of
  `training/` into the shipped model, so the next deploy places landmarks that way for everyone. (The page itself
  never uploads anything; that step is deliberately yours.)
* **CT**: the implant and humeral head are detected; bony CT landmarks are placed by you.
* **Not yet learned** (placed by you): the deltoid tuberosity, the humeral shaft diameter and centre line, and the four
  Y-view points. The supraspinatus fossa line on hemi and native films and the native acromial undersurface line start
  from rough estimates built from the glenoid and acromion points, drawn dashed to be checked.
* **Gradings are yours** — notching, lucency, Hamada, Walch, erosion.

### How well does it work? Candidly:

Measured on a development corpus of about 870 openly available radiographs (journal figures, a shoulder surgeon's
teaching blog, an open dataset — kept out of this repository), about 280 of them with landmarks annotated by hand
(241 used for learning, after leaving out dislocated implants, tumour prostheses and panels too small to read). The
figures below are **held out**: each film was placed by a model that had not been trained on it (two-fold split of the
150 annotated films that are not the original 70), running the whole pipeline. Errors are fractions of the implant
radius (about 19 mm for a glenosphere; the head radius on hemi and native films), median and 75th percentile.

* **Glenosphere**: centre within 0.04 R (median) when found.
* **Reverse bony landmarks** (77 films): acromion undersurface 0.19 (75th 1.2), inferior glenoid rim 0.19 (0.43),
  superior tubercle 0.34 (0.64), top of the tuberosity 0.46 (0.99), lateral tuberosity 0.52 (1.1), acromion tip
  0.58 (1.45). The long tail is mostly films where the glenosphere's back face is misread by 10–40°, which swings
  everything on the scapula; correcting the face re-places them. Treat them as a head start to check.
* **Native shoulders** (17 films): head 0.06, glenoid rim 0.10–0.17, tuberosity 0.09, acromion undersurface 0.17,
  acromion tip 0.19.
* **Hemiarthroplasty** (16–18 films): head 0.05, glenoid rim 0.20–0.29, acromion 0.26–0.40, tuberosity 0.38,
  best-fit-circle points 0.30–0.61.
* These are the corpus model alone. The reader corrections in `training/` are folded in at build and count far more
  (the whole corpus weighs as eight films against them), so films like the ones corrected do better than this.
* **Canal lines** come from tracing both cortices along the whole stem (median-filtered, robust fit), and the stem
  widths are measured on the metal; they have not been checked against hand-placed canal lines.
* Computing LSA and DSA from annotated landmarks reproduces the values printed in the source articles to within
  about 1–2°, which checks the measurement definitions. No real CT has been tested.

## How the numbers are judged

Each measurement carries its definition, its reference band, an **evidence level**, its limits, and its sources:

| Evidence level | Meaning |
|---|---|
| Published cut-off | A threshold reported in the literature and tied to an outcome |
| Published range — not reproduced | Reported once, not confirmed by later, larger studies (the LSA and DSA bands are here) |
| Descriptive norm | Population means; shown for context, not graded |
| Pragmatic | No validated cut-off exists; the band is a stated convention |

Colours: green within range, amber borderline, red outside in the direction the literature links to a problem, blue
descriptive. Where a published series gives a mean and SD (LSA and DSA: Sahin 2025, n = 135; deltoid moment arm and
wrapping angle: Rhee 2025, n = 156; mDSA, and the LSA once the humeral design is picked under Findings — onlay
79 ± 7°, inlay 85 ± 9°: Yanagi 2026, n = 139), the gauge also shows the **range of 95% of reverse shoulders** (mean ± 1.96 SD) as a
bracket under the bar, with the film's z-score; metrics with no outcome-linked cut-off are then coloured by it
(green inside, amber outside). This is a population reference range, not a confidence interval and not a target. Each citation is tagged with how it was checked while the tool was written — *checked against the paper*,
*quoted second-hand* or *from memory — verify* — see `src/measure/refs.js`. Some honest highlights:

* **mDSA** (Yanagi 2026) swaps the DSA's far point, the top of the tuberosity, for the medial end of the humeral cut,
  which the detector takes from the implant's metal and which stays visible when the tuberosity is resorbed. It is
  descriptive: one series, no outcome link.
* **LSA 75–95° / DSA 40–65°** (Boutsiadis 2018) come from 46 shoulders. Series of 630 and 203 shoulders found little
  or no link with outcome, and on CT the angles track true lateralisation and distalisation only weakly. They are
  shown as reference bands, not targets.
* **Acromion–tuberosity distance**: > 38 mm predicted good elevation in one series; it is not a safety limit.
* **Overstuffing**: no radiographic criterion has been prospectively validated, and experienced surgeons agree poorly
  by eye (kappa ≈ 0.25). The verdict combines centre-of-rotation deviation (> 3 mm, medial or superior), head size and
  head height, and says so.
* **Newer measures, frankly**: the deltoid moment arm and wrapping angle are descriptive (one series' means, no
  cut-off); the lateral acromial angle's 70° limit comes from eight MRI shoulders; the posterior acromial height's
  23 mm comes from one case-control series (odds ratio 39), with tilt and coverage graded at pragmatic midpoints
  between group means; Schippers' indices are meaningful only as change between films.
* **Anatomic versus reverse** is a weighted checklist with every weight on show. It is not a validated prediction —
  none exists — and it says plainly when the cuff, the deciding factor, has not been assessed.

## Muscle analysis (CT)

Public research and repositories were surveyed for an automatic rotator-cuff segmentation that could run here. None
is usable: the EPFL (Terrier 2017, Taghizadeh 2021) code and weights are unpublished, and the TotalSegmentator
shoulder-muscle model is licence-gated and has no in-browser build. So the app re-implements the *published method*:

* a **scapular Y-view** is reformatted automatically, perpendicular to the scapular axis, once the trigonum and the
  glenoid are marked;
* you outline each muscle (supraspinatus, infraspinatus, subscapularis, teres minor, deltoid) and, optionally, its
  premorbid outline or fossa;
* from the Hounsfield values inside the outline (nearest voxel, not interpolated): **fat fraction** (fat −190…−30 HU,
  Aubrey 2014), mean attenuation, area, the supraspinatus **occupation ratio** (Thomazeau) and the Terrier
  atrophy / infiltration / **degeneration** ratios;
* fat fraction is compared with the mean 3D fat fraction per Goutallier grade (Werthel 2022). These are group means,
  not validated cut-offs, and the app says so.

## Implant comparison (registry survivorship)

*Implant comparison* (top bar, or the *Implants* tab beside a study) shows revision of the most-used shoulder implants
in every national registry that publishes implant-level results, each from its latest report, in four tables:
stemmed reverse, hemiarthroplasty (stemmed, stemless and resurfacing, pyrocarbon included), stemless anatomic and
stemmed anatomic. In each table, separately for each registry, the lowest revision at the chosen time is green, the
next two blue and the highest three red; implants with fewer than 100 procedures are shown but not ranked. Hover a cell
for the registry's own figures (procedures, revisions, cumulative revision with 95% CI at every reported year,
alternative constructs, source table); click it to add that curve to a survivorship plot shared by all registries. *Combine registries* draws one line per
implant instead: at each reported year, the registries' cumulative revisions (interpolated between their own reported
times, so a registry drops out only where its follow-up ends) averaged with inverse-variance weights from their 95% CIs.
It summarises the published figures; it is not a meta-analysis, and each point lists the registries behind it.

| Registry | Source used | Measure |
|---|---|---|
| AOANJRR (Australia) | Shoulder Replacement in Australia, 2026 supplementary report | KM cumulative percent revision by prosthesis combination, OA |
| NJR (UK) | 23rd Annual Report 2026, Shoulders, Table 3.S10 | KM cumulative revision by brand construct, elective |
| LROI (Netherlands) | 2026 online report, read from its JSON data feed | KM cumulative revision by component combination, OA |
| NZJR (New Zealand) | Twenty-Six Year Report (Nov 2025) | revisions per 100 component-years (drawn as a constant-rate curve) |
| NAR (Norway) | Fevang et al., Acta Orthop 2024 (registry data 2007–2022; the annual report has no brand survival) | KM survival by brand, reverse only |

Sweden (SSAR) and Denmark (DSR) publish shoulder survival by implant type only; Switzerland (SIRIS) began shoulder
registration in 2025; the AAOS Shoulder & Elbow Registry's report is not openly downloadable. The numbers are copied,
not pooled or adjusted, and the registries differ in case mix, era and definitions, so the page says to compare
shapes and confidence intervals rather than small gaps. `tools/registry/` re-extracts everything when new reports
appear: `fetch.sh` and `fetch_lroi.py` download, `parse_aoa.py`, `parse_njr.py` and `parse_nz.py` read the PDF tables
(PyMuPDF), and `build.py` maps registry rows to implants and writes `src/registry/data.json`. The reports themselves
are not stored in the repository.

## Likely outcome (Outcome tab)

The Outcome tab turns age, sex, BMI, ASA grade, indication and a few yes/no factors (osteoporosis, previous surgery,
smoking, diabetes, depression and others), plus whatever the current film shows, into a short summary of published
outcomes for patients like this one. It works for a planned replacement (from a native film) and for a post-operative
reverse or hemiarthroplasty film.

- **Revision**: the AOANJRR 2026 shoulder supplementary report's cumulative percent revision for the class and
  diagnosis. This is adjusted by the registry's own age, sex, ASA and BMI figures within that diagnosis, multiplied
  together, and then broken down by reason for revision. `tools/registry/parse_aoa_demog.py` and
  `build_outcome.py` regenerate `src/outcome/registry.json` from the report PDF.
- **Dislocation** after a reverse, by the number of risk factors (Parsons 2024). **Acromial / scapular spine stress
  fracture**, from anchor rates by indication times the multivariable odds ratios of Moverman 2024. **Infection**
  and **function**, from large series and meta-analyses, including one adjusted regression of the 1-year Penn
  Shoulder Score (Sahoo 2024).
- **This film**: rules for parameters measured or graded on the film. On a reverse these are notching grade,
  glenosphere tilt, inferior overhang, LSA/DSA, acromion–tuberosity distance, onlay/inlay, baseplate lucency,
  acromial fracture and stress shielding. On a pyrocarbon hemiarthroplasty: head oversizing, centre-of-rotation
  offset and glenoid erosion. On a pre-operative film: CSA, Hamada, Favard and Walch. Each rule states what the
  literature found, including null results where large series contradict smaller ones.

Every number links to its source (DOI) and carries a verbatim quote, kept in `src/outcome/refs.json` (built by
`tools/outcome/build_refs.py`). A test checks that every DOI cited in `src/outcome/evidence.js` has a quote. These
are population figures, not a validated individual prediction: no published model combines film geometry with
demographics, and multiplying factors assumes they act independently.

## Using it

1. Pick the study type and drop files (DICOM radiographs, a CT folder, a `.zip`, or PNG/JPEG images).
2. For a radiograph with an implant, choose the **glenosphere or head size**: its outline then calibrates the image,
   removing film magnification. Without it, distances use the stored pixel spacing (typically 5–15% too large) or are
   withheld.
3. Landmarks are placed automatically. Check the implant first (glenosphere or head circle, face, stem) — correcting
   it re-places the bony estimates — then drag any bony landmark that is off (a magnifier appears) and press
   *Confirm estimates*. *Place the next one* walks through anything that could not be placed. With *Training mode*
   on, those corrections are learned for the next film.
4. Read **Measurements** (click a row to highlight its construction lines) and **Appraisal**; export the report as
   text, the raw data as CSV, everything including landmark coordinates as JSON, or the annotated image.

*Try a synthetic example* on the start page loads a computer-generated phantom of the selected type.

## Development

```bash
npm install
```

```bash
npm test
```

```bash
npm run build
```

```bash
npm run e2e
```

* `src/dicom/` — anonymising DICOM intake (CT series and radiographs), shared with the sibling project 3dbones.
* `src/detect/` — automatic detection (`xray.js`, `ct.js`); `src/sample/` — synthetic phantoms with ground truth.
* `src/measure/` — geometry, the protocol engine, one declarative protocol per study type, muscle analysis, the
  implant-choice synthesis, and the reference list.
* `src/app/` — viewer (2D and multi-planar), panel, report builders; `src/worker/` — the Web Worker.
* `test/corpus/` evaluates the pipeline on a local corpus of real films and learns the landmark model
  (`eval.mjs`, `learn.mjs`, `draw.py`) and merges exported training-mode corrections into it (`merge-training.mjs`);
  the corpus itself is not distributed.
* `npm test` runs 114 unit tests (measurement geometry on both sides and with a tilted patient, detection against
  phantom truth, anonymisation, reports). `npm run e2e` drives the built site in headless Chromium (needs Playwright):
  all six study types, the Y-view, a DICOM file with planted identifiers, landmark placement, muscle outlines, two films
  compared, exports, and the no-network guarantee.

Pushing to `main` runs the tests and publishes `dist/` to the `gh-pages` branch (Settings → Pages → Deploy from a
branch → `gh-pages` / root).

Licence: [GNU Affero General Public License v3.0](LICENSE) (AGPL-3.0). Third-party parts keep their own licences.

## Image credits

The faded radiographs in the start-page background are from Wikimedia Commons, cropped and contrast-adjusted:
Hellerhoff (CC BY-SA 3.0 / 4.0), KChri75 (CC BY-SA 4.0), Lucien Monfils (CC BY-SA 3.0), and Mattiassich G, Marcovici LL,
Krifter RM et al. (CC BY 2.0). The angle diagram is Figure 1 of Yanagi E, Hirakawa Y, Manaka T, et al. Radiographic
comparison of humeral and glenoid lateralization and distalization between onlay and inlay reverse total shoulder
arthroplasty designs in Japanese shoulders. J Shoulder Elbow Arthroplasty 2026;10:100045
(doi:10.1016/j.jsea.2026.100045), CC BY 4.0, unchanged. All are in `src/app/static/img/` under those licences, not
the AGPL-3.0 licence of the code. The training corpus itself is not redistributed.
