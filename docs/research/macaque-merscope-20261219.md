# HMBA macaque MERSCOPE: anatomically annotated ventral pallidum
## Dataset
Allen/HMBA, release 20261101, donor QM23.50.001 (10-year-old male rhesus
macaque). [Source and license](https://alleninstitute.github.io/abc_atlas_access/descriptions/HMBA-Spatial-BG.html)
(CC BY-NC 4.0). Distinct spatial assay from existing dissected macaque snRNA-seq;
do not treat assays or sections as independent animals.

Of 3,255,402 spatial profiles, 11,183 had both the source VeP flag and
parcellation label VeP. Source quality control retained 11,032 cells with
positive measured transcript totals; 151 excluded by source QC, zero additional
zero-total exclusions. Two separate slab planes have 4,171 and 6,861 retained
cells. All 7 required source files were checked against the published release
manifest MD5s; source raw measured transcript totals matched all 11,032 cells
exactly. The 300 measured transcript genes exclude 15 control probes.
Median detected genes: 82. Source Group, Class, Subclass and Cluster labels,
mapping confidence and hierarchy consistency retained. Anatomical selection
is independent of transmitter markers; broad classes use HMBA class/subclass
annotations and unresolved labels stay unresolved.

| Gene | Detected profiles |
|---|---:|
| DRD1 | 1,340 |
| DRD2 | 2,562 |
| GAD2 | 2,965 |
| SLC17A6 | 1,373 |
| CHAT | 1,994 |
| LHX6 | 1,823 |

Detection is a transcript-count statistic, not a direct cell-type assignment.
GAD1 and INSR are not in the measured panel, not true zero expression.
Normalization is log1p(CP10K) across the 300 measured genes; do not equate
with whole-transcriptome expression. Allen manual VeP polygons are not
independently histologically verified or registered to HOMBA. This dataset
is more anatomically defensible than marker-selected non-mammalian candidates,
but one donor and two sections limit conclusions.

## Reproduction
Run `tools/prepare_macaque_merscope.py --source /path/to/source --out /path/to/bundle`.
It downloads the pinned release files, verifies MD5s, joins labels, extracts
only QC-pass VeP raw counts, validates totals, regenerates a seeded UMAP and
exact discovery summaries, and verifies every sparse expression file.
The CI workflow caches the derived VP-only bundle, not the full 3.7 GB input.

## Other screened candidates
HMBA macaque Patch-seq library metadata (717 records, 20260228) had Ca, Pu,
NAC, DS, VS and ic region labels only; no explicit VeP ROI. Do not import
ventral striatum or accumbens as VP.
