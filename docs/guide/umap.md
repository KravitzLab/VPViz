# UMAP

![Schematic UMAP](figures/umap.svg)

Each dot is a nucleus. Nearby dots often have similar RNA profiles. Large distances and gaps are harder to interpret. The axes are not brain coordinates.

## Change the view

One plot shows cell labels; the other shows gene expression. Add genes to see combinations of detected transcripts. Adjust the color range to change the display, not the data. Double-click to reset zoom.

## Recompute UMAP

After filtering, click Recompute UMAP to redraw the selected nuclei. Fast uses 200 epochs; Full uses 500. Restore original brings back the source layout.

This reuses the full-dataset PCA features (up to 30 PCs, 2,000 variable genes). It is not new PCA or clustering. Each dataset is fitted separately; the positions cannot be directly compared across plots.

[Detailed methods](https://github.com/KravitzLab/VPViz/blob/main/docs/subset-umap.md)
