# VPViz

[Launch VPViz](https://kravitzlab.github.io/VPViz/) — a browser-based explorer for ventral pallidum single-nucleus RNA-seq datasets.

## License and research use

VPViz was developed for internal academic research in the Kravitz Lab at Washington University in St. Louis and is shared publicly to support scientific research. It is not a commercial product or a clinical tool.

The software is licensed under [GPLv3](LICENSE), which permits commercial as well as noncommercial use of the software subject to its terms. Third-party data are not relicensed under GPLv3. See **Settings → License & research use** in VPViz for dataset-specific terms and source links. Retain attribution, cite original sources and disclose changes when sharing data or adaptations. Allen/HMBA CC BY-NC 4.0 data require separate permission for commercial use unless otherwise legally permitted. Ottenheimer's article is CC BY-NC 4.0, but the separate terms for deposited data have not been independently verified; consult the data providers before redistribution or commercial reuse.

## Data

Study: [Science Advances, doi:10.1126/sciadv.adq6017](https://doi.org/10.1126/sciadv.adq6017). Source files: [GEO GSE277465](https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE277465) and [associated data deposit](https://doi.org/10.17632/fyz3cn8r32.3) (CC BY 4.0).

| Study | Species | Nuclei | Genes |
| --- | --- | ---: | ---: |
| Yang/Fang | Mouse | 38,130 | 25,699 |
| Yang/Fang | Macaque | 49,542 | 19,915 |
| Yang/Fang | Baboon | 57,724 | 22,048 |
| Allen HMBA | Human | 25,455 | 16,630 aligned genes |
| Allen HMBA | Rhesus macaque | 11,057 | 16,630 aligned genes |

The [HMBA data host](https://github.com/KravitzLab/VPViz-HMBA) preserves published annotations and coordinates for anatomical VeP dissections. The macaque cohort contains two male rhesus donors, 48 native Groups and 252 source clusters. Its import uses the pinned Allen release `releases/20261130/manifest.json`, retains donor/library enrichment metadata, and validates every exported count. The five-donor human dataset is preserved byte for byte. HMBA data are CC BY-NC 4.0; see the [official source](https://alleninstitute.github.io/abc_atlas_access/descriptions/HMBA-10XMultiome-BG-Cross-Species.html).

The optional [Ottenheimer data host](https://github.com/KravitzLab/VPViz-Ottenheimer) supplies reprocessed mouse (38,971 nuclei) and rat (25,182 nuclei) data. Their regenerated Allen annotations and preprocessing limitations remain labeled in the app. Across the seven sequencing source datasets, 246,061 nuclei are available. The Allen HMBA human MERSCOPE source has 47,047 source-QC-pass VeP profiles from one female donor and a 299-transcript panel, across three slab planes; source anatomy is defined by manually drawn polygons. The targeted panel is not whole-transcriptome sequencing. The optional HMBA marmoset Xenium dataset adds 12,248 anatomically annotated VP cells across six sections from one male donor (300 measured genes). It uses a targeted panel, not genome-wide sequencing. The Spatial tab displays the original slab-plane coordinates; UMAP is recalculated from the measured panel. Raw counts are retained; comparison uses shared measured symbols only and normalization is platform-specific. Data: Allen Institute / HMBA, release 20261101, CC BY-NC 4.0. See the in-app provenance link and tools/prepare_marmoset_xenium.py. Counts of nuclei are not counts of independent biological replicates.

## Help and scientific interpretation

Open **Help** in the app, or **? Help** beside the analysis tabs for context-sensitive guidance. The [user guide](docs/guide/README.md) includes worked examples, dataset provenance, metric definitions and [scientific limitations](docs/guide/caveats.md), including anatomical sampling, non-neuronal cells, technical contamination and cross-study confounds. Example links restore settings, not frozen results.

## Using the browser

Choose a species, cell population, primary gene and optional second gene. Use Slice data to filter by cell population, sex, sample/animal label, or combinations of detected and undetected genes. Explore UMAPs, dot plots, distributions, co-expression, and candidate-gene rankings. Use Reset filters to return to the full dataset. CSV downloads contain descriptive summaries.

Expression values are log1p(counts per 10,000) computed from the deposited raw counts; detection means a nonzero deposited count, not proof of biological presence or absence. Denominators remain specific to the source matrix; HMBA uses its aligned-gene counts. Original source annotations are retained. HMBA starts with its published coordinates, while the other data pipelines supply separately calculated source layouts. Compare keeps the source embeddings separate.

**Recompute UMAP** in Slice data fits a new layout to the selected nuclei using expression-derived PCA features. **Restore original** returns to the supplied coordinates, and **Cancel** stops an unfinished fit. Changing the slice or dataset discards an old subset fit; changing the coloring gene keeps it. Each source is fitted separately in Compare. The 2,000-gene selection and 30-PC basis come from the full source dataset; UMAP neighborhoods and coordinates are recalculated for the retained cells. Cell labels are unchanged. See [methods and validation](docs/subset-umap.md).

Find genes compares selected nuclei with a non-overlapping reference matching current sex and sample filters; optional cell-type matching narrows the reference. Genes used in detection filters are excluded from candidate rankings. Genome-wide mode ranks every deposited gene for a complete annotated cluster against non-overlapping whole populations using offline summaries. Sex, sample and gene detection filters require candidate mode. The display shows up to 100 hits; CSV includes all hits passing the detection threshold. Rankings are descriptive effects, not differential-expression significance tests. Nuclei are not independent biological replicates.

## Reproduce and validate

The [independent data host](https://github.com/KravitzLab/VPViz-data) publishes the pinned datasets. The [full scientific validation workflow](.github/workflows/deploy-all.yml) downloads GEO files, runs `prepare_mouse.R` and `prepare_primate.R` with R/Matrix/jsonlite/irlba/uwot, and builds a static site. The Python/NumPy discovery preparation independently decodes all gene files, checks per-nucleus totals and generates compressed cluster-level summaries. The converters round-trip verify every sparse gene vector against the original matrix and record QC and source checksums. The [UI deployment workflow](.github/workflows/deploy-ui.yml) verifies the public data host and tests the browser against it before uploading only the interface. The full scientific validation workflow no longer publishes to the UI site. Configure Pages to use GitHub Actions, not the repository root.

For local development, the source HTML defaults to relative data paths. Place converted datasets under `site/data/<dataset>/`, place expression PCA sidecars under `site/embeddings/<dataset>/umap/`, and copy `index.html`, `app.js`, `assets/` and `docs/guide/` (under `site/docs/guide/`) to `site/`. Run `python3 -m http.server 8000 --directory site`. No analysis server is required. The production interface uses separate data and feature hosts, verified before deployment. Browser tests default to Chromium and Firefox; `VPVIZ_TEST_BROWSER=chromium` and `VPVIZ_CHROMIUM_EXECUTABLE=/path/to/chromium` optionally select a local executable without changing the CI defaults.

See [Actions](https://github.com/KravitzLab/VPViz/actions) for the latest verified build and deployment.

Compare includes the checked studies in a browser-only shared-symbol view. Gene-based slices and marker discovery retain the common gene index. Expression, co-expression, UMAP, dot and violin plots can display genes measured in any selected dataset; datasets without the necessary gene measurements are marked unavailable and excluded from expression denominators. Gene matching is case-insensitive and is not verified orthology, batch correction, or a joint embedding. Original annotations and cell IDs are namespaced by source dataset. Studies with the same species have separate labeled panels and a Study selector in the single-species view. Find markers remains dataset-specific. The cross-species evolutionary trend screen uses available genes across at least the chosen number of species, with a separate ordinal-order proxy and descriptive Pearson correlations. See [the guide](docs/guide/cross.md).

Compare-mode cluster colors follow mouse annotations: exact names and unambiguous multi-marker label extensions share mouse colors; other names get stable additional colors (exact normalized names shared across primates also share a color). Primate legends omit labels already represented by a visible mouse cluster; hover the shared count for the original labels. This is a display convention, not cell-type homology or a new annotation.

Violin plots show smoothed, within-population density among detected nuclei only, with detection percentages shown separately. The underlying data table and mean expression retain all nuclei, including zero counts. Dot size reflects detection percentage and color shows mean expression including zeros.

Compare-mode dot and violin plots have one column per source dataset, with shared expression scales and one combined downloadable data table. The original-label view preserves source labels; the shared-class view uses the reviewed annotation crosswalk. Neither display establishes fine cell-type homology.

Find genes settings live in the sidebar; Search genes combines whole-transcriptome, custom lists, and curated panels in one selector. Reference, ranking, and minimum detection remain independently configurable.

Each optional study becomes available only after its independent data host declares a verified release. HMBA selection includes human and rhesus macaque datasets. Integration tests check native donor slicing, exact raw-count detection and expression means, source identity, and separate study panels. Find genes restricts references to the study/studies represented in the selection; no statistical inference is implied.

Production data hosts are independent: Yang/Fang `/VPViz-data/data/`, HMBA `/VPViz-HMBA/data/`, and Ottenheimer `/VPViz-Ottenheimer/data/`. Expression PCA sidecars are hosted at `/VPViz-data/embeddings/` and checked against exact source-manifest, cell-order and payload hashes before UMAP fitting. The [feature-generation pipeline](https://github.com/KravitzLab/VPViz-data/blob/main/UMAP_FEATURES.md) documents its numerical and raw-count validation.

## Versioning

Update the visible version in `index.html` with every user-facing release. Use MAJOR.MINOR.PATCH: major for breaking changes, minor for backward-compatible features or new datasets, patch for fixes and small UI improvements. Include the version bump in the same commit as the change whenever possible.

## Archived exploratory datasets

Non-mammalian pallidal candidates are no longer published or selectable. See [archive and reasons](docs/archive/non-mammalian-vp.md).
