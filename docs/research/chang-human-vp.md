# Chang et al. (2026) — prospective human VP import

Status: **not imported**. Screened December 19, 2026.

- Final paper: [Cell 189, 7406–7427.e13](https://doi.org/10.1016/j.cell.2026.09.008); [open preprint and detailed methods](https://pmc.ncbi.nlm.nih.gov/articles/PMC12893060/).
- [GEO GSE337607](https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE337607) (series identified through OmicsDI; GEO file listing not yet verified).
- [NeMO collection dat-rrstbt3](https://assets.nemoarchive.org/collection/nemo:dat-rrstbt3): open CC BY 4.0, lists raw RNA/DNA Paired-Tag FASTQs; does not establish VP-specific library boundaries.
- [Multiomic portal](https://basalganglia.epigenomes.net/).
- [BICAN basal ganglia MERFISH deposit](https://doi.org/10.35077/g.1194): 16 datasets, four donors; repository page currently reports data unavailable because of a [data-center migration](https://www.brainimagelibrary.org/datacentermove.html) (December 15, 2026 update). No individual matrix or spatial mask was downloaded or verified.

The preprint describes seven adult donors, 608,879 retained nuclei including 57,829 in a pooled globus pallidus dissection encompassing GPe, GPi and VeP. The pooled GP counts are NOT VP counts. Neuronal enrichment precludes naive tissue-composition comparisons. The matched spatial data measure about 1,000 genes and provide the promising route to a VP-restricted dataset.

## Admission criteria

1. Obtain section / donor manifest, calibrated coordinates, histology and explicit anatomical VeP boundaries. Check whether distinct VP sample identifiers exist within the sequencing metadata, rather than relying on marker profiles.
2. Verify the VP boundary against adjacent GPe, GPi, nucleus accumbens and substantia innominata; use source labels or documented anatomical mask independently of gene expression.
3. Join raw measured cell-by-gene counts to original annotations and coordinates by stable ID; report all selected cells, missing counts, QC exclusions, measured panel and donor/section numbers.
4. Compare within donor with adjacent regions, record enrichment and sampling, and report both platform and gene-panel limitations. Keep a separate Chang human spatial dataset; do not treat it as sequencing or independent donor replication of HMBA without checking sample overlap.
5. Confirm data redistribution permissions and raw-count roundtrip, then add to active VPViz only if an anatomically supported VP selection passes checks.

No VP cell count is known yet. No expression, anatomical confirmation or deployment of Chang data is claimed.

## Parallel human spatial source

The [Allen HMBA-BG-MERSCOPE-Human release 20261101](https://alleninstitute.github.io/abc_atlas_access/descriptions/HMBA-Spatial-BG.html) publishes raw and normalized expression matrices (2.5 GB), metadata (3.9 GB), and manually drawn anatomical polygons (20250630). The [spatial notebook](https://alleninstitute.github.io/abc_atlas_access/notebooks/hmba_bg_spatial_slabs_and_taxonomy.html) documents a cell-level `VeP` flag and `parcellation_term_symbol`. Priority: inspect these annotations for nonzero human VeP coverage, sections and donors, then extract raw counts using the existing marmoset Xenium approach. This is not yet verified as Chang's MERFISH cohort; check donor identity and overlap before naming or combining datasets. The polygons are source-defined anatomical approximations rather than registration to HOMBA.

**Allen screen update:** 70,814 explicit VeP profiles; 47,047 source-QC-pass, raw-count-matched profiles, three planes, one female donor, 299 measured genes. A separate Human / Allen HMBA MERSCOPE integration is implemented in v0.22.0; Chang's own spatial cohort is still not imported.
