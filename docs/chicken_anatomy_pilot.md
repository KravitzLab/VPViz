# Chicken Hecker: anatomical follow-up, 2026-12-19

**Status: exploratory, not a VP boundary. No dataset promotion, no new nuclei, no composition change.** Existing 119 inhibitory candidates were selected by neuronal markers and are not a tissue-composition denominator.

## Source audit
Hecker et al. (2025), https://doi.org/10.1126/science.adp3957, 15-day chicken telencephalon, GSE262321 (multiome), GSE262322 (Stereo-seq), GSE275097 (Nova-ST). The authors use cell2location, including ~50 µm Stereo-seq bins; Fig. 1A assigns a dominant label, not proportions or individually located cells. The processed SCope session https://scope.aertslab.org/#/PalliumEvolution/*/welcome was opened and lists novast_anterior_telencephalon_plate5, novast_central_telencephalon_plate12, stereoseq_central_telencephalon_plate12. The central Nova-ST viewer displays spatial coordinates and unannotated Leiden clusters; full cell2location abundance output was not retrieved or verified. Do not interpret SCope bins as cells.

Anatomical references: Kuenzel et al. 2011, Fig. 8D (chick substance P histology distinguishes VP from BSTL/GP), https://pmc.ncbi.nlm.nih.gov/articles/PMC3378669/; Pfannkuche et al. 2011 Fig. 1 shows chick VP, striatum, BnST and anterior commissure, https://pure.rug.nl/ws/files/6764057/2011GenCompEndocrinolPfannkuche.pdf. Age-matched Kuenzel & Masson 1988 stereotaxic atlas located but plates not retrieved; historical PVT nomenclature is not a modern VP boundary.

## Analysis
Re-used GSE275097 plate12 (GSM8465620), 2,500-coordinate aggregated multicell bins, exact symbol/Ensembl mapping (prior Chicken_NovaST_VPViz_followup.zip). Rotate registered H&E 90° CCW: presumed medial edge at left, ventricle lower left; anatomical superior/inferior direction remains unresolved. Existing tissue silhouette fit IoU=0.8713 is not landmark alignment. The approximate overlay includes some bins beyond actual tissue. Windows are exploratory rectangles, not delineated nuclei; require total>=1000, within source and preview bounds, **no gene-based inclusion**. Compare lower medial, reflected medial, middle medial and two lateral windows, each shifted ±4% image width/height. Report transcript counts per 10,000 total counts, not fractions of cells. The initial orientation hypothesis has little pallidal marker enrichment, and an alternate orientation places strong pallidal and striatal marker signal together.

| Window | Bins | LHX8 | GAD2 | PPP1R1B | MEIS2 | SLC17A6 | SLC1A3 | PLP1 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Lower medial | 437 | 0.018 | 2.31 | 0.089 | 4.74 | 9.00 | 11.01 | 5.66 |
| Reflected medial | 368 | 0.35 | 7.40 | 0.61 | 8.72 | 1.79 | 12.33 | 59.73 |
| Middle medial | 437 | 0.09 | 3.68 | 0.19 | 5.35 | 5.77 | 10.05 | 77.70 |

Reflected medial LHX8 remains 0.266–0.410 with the perturbations, but PPP1R1B (0.501–0.713) and MEIS2 (7.825–9.502) are elevated as well. This supports a mixed subpallial marker field, not selective VP localization. Glial and glutamatergic transcripts occur in the bins but no inferred cell percentages are defensible. Full 25-window gene-rate output is in chicken_anatomy_pilot.csv. Do not conclude absence of VP from an uncertain orientation or sparse assay.

## Reproduce
Extract plate12.mapped_bins.csv.gz, registration.json and plate12.histology_preview.png from previous Chicken_NovaST_VPViz_followup.zip; run python tools/chicken_anatomy_pilot.py from their directory (numpy/pandas/matplotlib/Pillow). The previous archive documents GEO inputs and aggregation. SHA256:
- plate12.mapped_bins.csv.gz: 30fa8a938f4bf058ba69d5f2210071ac6dd77a361d37092c845d21da00e6f9c0
- registration.json: 3cfba551f13ed25f967ffc5175130e9d5012a45f0c96679e81a4a95bd418f834
- plate12.histology_preview.png: 1ef5fdf1e5662a182cf3c0f46c159c4275718dc8df59946d774c6c24b600aca3
- original plate12 GEM gzip: e3e5b25adcaf8b999e0c6a52efc93fee247b5303d54b202455df3dceeea0002b

Next: retrieve age-matched atlas plates or authors' full-resolution annotated sections, register matched landmarks including anterior commissure and ventricular/septal boundary independently of expression, validate against held-out markers and adjacent striatum/GP/BnST. Retrieve all-class abundance matrices or directly segmented cell data. A qualified deconvolution estimate would require a separate composition panel, not a replacement for single-nucleus counts.