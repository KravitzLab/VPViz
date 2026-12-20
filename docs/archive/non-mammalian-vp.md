# Archived non-mammalian pallidal candidates

Retired in v0.21.0: anatomical VP identity was not established. No candidate is selectable, included in any chart/export, or copied/generated in the Pages build. Old candidate-containing URLs start the default view with a visible warning instead of silently changing the analysis. The original code, tests, source scripts and repository-hosted bundles remain at [pre-archive commit 15ed61e](https://github.com/KravitzLab/VPViz/tree/15ed61ec287004153baedfb592dec26b951e44fc). Public raw source downloads are not duplicated in Git; regeneration is still possible from the archived scripts and their pinned input sources.

| Species | Study | Selected profiles | Reason for archive |
|---|---|---:|---|
| Lamprey | Lamanna | 217 | TeInh5 spans putative pallidum and subpallial amygdala |
| Goldfish | Tibi | 367 | GABA/MGE-marker selection; spatial evidence not VP-specific |
| Zebrafish | Pandey | 194 | GABA/MGE-marker selection; septal identity plausible |
| Axolotl | Wang | 667 | Forebrain-bundle spatial cluster; no specific VP localization |
| Bearded dragon | Hain | 113 | TEGABA11 inhibitory cluster; no established VP localization |
| Chicken | Hecker | 119 | Marker-selected inhibitory nuclei from juvenile telencephalon; no VP-specific localization |

Chicken [original bundle and provenance](https://github.com/KravitzLab/VPViz/tree/15ed61ec287004153baedfb592dec26b951e44fc/chicken-data), conversion script `tools/prepare_chicken.py`. Pogona [original bundle and provenance](https://github.com/KravitzLab/VPViz/tree/15ed61ec287004153baedfb592dec26b951e44fc/pogona-data). Reconsider only with anatomically bounded VP, independent source evidence and appropriate sampling, donor and orthology QC.

## Historical source notes (pre-archive; instructions below are superseded)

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

### Exploratory axolotl dataset (v0.18.0)

Wang et al. 2026, GSE317755/GSM9477714 adult telencephalon rep3: 667 cells in published spatial cluster 4, author region lateral/medial forebrain bundle. Opt-in only; candidate pallidal region, not confirmed ventral pallidum. See the [dataset guide](docs/guide/datasets.md) and generated provenance for limitations and gene mapping. Build with `python tools/prepare_axolotl.py --source /tmp/axolotl --out site/axolotl-data/wang_axolotl`; original full raw counts, source checksum, and all sparse detection totals are verified; the source gene annotation map is pinned in `tools/axolotl_gene_symbols.tsv`.


### Experimental datasets (opt-in)

Settings → Include experimental datasets is off by default and remembered locally. Wang axolotl and Hain bearded dragon remain candidate pallidal populations, not anatomically validated VP. Each must also be selected as a study and dataset; turning off the setting clears candidate selections. Experimental share URLs require explicit opt-in. Hain includes 113 TEGABA11 cells (six animals), 21,217 source gene symbols and original normalized expression and UMAP. See [provenance](pogona-data/hain_pogona/provenance.json). No recomputed embedding is available for Pogona.
