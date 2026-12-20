# Chicken Stereo-seq: author-map registration and independent striatal overlap

2026-12-19. **Exploratory; no new or verified VP nuclei.** Follow-up to docs/chicken_anatomy_pilot.md.

## Data availability

Hecker et al. Science 2025 https://doi.org/10.1126/science.adp3957. GSE262322, GSM8163337: https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSM8163337. Fifteen-day chicken central telencephalon; the prior reprocessed marker count table uses 200-coordinate multicell bins, total >=1000. The authors' SCope viewer lists stereoseq_central_telencephalon_plate12.loom and provides a download control; attempt timed out and no complete file or abundance matrix was obtained. The paper maps nuclei through cell2location, displaying highest-density class in Fig 1A rather than abundance proportions. The portal and GEO data availability do not establish that the full deconvolution output was released.

## Independent orientation check
Fit a marker-independent silhouette to the published Fig.1A dominant-class map in accepted manuscript (https://lirias.kuleuven.be/retrieve/ac218e53-1567-4b75-b357-8fe42a13a534). Morphologically close and fill the largest colored connected component, excluding margins; optimize independent x/y scales and translation for each of four sign flips. Best IoU 0.9770 (no horizontal flip; vertical flip); no flips 0.9228, x-only 0.7870, both 0.7740. This validates gross orientation against the author's map, not anatomical VP boundaries. 6917 tissue bins, distinct from segmented cells.

For independent validation, manually derive the reference RGB (37,65,35) from the figure's explicitly labeled dark-green D1MSN dominant-class field. Approximate image-based decoding with color-distance tolerances 15,25,35 and shifts +/-3 pixels; majority within 5x5 patch. Flag near within <=10 image pixels of green (roughly 1–2 raw bin widths), not anatomical distance or published abundance. Marker-high bins are nonzero, at/above the 95th percentile of per-bin count/total rates. Quantile ties and sparsity can yield fewer/more than 5%.

| Marker | High bins | High in D1MSN field | High within/near field |
|---|---:|---:|---:|
| LHX8 | 346 | 242 (69.9%) | 316 (91.3%) |
| PPP1R1B | 346 | 341 (98.6%) | 346 (100%) |
| GAD2 | 346 | 229 (66.2%) | 325 (93.9%) |
| NKX2-1 | 346 | 119 (34.4%) | 188 (54.3%) |
| LHX6 | 135 | 28 (20.7%) | 55 (40.7%) |
| SLC17A6 | 346 | 1 (0.3%) | 38 (11.0%) |
| PLP1 | 346 | 22 (6.4%) | 160 (46.2%) |

At the central transform (tolerance 25), 1410/6917 bins (20.4%) are classified into this field by color. Across color tolerances and jitter, LHX8 overlap range 63.9–74.0%; PPP1R1B 97.4–99.4%; LHX6 17.8–22.2%. The PPP1R1B positive control and SLC17A6 counter-control support the orientation and digitization. The broad LHX8 signal substantially overlaps the author's D1MSN-dominant territory, so cannot distinguish VP from striatum. Mixed spatial bins may contain other neurons; a dominant D1MSN label does not imply each transcript originates in a D1MSN cell. No claim that LHX8 is expressed by D1MSN cells. Published color raster is approximate; no model-derived cell abundance, true cell-level counts, anatomical boundary, or local VP identity inferred. This is a more convincing negative specificity result than earlier Nova-ST pilot. Continue via obtaining full spatial class abundance matrix and registering independent anatomy, with adjacent GP and ventral striatum control.

## Reproduce
1. Extract stereo.mapped_bins.csv.gz from prior Chicken_NovaST_VPViz_followup.zip (SHA256 00bf6aa0d87088f9e71fcb959214d51090446243184cc9cb6631515bd4bbc362). Earlier archive documents original GEO GEM input SHA, symbol aliasing, aggregation.
2. Download accepted manuscript at the above institutional URL (SHA256 ea731913888bcedd9dc3862641eff31f9ed46906a9b5682107d16a261dd72460). Run `pdftoppm -f 5 -l 5 -r 300 -png hecker.pdf hecker300`. Crop `Image.open('hecker300-05.png').crop((1400,465,2145,1060)).save('hecker_stereo_crop2.png')`. Source figure is not redistributed.
3. Run python tools/register_stereo_figure.py and tools/stereo_overlap.py from input dir. numpy/pandas/scipy/matplotlib/Pillow. Scripts generate output registration JSON, overlay PNG and CSV. Both executed successfully; compiled successfully. Outputs in docs/chicken_stereo_registration.json and docs/chicken_stereo_overlap.csv.
