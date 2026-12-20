# Chicken Stereo-seq: pallidal marker specificity screen (2026-12-19)

**Negative specificity screen, not evidence that avian VP is absent. No new cells, no change to app or verified-region status.**

Follow-up to chicken_stereo_author_map.md. Hecker et al. 2025 https://doi.org/10.1126/science.adp3957, 15-day-old broiler central telencephalon Stereo-seq GSM8163337. Use previously registered 6917 multicell bins with total>=1000 and the published dominant-D1MSN raster; no abundance matrix. Figure mask color (37,65,35) with Euclidean RGB tolerance 25, clipped to within 5 image pixels of raw bin centers to avoid text outside tissue; distance to mask in figure pixels (not biological distance). Approximate medial axis x=570 from the author's map; depth above column-wise ventral extent defined from raw tissue outline, not gene expression. Use 20–110 px distance either side of medial axis and 0–65 px depth for ventromedial pilot; adjacent depth/lateral controls, midline and dorsal controls. The visible section does not independently establish a modern VP boundary or anterior commissure level.

Anatomical context: Abellán & Medina 2009 (https://doi.org/10.1002/cne.22083) describe pallidal-like cells in medial striatum and developmental migration from pallidal compartments. Abellán & Medina 2008 (https://doi.org/10.1016/j.brainresbull.2007.10.034) report that chicken Lhx6/Lhx7/8 expression overlaps pallidal, preoptic and other subpallial subdivisions, including precursors of BST. Kuenzel et al. 2011 Fig. 8D (https://pmc.ncbi.nlm.nih.gov/articles/PMC3378669/) shows chick VP identified by histology in relation to medial structures. These markers alone are not VP-specific and published developmental distributions are not directly transferable to post-hatch spatial samples.

## Results

427 of 6917 bins detect NKX2-1 (728 transcripts); 135 detect LHX6 (242 transcripts); eight detect both; all eight also detect at least one of GAD1, GAD2 or SLC32A1. The three dual-positive bins beyond 10 px of D1MSN-dominant raster are widely dispersed (figure coordinates approximately 174/230, 397/242, 545/357); none in the ventromedial pilot. Two-marker co-detection in multicell bins does not represent single-cell coexpression. A zero is non-detection and not an absence of cells.

| Region | All passing bins | Dual-positive | Bins remaining after >10 px exclusion | Dual-positive after exclusion |
|---|---:|---:|---:|---:|
| Ventromedial pilot | 286 | 1 | 0 | 0 |
| Mid-medial comparison | 338 | 1 | 0 | 0 |
| Ventrolateral comparison | 274 | 1 | 0 | 0 |
| Mid-lateral comparison | 319 | 0 | 0 | 0 |
| Midline | 144 | 1 | 10 | 0 |
| Dorsal comparison | 950 | 1 | 597 | 1 |
| Whole tissue | 6917 | 8 | 4311 | 3 |

Overlapping window endpoints are descriptive, not a partition of the tissue. Ventromedial pilot with no exclusions has PPP1R1B 47.18, LHX8 0.551, NKX2-1 0.113, LHX6 0.030, GAD2 8.615 and SLC17A6 0.123 transcript counts per 10,000 total transcript counts. Strong D1MSN territory dominates the geometrically plausible search window. This does not rule out intermixed VP-like cells or imply absence of VP at other levels.

Sensitivity grid: RGB tolerances 15/25/35; midline 555/570/585; depth 50/65/80; medial distances 15–90/20–110/30–130; 5 registration shifts centered or +/-3 px; exclusion >5/>10/>20 px. 1215 dependent variants of the same sample, 0 with residual dual-positive bins. At >5 px, 0–33 bins remain across variants (median 12); at >10 px, 0–9 (median 1); at >20 px, none. No LHX6-positive bin remained in any pilot configuration. Coverage and marker sparsity are major limitations; filtering away the dominant class field can remove the entire anatomical target, so does not estimate cell composition.

## Reproduce
Run previous tools/register_stereo_figure.py (see chicken_stereo_author_map.md for exact inputs/image crop) and then tools/stereo_pallidal_screen.py and tools/stereo_pallidal_sensitivity.py from input directory. Both executed; output CSVs in docs. Source image not redistributed. Next: secure original all-class spatial abundance matrix and anatomical level annotations, or independent cell-resolved avian dataset. Do not promote the 119 marker-selected chicken candidates to verified VP. A repeated gene screen on the same data cannot resolve lack of spatial coverage and cell resolution.