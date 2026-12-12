# Recomputing UMAP after slicing

Use **Recompute UMAP** in **Slice data** after choosing a cell population,
cluster, sex, sample, or gene-detection filter. The new layout contains exactly
the selected nuclei. **Restore original** restores the source dataset's layout.
Changing a selection or dataset discards the subset layout and cancels any fit
still in progress. Changing the coloring gene or display theme keeps the fit.

The fit runs in a browser Web Worker. **Cancel** terminates that worker; the
current plots remain available. In Compare, each source dataset is fitted
independently. Nuclei from different studies are never combined into a joint
embedding. A source with fewer than three selected nuclei retains its original
positions, and the status identifies this case.

## Expression features and fitting

The worker receives selected row indices and a separately published expression
feature packet. It never uses the existing two-dimensional x/y coordinates as
fitting input. The packet contains centered, unscaled principal-component scores
from log1p(CP10K) counts and the 2,000 most variable genes in the full source
dataset, retaining up to 30 PCs. PCA and feature selection are retained from the
full dataset; the neighborhood graph and UMAP optimization are refitted to the
selected cells. This is not a complete subset-specific feature-selection/PCA
pipeline. Source annotations are unchanged, and apparent separation in a new
layout does not establish a new cell type.

UMAP uses the vendored [UMAP-JS 1.4.0](https://github.com/PAIR-code/umap-js)
implementation, Euclidean distance, min_dist 0.3, seed 42, and 30 neighbors
(reduced to selected cell count minus one when necessary). Fast (default) uses 200 epochs; Full uses 500 epochs. Both retain every selected nucleus. The runtime estimate is heuristic until calibrated on the browser, and the optimization-stage remaining time is extrapolated from completed epochs. A fixed
seed and unchanged inputs reproduce the layout. Source datasets may have used a
different UMAP implementation or preprocessing, so a full-dataset browser fit
need not reproduce their supplied coordinates.

## Feature-packet contract

By default the packet is at the source data URL's `<dataset>/umap/index.json`.
The optional `vpviz-umap-root` meta tag can host all feature packets separately:
`<meta-root>/<dataset>/umap/index.json`. The original source manifest is not
modified to publish feature packets.

The feature manifest has schema 1 and includes `dataset_id`, `n_cells`,
`n_components`, `dtype: "float32-le"`, `file: "pca.f32.gz"`, `normalization`,
`feature_genes`, and three SHA-256 digests:

- `source_manifest_sha256`: exact original source index.json response bytes,
  before any app fields are added.
- `cell_ids_sha256`: compact JSON of the ordered source cell-ID strings, encoded
  as UTF-8 without ASCII escaping.
- `sha256`: the **decompressed** PCA byte payload.

The payload is a gzip-compressed, headerless, row-major matrix of little-endian
float32 values with `n_cells × n_components` entries. Dataset identity, original
manifest, cell order, dimensions, checksum, every value's finiteness, and
selected indices are validated before fitting. A failed validation leaves the
source layout intact.

## Validation

`node tests/recompute-umap.cjs` exercises actual browser workers and the vendored
library in Chromium and Firefox. It checks selected rows, coordinate and label
preservation, deterministic refitting, reset, gene recoloring, too-small
selections, provenance failures, cancellation, stale dataset work, and separate
source fitting in Compare. The self-contained fixture needs no sequencing-data
download.

For an environment without browser executables,
`VPVIZ_TEST_BROWSER=node node tests/recompute-umap.cjs` runs the production worker
in a Node worker API adapter, with real fetch, decompression, hashes and UMAP.
This checks worker behavior but does not replace the browser UI tests.

