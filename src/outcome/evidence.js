// Evidence behind the Outcome guide (src/outcome/guide.js). Every number below was extracted with a verbatim quote
// from the source's abstract or full text (December 2026 literature sweep; quotes kept in src/outcome/refs.json and
// shown on hover). Effects are what the studies reported; how they are applied to one patient is in guide.js.
import REFS from './refs.json' with { type: 'json' };

const ref = (doi) => ({ doi, ...(REFS[doi] || { cite: doi }) });
const refs = (...dois) => dois.map(ref);
const n = (x) => Number.isFinite(x);

// Dislocation after reverse by number of risk factors (male, age ≤ 67, BMI ≥ 31, cemented stem, glenosphere > 40 mm,
// expanded/lateral-offset glenosphere): 10,023 primary reverses of one onlay design.
export const DISLOCATION_BY_RF = { rates: [0.5, 0.9, 1.0, 1.6, 2.7, 5.3, 7.3], overall: 1.4, ref: ref('10.1016/j.jse.2023.12.017') };

export const BASE = {
  sfOA: { value: 2.1, label: 'Stress fracture after reverse for osteoarthritis with an intact cuff (1637 patients)', ref: ref('10.1016/j.jse.2023.05.015') },
  sfCuff: { value: 5.2, label: 'Stress fracture after reverse for cuff tear arthropathy or massive cuff tear (3127 patients)', ref: ref('10.1016/j.jse.2023.05.015') },
  sfAll: { value: 3.8, label: 'Acromial or scapular spine stress fracture after reverse, all indications (6320 patients)', ref: ref('10.2106/JBJS.23.01203') },
  pji: { value: 3.1, label: 'Revision for infection within 10 years of a reverse (Nordic registries, 17,730 replacements); 1.4% across all shoulder replacements.', ref: ref('10.1302/0301-620X.101B6.BJJ-2018-1348.R1') },
  pjiMen: { value: 8.0, label: 'Revision for infection within 10 years of a reverse in men (Nordic registries); 3.1% for all reverses.' },
  // what patients like this typically reach (means at about two years unless stated)
  fn: {
    'reverse:oa': { text: 'Reverse for osteoarthritis with an intact cuff: ASES 86.8, forward elevation 139°, external rotation 54°; 90% reached a substantial clinical benefit. In a matched cohort complications were 1.6% and revisions 0.5%.', ref: refs('10.5435/JAAOS-D-21-00797', '10.1016/j.jse.2022.09.029') },
    'reverse:mrct': { text: 'Reverse for a massive irreparable cuff tear without arthritis: ASES 33 → 75, forward elevation 53° → 134°, external rotation 27° → 51° at about four years; 20% complications, survival 91% (60 shoulders).', ref: ref('10.2106/JBJS.I.00912') },
    'reverse:fracture': { text: 'Reverse for a displaced fracture at 65–85: Constant 68 at two years, 13 points better than fixation (randomised, 124 patients). With the greater tuberosity healed Constant averaged 85, without it 60 (400 patients).', ref: ref('10.2106/JBJS.19.01071') },
    'reverse:cta': { text: 'Reverse for cuff tear arthropathy: ASES 76.6, forward elevation 127°, external rotation 44°; 72% reached a substantial clinical benefit. At 12.7 years (BIO-RSA, mean age 73): Constant 72, SSV 80%, 93% satisfied, 98% ten-year survival.', ref: refs('10.5435/JAAOS-D-21-00797', '10.1016/j.jse.2025.11.028') },
    'reverse:revision': { text: 'Reverse as a revision of a failed replacement: ten-year survival free of revision 81%, against 91% for primary reverses (1611 shoulders).', ref: ref('10.3390/jcm11102677') },
    'reverse:sequelae': { text: 'Reverse for fracture sequelae: ten-year survival free of revision 84%, against 91% for all primary reverses (1611 shoulders); revision hazard 2.3 times that of acute fracture in the New Zealand registry.', ref: ref('10.3390/jcm11102677') },
    'tsa:oa': { text: 'Anatomic replacement for osteoarthritis: SAS 82.3 and SST 10.8 at two years or more; 5.4% complications and 4.1% revisions in the matched cohort (367 patients).', ref: ref('10.1016/j.jse.2022.09.029') },
    'hemi:oa': { text: 'Pyrocarbon hemiarthroplasty (pooled studies, mean age 53): revision 5.0% (95% CI 3.3–7.4%); glenoid erosion did not track function.', ref: ref('10.1016/j.jsea.2026.100108') },
    'hemi:*': { text: 'Pyrocarbon hemiarthroplasty (pooled studies, mean age 53): revision 5.0% (95% CI 3.3–7.4%).', ref: ref('10.1016/j.jsea.2026.100108') },
  },
};

export const EV = {
  // dislocation
  disRevision: { text: 'Instability follows 1–5% of primary reverses but 1–49% of revision reverses; reverses for acute fracture and fracture sequelae also carry a higher risk (systematic review, 7885 shoulders).', ref: ref('10.1016/j.xrrt.2022.02.009') },
  disPrior: { text: 'Previous surgery raised the odds of any surgical complication (OR 1.6) in 3837 reverses.', ref: ref('10.1016/j.jse.2024.04.022') },
  disObese: { text: 'Obesity (BMI ≥ 30) doubled the odds of dislocation after shoulder replacement (OR 2.49, 95% CI 2.32–2.66, meta-analysis).', ref: ref('10.1016/j.jse.2019.06.017') },
  // stress fracture: multivariable odds ratios, 6320 reverses (ASES multicentre group)
  sfInflam: { or: 2.29, text: 'Inflammatory arthritis: OR 2.29 for an acromial stress fracture (multivariable, 6320 reverses).', ref: ref('10.2106/JBJS.23.01203') },
  sfMrct: { or: 2.05, text: 'Massive cuff tear: OR 2.05 for an acromial stress fracture.', ref: ref('10.2106/JBJS.23.01203') },
  sfCta: { or: 1.76, text: 'Cuff tear arthropathy: OR 1.76 for an acromial stress fracture.', ref: ref('10.2106/JBJS.23.01203') },
  sfOsteo: { or: 2.0, text: 'Osteoporosis: OR 2.00 for an acromial and 2.18 for a scapular spine stress fracture.', ref: ref('10.2106/JBJS.23.01203') },
  sfPrior: { or: 1.82, text: 'Previous shoulder surgery: OR 1.82 for an acromial stress fracture.', ref: ref('10.2106/JBJS.23.01203') },
  sfFemale: { or: 1.74, text: 'Female sex: OR 1.74 for an acromial and 2.45 for a scapular spine stress fracture.', ref: ref('10.2106/JBJS.23.01203') },
  sfAge: { text: 'Each year of age raised the odds by about 2% (OR 1.02 per year).', ref: ref('10.2106/JBJS.23.01203') },
  sfLsa: { text: 'In matched patients a larger post-operative LSA (OR 1.76) and a larger rise in LSA (OR 1.42) went with more stress fractures, more humeral lateral offset with fewer (OR 0.74); distalisation (DSA) showed no association.', ref: ref('10.2106/JBJS.23.01203') },
  // infection
  pjiMale: { or: 1.71, text: 'Men: OR 1.71 (95% CI 1.41–2.09) for periprosthetic infection after shoulder replacement (meta-analysis, 28,884 shoulders).', ref: ref('10.3390/jcm11144245') },
  pjiBmi30: { or: 2.37, text: 'Obesity (BMI ≥ 30): OR 2.37 (95% CI 1.65–3.41) for infection (meta-analysis).', ref: ref('10.1016/j.orcp.2020.01.001') },
  pjiBmi40: { or: 5.04, text: 'Morbid obesity (BMI ≥ 40): OR 5.04 (95% CI 4.70–5.39) for infection (meta-analysis).', ref: ref('10.1016/j.orcp.2020.01.001') },
  pjiPrior: { hr: 2.2, or: 2.40, text: 'Previous non-arthroplasty surgery on the shoulder: OR 2.40 (95% CI 1.62–3.54) for infection (meta-analysis). ' + 'A previous cuff repair doubled the risk of revision for infection after a reverse (HR 2.2, 95% CI 1.04–4.6; Danish registry, 2217 reverses); 14.1% cumulative at 14 years.', ref: refs('10.3390/jcm11144245', '10.1016/j.jse.2022.07.001') },
  pjiDiabetes: { text: 'Diabetes: OR 1.32 (95% CI 1.04–1.68) for periprosthetic infection (meta-analysis).', ref: ref('10.3390/jcm11144245') },
  pjiRA: { text: 'Rheumatoid arthritis: OR 1.59 (95% CI 1.20–2.11) for periprosthetic infection (meta-analysis).', ref: ref('10.3390/jcm11144245') },
  pjiObeseConflict: { text: 'Another meta-analysis (3 studies) found obesity protective (OR 0.66) — the evidence on BMI and infection conflicts.', ref: ref('10.3390/jcm11144245') },
  depression: { text: 'Pre-operative depression: revision within a year OR 1.92 (95% CI 1.45–2.55), infection OR 1.41, prosthetic complication OR 1.54 (22,623 replacements, adjusted).', ref: ref('10.1016/j.jse.2020.04.015') },
  sequelaeNjr: { text: 'In the UK National Joint Registry five-year revision after a reverse was 7.1% (95% CI 5.9–8.6%) for trauma sequelae against 3.2% for cuff tear arthropathy and 2.7% for osteoarthritis.', ref: ref('10.1302/2633-1462.66.BJO-2025-0017.R1') },
  // one adjusted model of 1-year Penn Shoulder Score (0–100) after shoulder replacement, 1042 patients: coefficients
  // are additive, so the patient's total is the sum of those that apply
  penn: { ref: ref('10.1016/j.jse.2024.01.028'), coef: { workersComp: -19.82, smoker: -5.29, cta: -4.89, priorSurgery: -3.73, chronicPain: -3.02, female: -2.31, agePer12: 1.8, glenoidBoneLoss: 2.62 } },
  fnSmokerAses: { text: 'Tobacco use lowered the post-operative ASES by 8.7 points and previous surgery by 3.2 points and 7° of flexion (multivariable, 1332 reverses).', ref: ref('10.1016/j.jses.2019.09.010') },
  teresMinor: { text: 'An absent or atrophic teres minor cost about 10° of external rotation at the side (multivariable, 501 reverses); with a lateralised glenoid, fatty infiltration of teres minor or infraspinatus did not affect motion or scores.', ref: refs('10.1007/s00402-023-04935-6', '10.1016/j.jseint.2020.09.019') },
  complSmoker: { or: 1.71, text: 'Current smokers: OR 1.71 for a surgical complication (3837 reverses).', ref: ref('10.1016/j.jse.2024.04.022') },
  // function
  fnMale: { text: 'Adjusted for age, men scored higher after a reverse than women: ASES +7.6 (95% CI 5.3–9.9), Constant +6.7, forward flexion +7.7° (660 shoulders).', ref: ref('10.1007/s11999.0000000000000270') },
  fnYoung: { text: 'Under 65 the reverse does less well: pooled ASES 64, forward elevation 121°, 17% complications and 7% revision (417 shoulders, mean age 56).', ref: ref('10.1016/j.jses.2019.06.003') },
  fnPrior: { text: 'Previous surgery on the shoulder: Western Ontario score 10.6 points lower at one year after a reverse for cuff tear arthropathy (Danish registry).', ref: ref('10.1097/CORR.0000000000001114') },
  fnRevision: { text: 'Reverse as a revision: final ASES 41 against 59 after primary reverses in the same series.', ref: ref('10.1016/j.jse.2016.09.051') },
  fnFracture: { text: 'After acute fracture the Oxford score at five years was 3.6 points lower than after a reverse for osteoarthritis (New Zealand registry, 6862 reverses).', ref: ref('10.1016/j.jse.2024.01.024') },
  fnBmi40: { text: 'BMI over 40: post-operative ASES 68.6 against 76.8 (pooled, 978 shoulders).', ref: ref('10.1016/j.jcot.2019.09.002') },

  // ── the post-op reverse film ──
  reverseFilm: [
    { ref: refs('10.1302/0301-620X.102B11.BJJ-2020-0449.R1', '10.2106/JBJS.OA.23.00171'),
      when: (c, v, f) => ['1', '2', '3', '4'].includes(f.notching) && { label: `Scapular notching, grade ${f.notching}`, dir: 1, text: 'Notching costs a little function: Constant −3.1, ASES −6.5, forward flexion −6.3° on average (meta-analysis). At over 10 years grade II notching went with a Constant 10 points lower (135 shoulders).' } },
    { ref: refs('10.1016/j.jse.2020.10.007', '10.1097/CORR.0000000000000340'),
      when: (c, v) => n(v.tilt) && v.tilt > 0 && { label: `Glenosphere tilted ${v.tilt.toFixed(0)}° superiorly`, dir: 1, text: 'Superior tilt raised the odds of severe notching (OR 2.52) and of radiographic glenoid loosening (OR 8.92), and each degree of superior baseplate tilt raised the odds of instability (OR 1.15 per degree); a glenosphere placed too high raised severe notching (OR 7.55).' } },
    { ref: ref('10.1016/j.jse.2023.11.018'),
      when: (c, v) => n(v.overhang) && { label: `Inferior overhang ${v.overhang.toFixed(1)} mm`, dir: v.overhang < 2 ? 1 : 0, text: v.overhang < 2 ? 'Little inferior overhang is the classic set-up for notching (notching at two years in 65% of shoulders with under 3 mm in one series). Each mm of overhang also raised the odds of an acromial or scapular spine fracture slightly (OR 1.19).' : 'Inferior overhang protects against notching; each mm also raised the odds of an acromial or scapular spine fracture slightly (OR 1.19 per mm).' } },
    { ref: refs('10.1016/j.jse.2023.05.031', '10.1016/j.jseint.2025.04.004', '10.1016/j.jse.2024.03.049', '10.1016/j.jse.2026.04.041'),
      when: (c, v) => n(v.lsa) && { label: `LSA ${v.lsa.toFixed(0)}°${n(v.dsa) ? `, DSA ${v.dsa.toFixed(0)}°` : ''}`, dir: v.lsa > 95 ? 1 : 0, text: 'The LSA/DSA bands (75–95°, 40–65°) came from 46 shoulders; larger series disagree. In 630 shoulders neither angle predicted the Constant score or motion, and a pooled analysis of 974 found no correlation (r ≈ 0.02). One series of 216 found ASES 0.5 points lower per degree of LSA and 0.4 higher per degree of DSA, and higher LSA went with more stress fractures (see above) and unplanned reoperation (OR 1.11 per degree).' } },
    { ref: refs('10.1016/j.jse.2023.05.024', '10.1016/j.jse.2023.11.018', '10.1016/j.jse.2011.04.020', '10.1016/j.jse.2019.11.014'),
      when: (c, v) => n(v.ahd) && { label: `Acromion–tuberosity distance ${v.ahd.toFixed(0)} mm`, dir: 0, text: 'Shoulders that went on to fracture the acromion or scapular spine had been lengthened more (acromion–tuberosity distance 4.5 mm greater, meta-analysis), and each extra cm of acromiohumeral distance from before to after surgery doubled the odds (OR 2.21). A shortened arm elevated 23° less, but lengthening beyond 2.5 cm gained nothing; nerve deficits went with about 4–5 mm more lengthening. Compare with the pre-operative film to judge the change.' } },
    { ref: refs('10.2106/JBJS.OA.23.00171', '10.1016/j.jsea.2026.100017'),
      when: (c, v, f) => f.stressShield && f.stressShield !== 'none' && f.stressShield !== '' && { label: 'Proximal humeral bone resorption', dir: 1, text: 'Tuberosity resorption went with a Constant 12 points lower at over 10 years (135 shoulders); 10% or more lateral cortical thinning with a Constant of 77 against 86 in another series.' } },
    { ref: ref('10.2106/JBJS.OA.23.00171'),
      when: (c, v, f) => f.baseplate === 'lucent' && { label: 'Lucent line at the baseplate', dir: 1, text: 'Glenoid radiolucent lines under 2 mm went with a Constant 11 points lower at over 10 years.' } },
    { ref: ref('10.1016/j.jse.2021.11.012'),
      when: (c, v, f) => ['I', 'II', 'III'].includes(f.acromion) && { label: 'Acromial / scapular spine fracture on the film', dir: 1, text: 'An acromial stress fracture or stress reaction went with a Constant score of 44–48 against 66 in patients without (860 reverses).' } },
    { ref: refs('10.1016/j.jse.2022.05.002', '10.1186/s10195-026-00968-w'),
      when: (c, v, f) => (f.design === 'onlay' || f.design === 'inlay') && { label: f.design === 'onlay' ? 'Onlay humeral design' : 'Inlay humeral design', dir: 0, text: 'Inlay trays notched more than onlay (29% against 17%; 1447 shoulders) but had fewer scapular spine fractures and an ASES 2.5 points higher. Pooled over 16,309 shoulders, notching was 18% with inlay against 9% with onlay, and fracture, dislocation, loosening and revision did not differ.' } },
  ],

  // ── the post-op hemiarthroplasty / pyrocarbon film ──
  hemiFilm: [
    { ref: ref('10.1016/j.jse.2025.06.021'),
      when: (c, v) => n(v.headSize) && v.headSize > 3 && { label: `Head ${v.headSize.toFixed(0)} mm larger than the native circle`, dir: 1, text: 'An oversized or non-anatomic pyrocarbon head raised the odds of progressive glenoid erosion (OR 3.46, 95% CI 1.13–10.55) and of revision (25% against 1.3% with an anatomic head; 103 young active patients).' } },
    { ref: ref('10.1016/j.jse.2021.06.002'),
      when: (c, v) => n(v.corDev) && v.corDev > 3 && { label: `Centre of rotation ${v.corDev.toFixed(1)} mm from anatomic`, dir: 1, text: 'A centre of rotation more than 3 mm from anatomic (29% of 62 patients aged 60 or under) went with lower function and subjective results and more complications; pre- and post-operative glenoid wear did not.' } },
    { ref: refs('10.1016/j.jse.2023.05.027', '10.1016/j.jse.2023.06.021'),
      when: (c, v, f) => ['mild', 'moderate', 'severe'].includes(f.glenoidErosion) && { label: 'Glenoid erosion', dir: 0, text: 'Medial glenoid erosion under pyrocarbon averaged 1.4 mm at 5.5 years and did not track pain or function; another series found moderate erosion in 24% and severe in 8% at about six years.' } },
    { ref: ref('10.1016/j.jse.2022.12.005'),
      when: (c) => n(c.age) && { label: 'Erosion over time', dir: 0, text: 'Pooled radiographic glenoid erosion after pyrocarbon hemiarthroplasty: 22.8% at two years or more (536 shoulders).' } },
  ],

  // ── the pre-operative film (native shoulder) ──
  preopFilm: [
    { ref: ref('10.1007/s00402-021-03755-w'),
      when: (c, v, f, proc) => proc === 'reverse' && ['2', '3', '4a', '4b'].includes(f.hamada) && { label: `Hamada grade ${f.hamada.toUpperCase()}`, dir: 0, text: 'Hamada grade did not correlate with clinical outcome at 24 or more than 30 months after a reverse for massive cuff tears, and revision-free survival was similar (211 shoulders).' } },
    { ref: ref('10.1007/s11999-010-1695-8'),
      when: (c, v, f, proc) => proc === 'reverse' && (f.favard === 'E2' || f.favard === 'E3') && { label: `Superior glenoid erosion (Favard ${f.favard})`, dir: 1, text: 'Pre-operative superior glenoid erosion went with a higher rate of scapular notching (notching in 68% of 461 Grammont reverses); correct the inclination at surgery.' } },
    { ref: ref('10.1016/j.jse.2023.08.029'),
      when: (c, v, f, proc) => c.walch && (proc === 'reverse' || proc === 'tsa') && { label: `Walch ${c.walch}`, dir: 0, text: 'Walch glenoid type made almost no difference after replacement for cuff-intact osteoarthritis: under 2% of pairwise comparisons differed after reverse and under 6% after anatomic replacement, with no difference in lucency, notching, complications or revision (1008 shoulders).' } },
    { ref: ref('10.1177/17585732231187124'),
      when: (c, v, f, proc) => ['B2', 'B3', 'C'].includes(c.walch) && proc === 'tsa' && { label: `Walch ${c.walch} with an anatomic replacement`, dir: 1, text: 'Among anatomic replacements, B and C glenoids made up 49.5% of patients who failed to reach a substantial clinical benefit at two years against 37.9% of those who did (1117 shoulders).' } },
    { ref: refs('10.1016/j.jse.2024.05.026', '10.1016/j.jse.2025.06.021'),
      when: (c, v, f, proc) => c.walch === 'B2' && proc === 'hemi' && { label: 'Walch B2 with a pyrocarbon hemiarthroplasty', dir: 1, text: 'After pyrocarbon interposition arthroplasty, revision was 44% for biconcave B2 glenoids against 2% for concentric type A (stemmed pyrocarbon heads with reaming fared better: no difference by glenoid type in another series).' } },
    { ref: ref('10.1016/j.jse.2021.08.003'),
      when: (c, v, f, proc) => n(v.csa) && (proc === 'tsa' || proc === 'stemless') && { label: `Critical shoulder angle ${v.csa.toFixed(0)}°`, dir: v.csa >= 35 ? 1 : 0, text: 'After an anatomic replacement each 5° of CSA raised the odds of revision (OR 1.62) and of revision for glenoid loosening (OR 2.5); a CSA of 35° or more raised the odds of any revision (OR 2.41).' } },
    { ref: ref('10.4055/cios23319'),
      when: (c, v, f, proc) => n(v.csa) && proc === 'reverse' && v.csa > 35 && { label: `Critical shoulder angle ${v.csa.toFixed(0)}°`, dir: 1, text: 'In 156 reverses, four of the five acromial fractures were in shoulders with a pre-operative CSA over 35°.' } },
  ],
  fnExtra: [],
};
