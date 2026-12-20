# Lamprey ventral pallium: landmark-guided pilot and marker validation (2026-12-19)

Sources: Wu et al. (2026), [Science](https://doi.org/10.1126/science.aea2535), STDS0000403 H5AD and [public portal](https://db.genomics.cn/stomics/lbspa/). Independent anatomical reference: Pombal et al. (2011), [Figures 4A and 6](https://doi.org/10.3389/fnana.2011.00020), inspected directly. Also Ménard and Grillner (2008), [proposed VP correspondence of GABAergic ventral lateral pallial projection neurons](https://doi.org/10.1152/jn.01128.2007). Important: VP in Pombal's anatomical figures means **ventral pallium**, not ventral pallidum. A broad ventral pallium sample is not sufficient evidence of VP homology.

The CNGB public intermediate file directory was directly inspected; it lists the spatial H5AD, snRNA H5AD, snRNA counts ZIP and cross-species RDS, but no matched histology images. The author annotation notebook documents regional assignments using RGB anatomical masks. Original matched histology, mask files, and exact transforms were not recovered. Thus the published transverse plate is used only as a topological guide, not registered to this specimen.

## Geometric sampling

In two virtual cross-section slabs (registered Y 6.25–6.75 and 6.75–7.25), use the lateral cerebral, ependymal and striatal source labels as geometric landmarks. Per-side ventral X starts at the cerebral 5th percentile and ends at the ependymal 10th percentile. Lateral Z bounds are separated by 0.2 source-coordinate units from the nearest striatal quantile (low-side 10th percentile, high-side 90th percentile). A same-height dorsal comparator starts at the ependymal 90th percentile. See JSON for exact half-open bounds. The thresholds and slab choices are exploratory, not externally validated; all profiles inside the windows are retained, even if assigned another anatomical region or cell class. No gene or cluster is used for membership.

| Region | All profiles | Neuronal | Other | Source cerebral |
|---|---:|---:|---:|---:|
| Ventral pilot | 3875 | 2839 | 1036 | 3776 (97.4%) |
| Dorsal comparator | 3196 | 2345 | 851 | 3021 |
| Source striatum | 5324 | 4940 | 384 | 0 |

## Marker check (not a selection criterion)

The previous public portal screen had 71,802 rows labelled Telencephalon / Neuro, with portal axis labels z,x,y. The H5AD uses these same coordinates in that order. A KD-tree accepted only unique matches within 1e-7 source units; 68,403 rows matched one-to-one, 3,399 did not. No approximate or row-order match was used across the two releases. The portal's coarse Neuro category includes glia, vascular and other detailed H5AD classes: restrict marker denominators to exact matches with author detailed Neuronal class (58,459 overall). This screen does not produce all-cell raw expression counts. Portal expression is a display quantity; a positive value means detectable in that display, not biological absence when zero.

| Group | Matched neurons | GAD1 or SLC32A1 | SLC17A6 | GABA + SOX6 | GABA + LHX8 | GABA + ISL1 |
|---|---:|---:|---:|---:|---:|---:|
| Ventral |2510|599 (23.9%)|1115 (44.4%)|4|0|3|
| Dorsal |2086|417 (20.0%)|1106 (53.0%)|4|1|0|
| Striatum |4424|3087 (69.8%)|1054 (23.8%)|See JSON|0|12|

Both neurotransmitter markers can be detected in the same profile; percentages are not mutually exclusive and are not tissue composition. Negative detection of any single marker does not rule out homologous identity. No significance testing is appropriate across serial sections of this atlas; the four window-level results are in the JSON.

## Reproduce

Use `tools/review_lamprey_spatial.py` and `tools/refine_lamprey_ventral.py` in the same directory. The portal CSV is the previously generated Lamprey_Wu2026_telencephalon_Neuro_screen.csv.gz (available in the lab's prior reproducibility archive). It contains the public coordinate table restricted to the Telencephalon/Neuro rows, joined by portal row order to gene display arrays. To regenerate that input: download the JSON from https://db.genomics.cn/static_assets/stomics/lbspa/les.sp.echarts.onlycelltype.json and the ten gene arrays at https://db.genomics.cn/static_assets/stomics/lbspa/gene_json/gene_json/GENE.json (GAD1, SLC32A1, SLC17A6, SOX6, ISL1, LHX8, MEIS2, DRD2, ADORA2A, FOXP1); verify dimensions and header for each, join by row as the portal does, and select Telencephalon/Neuro. Preserve columns z,x,y and the gene names.

```sh
python tools/refine_lamprey_ventral.py lamrepy.3d.h5ad Lamprey_Wu2026_telencephalon_Neuro_screen.csv.gz > lamprey_refined_ventral.json
```

The source-backed implementation was executed against the actual coordinate and annotation arrays and the archived portal screen. Assertions confirmed the exact match count, candidate counts, marker counts and class count reconciliation.

## Decision

The refined windows reduce regional contamination but do not yield a convincing VP-like molecular signature. Relative to the dorsal comparator, GABA marker detection is only modestly higher, while SLC17A6 detection is still substantial. LHX8 is not detected in the ventral window; this is not proof of absence. **Do not import these 3,875 profiles as VP** or include their composition in the VP comparison. No complete raw expression matrix or definitive matched anatomical VP boundary has been verified. Consider expert review of ventral pallium homology and prioritize another species with clearer independent VP anatomy meanwhile.
