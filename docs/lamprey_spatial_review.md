# Lamprey registered-coordinate follow-up (2026-12-19)

Source: Wu et al. (2026), [Science](https://doi.org/10.1126/science.aea2535), [source code](https://github.com/Dee-chen/lbspa_code), CNGB STDS0000403. Read the source HDF5 coordinate array `obsm/3d_align_spatial_confine` and full categorical annotation arrays by verified HTTP byte ranges. All 456,826 coordinates are finite, and each author section has a single Z coordinate. The full expression matrix has not been read or validated. Source coordinate units are not asserted to be physical distances.

## Correction to the first audit

`level1` is a broad regional hierarchy, not a comprehensive neuron/non-neuron class. The 131,509 profiles with level1 Non-neuron do **not** represent all non-neuronal cells. In particular, all 5,324 Striatum region profiles have level1 Tel, but detailed cluster labels (`anno_whole_cluster`) identify 4,940 neuronal, 366 glial and 18 vascular profiles. The detailed cluster name tokens are the basis of this audit, not new marker-based classifications.

| Region | Total | Neuronal | Glia | Vascular | Ependymal | Other |
|---|---:|---:|---:|---:|---:|---:|
| Striatum | 5324 | 4940 | 366 | 18 | 0 | 0 |
| preoptic_region | 2655 | 2168 | 234 | 253 | 0 | 0 |
| thalamus | 17619 | 14792 | 2785 | 0 | 42 | 0 |
| cerebral | 31099 | 26199 | 3474 | 69 | 1336 | 21 |

## Anatomical target must be revised

The putative area ventrolateral to the thalamic eminence is proposed as a homolog of GPi/GPe, i.e. dorsal pallidum (Stephenson-Jones et al., [2011](https://doi.org/10.1016/j.cub.2011.05.001)). It is not established as ventral pallidum. Ménard and Grillner [2008](https://doi.org/10.1152/jn.01128.2007) discuss GABAergic projection neurons in the ventral lateral pallium as a proposed ventral pallidum homolog; this is a hypothesis, not consensus. Pombal et al. [2011](https://doi.org/10.3389/fnana.2011.00020) show transverse anatomy and describe substantial controversy in lamprey forebrain homologies. The ventral pallium also contains olfactory-related pallial circuitry; broad ventral pallium cannot be equated with VP.

The source profiles form a sagittal-like section stack; virtual transverse slabs in registered XYZ space are useful for locating lateral cerebral tissue, a ventral striatal band, the ependymal rim, and thalamic territory. These are atlas-coordinate reslices, not matched histology.

## Geometry-only pilot, not an anatomical VP mask

Two rectangular windows were placed visually over ventral lateral cerebral territories in virtual cross-sections. They include every segmented profile inside the box, regardless of gene expression or identity. Two adjacent higher-X boxes are comparators. Bounds are recorded in `lamprey_spatial_review.json` as half-open XYZ intervals.

| Pilot | Total | Neuronal | Glia | Ependymal | Vascular | Meningeal |
|---|---:|---:|---:|---:|---:|---:|
| Low Z ventral | 2539 | 1774 | 432 | 22 | 74 | 237 |
| High Z ventral | 4636 | 2906 | 783 | 904 | 0 | 43 |
| Low Z dorsal | 4425 | 2692 | 689 | 979 | 0 | 65 |
| High Z dorsal | 2253 | 1598 | 316 | 45 | 6 | 288 |

The ventral boxes include 7,175 total profiles, with 4,680 neuronal and 2,495 other profiles (34.8%). Composition differs markedly between the two sides. The low-Z pilot includes 387 hypothalamic-region profiles; high-Z includes 273 striatal-region profiles and 681 region-labeled ependymal profiles. The rectangular windows therefore demonstrably cross regional boundaries and must not be imported as putative VP. These numbers are engineering feasibility and contamination checks, not estimates of VP composition.

Reproduce the detailed counts directly from the source H5AD:

```sh
python tools/review_lamprey_spatial.py lamrepy.3d.h5ad > lamprey_spatial_review.json
```

The audit was executed against the actual source coordinate and categorical arrays; all profiles were accounted for, and box counts were checked. Next: obtain matched registered histology and identify the ventral lateral pallial projection-neuron territory separately from neighboring olfactory/pallial, dorsal pallidal and striatal territories. Define a defensible cell-type-blind boundary first; validate with markers afterwards. No new candidate cells are imported.
