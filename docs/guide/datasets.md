# Datasets and provenance

Seven sequencing datasets and three spatial datasets from six papers. Sequencing profiles are nuclei from sampled tissue; spatial profiles are anatomically selected cells. Neither is an independent animal.

## Yang, Fang et al. · 2024

Mouse: 38,130; macaque: 49,542; baboon: 57,724 nuclei. Original cell labels are retained. Expression is calculated from deposited counts; UMAPs are separate.

[Paper](https://doi.org/10.1126/sciadv.adq6017) · [GEO](https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE277465) · [Data](https://doi.org/10.17632/fyz3cn8r32.3). CC BY 4.0.

## Johansen, Fu et al. · HMBA · 2026

Human: 25,455 nuclei from five donors. Rhesus macaque: 11,057 nuclei from two male donors. Both are anatomical VeP dissections with source labels and layouts. Expression normalization uses the aligned-gene counts. Donor numbers and sex differ.

[Paper](https://doi.org/10.1016/j.cell.2026.10.012) · [Allen documentation](https://alleninstitute.github.io/abc_atlas_access/descriptions/HMBA-10XMultiome-BG-Cross-Species.html) · [Data host](https://github.com/KravitzLab/VPViz-HMBA). CC BY-NC 4.0.

## Ottenheimer et al. · 2025 (reprocessed)

Mouse: 38,971; rat: 25,182 candidate nuclei. We regenerated cell labels using an Allen reference rather than the authors' final annotations. Count and mitochondrial QC do not reproduce their final cell selection or doublet exclusions.

Rat libraries come from one pooled sample. Mouse sample labels represent pooled groups. Rat reference mapping uses gene symbols, not verified orthologs.

[Data and processing details](https://github.com/KravitzLab/VPViz-Ottenheimer). Article: CC BY-NC 4.0; check deposited data reuse terms separately.

Before publishing, check the original papers for dissection boundaries, sample metadata, methods and licenses. [Things to watch out for](caveats.md)

### HMBA marmoset Xenium

12,248 VP cells, 300 measured genes, six coronal sections, one male donor. Select the Xenium tile only when you need it; combined gene lists are limited to shared measured features. Use Spatial to view the measured gene in the VP sections. Unmeasured genes are unavailable, not zero; comparisons across methods are descriptive. [Source and license](https://alleninstitute.github.io/abc_atlas_access/descriptions/HMBA-Spatial-BG.html).

## Allen mouse MERFISH

500 measured genes from one male mouse, across 12 VP-containing sections. VP is defined by the [Kim atlas v2](https://doi.org/10.6084/m9.figshare.25750983) exact label 835 (20 µm), excluding its magnocellular and basal nucleus descendants. The Spatial tab compares this mask with the original Allen SI/MA labels across 16 sections. The comparison includes all anatomical candidates; expression is restricted to the Kim VP cells with raw counts and nonzero measured transcripts. This is atlas-based selection, not independent histological validation. Sections are not biological replicates. Unmeasured genes are not zeros.

Raw source: [Allen Brain Cell Atlas](https://doi.org/10.1038/s41586-023-06812-z), CC BY-NC 4.0; Kim atlas CC BY 4.0. Raw downloads are not stored in Git.

## Zhang et al. · 2023 MERFISH

1,122 directly measured genes, three wild-type mice (one female, two males). Kim atlas exact VP label 835 identifies 17,615 annotated cells before raw-count availability and nonzero-transcript checks. The fourth specimen has no VP coverage. The first two mice have coronal sections, the third sagittal. Counts, sample labels and original Allen reference cell annotations are retained; section counts are not biological replicates. The Spatial tab separates donors and supports an Allen SI/MA comparison. No imputed expression is used. [Paper](https://doi.org/10.1038/s41586-023-06808-9) · [Data](https://alleninstitute.github.io/abc_atlas_access/descriptions/Zhuang_dataset.html) · CC BY 4.0. The raw full-brain downloads remain outside Git.


### Axolotl — Wang et al. (2026), exploratory pallidal candidate

[Paper](https://doi.org/10.1038/s41597-026-06917-w) · [GEO sample](https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSM9477714)

Optional (not enabled by default). All 667 cells in adult telencephalon rep3 published spatial cluster 4, within the author-labeled lateral/medial forebrain bundle, are retained without marker-based filtering. The 7,566-cell section is displayed as spatial context; surrounding cells are not included in expression statistics. One 20-month male, one section; this region is a plausible pallidal candidate, not established ventral pallidum. Shared cell classes are unresolved, and original groups are author Seurat clusters. Raw counts across 18,876 features are retained; 8,533 display symbols derive from ARTISTA Adult.h5ad (Wei et al. 2022), using unique exact symbols plus two explicit aliases. Other features preserve their AmexG identifiers. Symbol matching does not prove orthology. Do not infer species differences from this single donor or the uncertain anatomical selection.

## Experimental fish and lamprey

Enable experimental datasets in Settings. These are **unverified VP candidates**, not anatomical VP dissections. All measured features and raw UMI counts are retained; expression is log1p counts per 10,000 total measured counts. Library IDs are retained without asserting independent donors. No donor-level comparisons are supported. Selection biases expression and cell composition; 100% inhibitory typing does not imply the whole VP is inhibitory. Gene-symbol matching is not verified orthology, and unmeasured features are not zeros.

- **Goldfish — Tibi et al. (2023):** 367 of 40,161 source cells, 21,427 feature rows; author GABA clusters, selected for detectable NKX2-1, LHX6 and at least one GABA marker. Spatial Visium marker concordance is weak and not VP specific. Author mouse-symbol mappings retained; duplicate symbols retain unique row identifiers. [Paper](https://doi.org/10.1126/sciadv.adh7693).
- **Zebrafish — Pandey et al. (2023):** 194 of 27,383 adult source cells, 32,191 features. Quality-controlled cells expressing nkx2.1, lhx6 and at least one GABA marker; 74 without and 120 with the additional comparator markers. These are marker-inferred candidates, not author-defined VP cells. Septal identity remains plausible. Native paralogs are not combined. [Paper](https://doi.org/10.1101/gr.277278.122).
- **Sea lamprey — Lamanna et al. (2023):** all 217 adult TeInh5 profiles from 13,505 source cells, 16,411 features; author clusters 65 (111) and 69 (106). Authors associate this group with putative pallidum and subpallial amygdala, not specifically VP. Author gene family labels are preserved rather than mapped to specific mammalian paralogs. [Paper](https://doi.org/10.1038/s41559-023-02170-1).

Source checksums, candidate selection and reproducible conversion are in `tools/prepare_fish.py` and `tools/fish_sources/` in the source repository. The deployment build obtains original public sources and produces compact candidate-only bundles.

### Cell composition and selection bias

The cross-species composition chart includes region/tissue-selected datasets only. Lamprey, goldfish, zebrafish, bearded dragon and chicken were selected by inhibitory identity (author clusters and/or marker filters); they are shown separately as excluded candidates, not as 100% GABA tissue samples. Counts remain available in the composition CSV, with sampling scope and chart inclusion fields; percentages are intentionally blank for these candidates. Axolotl remains in the region-selected comparison because its spatial cluster was imported without transmitter filtering, but its anatomical VP identity is unverified. Even region-selected samples can differ in capture efficiency, annotation, tissue coverage and dissection. For expression comparisons, match cell classes and account for marker-based selection; do not compare selected markers as independent evolutionary evidence. Adding unbiased non-mammalian VP composition requires an anatomically supported mask and cell-resolved original profiles, not marker-positive spatial bins.
