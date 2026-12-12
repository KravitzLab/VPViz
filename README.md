# VPViz

[Launch VPViz](https://kravitzlab.github.io/VPViz/) — a static, browser-based explorer for the published ventral pallidum single-nucleus RNA-seq dataset.

## Data

Study: [Science Advances, doi:10.1126/sciadv.adq6017](https://doi.org/10.1126/sciadv.adq6017). Source files: [GEO GSE277465](https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE277465) and [associated data deposit](https://doi.org/10.17632/fyz3cn8r32.3) (CC BY 4.0).

| Species | Nuclei | Genes |
| --- | ---: | ---: |
| Mouse | 38,130 | 25,699 |
| Macaque | 49,542 | 19,915 |
| Baboon | 57,724 | 22,048 |

## Using the browser

Choose a species, cell population, primary gene and optional second gene. Use Slice data to filter by cell population, sex, sample/animal label, or combinations of detected and undetected genes. Explore UMAPs, dot plots, distributions, co-expression, and candidate-gene rankings. Use Reset filters to return to the full dataset. CSV downloads contain descriptive summaries.

Expression values are log1p(counts per 10,000) computed from the deposited raw counts; detection means a nonzero deposited count, not proof of biological presence or absence. Original cell annotations are retained. UMAP coordinates are independently recomputed per species, not the published coordinates or a joint cross-species embedding.

Find genes compares selected nuclei with a non-overlapping reference matching current sex and sample filters; optional cell-type matching narrows the reference. Genes used in detection filters are excluded from candidate rankings. Genome-wide mode ranks every deposited gene for a complete annotated cluster against non-overlapping whole populations using offline summaries. Sex, sample and gene detection filters require candidate mode. The display shows up to 100 hits; CSV includes all hits passing the detection threshold. Rankings are descriptive effects, not differential-expression significance tests. Nuclei are not independent biological replicates.

## Reproduce and validate

The [independent data host](https://github.com/KravitzLab/VPViz-data) publishes the pinned datasets. The [full scientific validation workflow](.github/workflows/deploy-all.yml) downloads GEO files, runs `prepare_mouse.R` and `prepare_primate.R` with R/Matrix/jsonlite/irlba/uwot, and builds a static site. The Python/NumPy discovery preparation independently decodes all gene files, checks per-nucleus totals and generates compressed cluster-level summaries. The converters round-trip verify every sparse gene vector against the original matrix and record QC and source checksums. The [UI deployment workflow](.github/workflows/deploy-ui.yml) verifies the public data host and tests the browser against it before uploading only the interface. The full scientific validation workflow no longer publishes to the UI site. Configure Pages to use GitHub Actions, not the repository root.

For local development, the source HTML defaults to relative data paths. Place converted datasets under `site/data/<species>/`, copy `index.html` and `app.js` to `site/`, then run `python3 -m http.server 8000 --directory site`. No analysis server is required.

See [Actions](https://github.com/KravitzLab/VPViz/actions) for the latest verified build and deployment.

Compare combines all 145,396 nuclei in a browser-only shared-symbol view. Only symbols that occur unambiguously (case-insensitive) in all three datasets are included; this is not verified orthology, batch correction, or a joint embedding. Original annotations are namespaced by species. UMAPs remain separate and are shown in a two-row, three-species comparison grid, and whole-transcriptome discovery remains species-specific.

Compare-mode cluster colors follow mouse annotations: exact names and unambiguous multi-marker label extensions share mouse colors; other names get stable additional colors (exact normalized names shared across primates also share a color). Primate legends omit labels already represented by a visible mouse cluster; hover the shared count for the original labels. This is a display convention, not cell-type homology or a new annotation.

Violin plots show smoothed, within-population density among detected nuclei only, with detection percentages shown separately. The underlying data table and mean expression retain all nuclei, including zero counts. Dot size reflects detection percentage and color shows mean expression including zeros.

Compare-mode dot and violin plots are arranged in three species columns with shared expression scales and one combined downloadable data table. The plots preserve original species-specific cluster labels and do not imply cell-type correspondence.

Find genes settings live in the sidebar; Search genes combines whole-transcriptome, custom lists, and curated panels in one selector. Reference, ranking, and minimum detection remain independently configurable.

Study checkboxes are staged for the Allen HMBA human VeP dataset (CC BY-NC 4.0). The optional source is disabled until the independent data host declares a verified human VeP release in version.json. When enabled, Human is a separate source and Compare keeps study-specific annotations and denominator definitions. No human nuclei are available until that verification and publication have completed.

Human integration validation: 25,455 nuclei from five donors, 16,630 aligned genes and 52 groups. Human-specific raw count, study selection, and four-column regression tests run when the verified data release is available. Find genes restricts references to the study/studies represented in the selection; no statistical inference is implied.

Production data hosts are independent: Yang/Fang `/VPViz-data/data/`, Allen human `/VPViz-HMBA/data/`. The optional human release marker is fetched from the HMBA host. The original data remain available if the optional host is not yet published. Local development can use one `data/` root for both.

## Versioning

Update the visible version in `index.html` with every user-facing release. Use MAJOR.MINOR.PATCH: major for breaking changes, minor for backward-compatible features or new datasets, patch for fixes and small UI improvements. Include the version bump in the same commit as the change whenever possible.
