# Datasets and provenance

Seven sequencing datasets and four spatial datasets. Sequencing profiles are nuclei from sampled tissue; spatial profiles are anatomically selected cells. Neither is an independent animal.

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

## Scope

Only anatomically sourced mammalian VP datasets are available. Region assignments, source preprocessing, and targeted panel limitations still apply. Previously explored non-mammalian candidates are archived outside the deployed application; they are not VP evidence.

## Allen HMBA human MERSCOPE

The [Allen HMBA spatial transcriptomics release 20261101](https://alleninstitute.github.io/abc_atlas_access/descriptions/HMBA-Spatial-BG.html) contains a human targeted MERSCOPE panel. We select the intersection of the explicit `VeP` flag and `parcellation_term_symbol=VeP`, then apply the source `qc_pass` and require nonzero measured transcripts. The source annotations identify 70,814 cells; 47,047 pass source QC across three slab planes (H22.30.001.CX.17.Plane.03, .05 and .07). The one donor is a 50-year-old female. The measured panel contains 299 transcript genes; 15 negative-control features are excluded by source gene identifier. Raw matrix IDs and per-cell measured transcript totals match all 47,047 retained profiles exactly. Plane counts are 11,782, 19,332 and 15,933, respectively. Median detected genes: 27. DRD1 is detected in 5,106 cells and SLC17A6 in 1,441; DRD2, GAD1, GAD2 and INSR are not measured. GLP1R is measured. Source Group, Class, Subclass and Cluster labels and slab coordinates are retained; neurotransmitter classes are mapped from the original annotations rather than inferred from unmeasured genes.

The region polygons were manually drawn using cell-type annotations, selected genes and segmentation stains. They are anatomical approximations, not registration to HOMBA or independent histological confirmation. The dataset is separate from the human Johansen HMBA single-nucleus dataset; donor overlap has not been established. Cells and planes do not constitute independent donor replication. Comparisons with sequencing are descriptive; detection sensitivity and panel-based normalization differ. Source files are checksum-pinned; the bundle is rebuilt and verified by GitHub Actions. Data are CC BY-NC 4.0.
