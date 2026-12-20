# Lamprey spatial atlas: all-cell composition feasibility (2026-12-19)

Source: Wu et al., Science (2026), [doi:10.1126/science.aea2535](https://doi.org/10.1126/science.aea2535), CNGB accession STDS0000403, [lamrepy.3d.h5ad](https://dbftp.genomics.cn/pub/SciRAID/stomics/STDS0000403/lamrepy.3d.h5ad). The author-provided HDF5 metadata was read via verified HTTP byte ranges (total file length 1,247,685,242 bytes). The full expression matrix was not downloaded or validated. The accompanying JSON records the observed categories and counts; reproduce it using:

```sh
python tools/audit_lamprey_spatial.py lamrepy.3d.h5ad > lamprey_metadata_audit.json
```

## Actual source metadata

- 456,826 rows, 17,897 features, 40 sections; registered coordinate shape 456,826 × 3.
- 32 region labels, none called pallidum or ventral pallidum.
- 131,509 profiles have author level1 label Non-neuron.
- Matrix X is sparse float32; no raw group or nonempty layers were observed. Quantification units are not established by dtype.
- Striatum: 5,324 author-labeled profiles, all level1 Tel; preoptic_region: 2,655, all Tel; thalamus: 17,619, all Di. None of these labels includes any level1 Non-neuron profiles.
- Sections 24–27 have all three of those labels and are a useful first registration target, not an ROI or proof that VP is present.

## Decision

Do not import the author Striatum label as a VP region, nor substitute neighboring labels or an inhibitory cluster for unbiased tissue composition. Existing Lamanna candidate cells remain available for exploratory neuronal expression analysis only. The new atlas supports a future geometrically defined region that includes non-neuronal cells, provided the relevant anatomy can be independently established.

## Next data requirements

1. Obtain section histology, registration transforms/coordinates and author masks; identify the ventrolateral pallidal territory using anatomy, existing independent anatomical evidence and the adjacent striatal/preoptic/thalamic landmarks. Section numbers refer to the source only. Distinguish the proposed territory from dorsal pallidum, striatum and preoptic area.
2. Store section-specific polygons in the same coordinate frame as the cell centroids, with anatomy provenance and uncertainty; retain **all** segmented profiles inside each mask, irrespective of cluster, neurotransmitter, or marker expression.
3. Report adjacent control masks, ROI cell counts by author annotation, unknown class counts, and marker support as validation (not an inclusion criterion).
4. Confirm expression units and orthology before converting to VPViz; label candidate tissue as unverified VP. Do not display a regional composition estimate until an all-cell spatial ROI exists.

The metadata audit is not a new imported dataset, and no VP cell count is inferred.

## Follow-up correction

The [registered-coordinate follow-up](lamprey_spatial_review.md) supersedes the interpretation of `level1` as a cell class. The broad Tel label includes glia and vascular clusters, including within Striatum. The 131,509 number is the count of the literal level1 Non-neuron group, not the entire atlas's non-neuronal population. The earlier thalamic-landmark search also targets dorsal pallidal territory; the proposed VP homolog in the ventral lateral pallium requires a separate anatomical test.
