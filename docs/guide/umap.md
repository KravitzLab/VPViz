# UMAP

![Schematic UMAP](figures/umap.svg)

Each dot is a nucleus. Neighboring points may have similar expression profiles under the source embedding, but global distances, cluster sizes and gaps can be misleading. UMAP axes have no biological units or anatomical meaning.

## Color and interaction

One plot shows annotations; the other colors nuclei by the selected gene. Additional genes display detected combinations. Zero counts are not proof of biological absence. Adjust the expression range to change color mapping, not the data. Double-click to reset zoom.

## Recompute after slicing

Recompute UMAP recalculates neighborhoods and the two-dimensional layout for the retained nuclei using expression PCA features from the full source dataset (up to 30 PCs, 2,000 variable genes). It is not a new subset PCA or clustering analysis. Fast uses 200 epochs, Full 500. Restore original returns to the supplied layout. Each dataset is fitted separately.

## Common mistake

Do not compare physical positions between separate UMAPs or claim that nearby clusters are spatially adjacent in tissue. New visual separation does not establish a new cell class.

[Detailed fitting methods](https://github.com/KravitzLab/VPViz/blob/main/docs/subset-umap.md)
