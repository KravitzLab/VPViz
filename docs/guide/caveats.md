# Scientific caveats

## Were these nuclei really in the VP?

VPViz relies on the tissue dissections and anatomical labels from the original studies. A dissection is not a cell's address. Some nuclei could come from nearby regions, such as the nucleus accumbens, globus pallidus or basal forebrain. We don't know the contamination rate. Check the original dissection maps and histology.

UMAP coordinates are not brain coordinates. Nearby dots need not come from nearby cells.

## Why are there immune cells?

Microglia are normal residents of the brain. Immune signals could also come from blood-associated cells, infiltrating cells, border-associated macrophages, ambient RNA or mixed nuclei. Finding immune cells is not itself proof of contamination or inflammation.

Try restricting Cell population to Neurons when asking a neuronal question. Check several markers and original labels: P2RY12/TMEM119 (microglia), CLDN5/PECAM1 (endothelium), AQP4 (astrocytes). Cell recovery varies; percentages need not reflect tissue composition.

## Can I trust every detected transcript?

- **Ambient RNA:** stray RNA can end up in a droplet.
- **Doublets:** two or more nuclei can share a barcode and appear to co-express genes.
- **Dropout:** real expression can go undetected. Zero counts do not prove absence.
- Nuclear RNA is not protein or evidence of a functional receptor.

QC differs by study. Ottenheimer reprocessing does not reproduce the authors' final cell set or doublet exclusions. VPViz has not independently removed all ambient RNA or doublets.

## Are the cell types and genes equivalent?

Shared cell classes group similar labels; they do not prove fine cell-type homology. Check original labels and multiple markers. Genes are matched by unambiguous symbols, ignoring case, not by verified orthology. Missing genes are not zeros.

## Is this a species difference?

Maybe. Study, dissection, age, sex, capture depth, sample handling and normalization can all differ. Compare similar populations and replicate across studies where possible.

A nucleus is not an animal. Sample labels may be pools or technical libraries. Rat counts as one pooled sample here. Equal sample weighting does not correct batch effects or replace donor-level statistics.

## Can I publish a discovery?

Rankings are descriptive, not significance tests or formal pathway enrichment. Selecting cells by a gene can make associations with that gene circular. Check findings with and without filters. Record the data release, settings and sample units; validate with independent data and spatial or other assays.

[Datasets](datasets.md) · [Metric definitions](metrics.md)
