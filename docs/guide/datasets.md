# Datasets and provenance

Every dataset represents sampled tissue, not a spatially verified list of VP neurons. The total of 246,061 nuclei is the sum of the seven current source datasets, not the number of animals.

## Yang, Fang et al. · 2024

Mouse 38,130; macaque 49,542; baboon 57,724 nuclei. Original deposited annotations are retained; browser expression is computed from deposited counts. The source pipelines provide separate embeddings.

[Paper](https://doi.org/10.1126/sciadv.adq6017) · [GEO GSE277465](https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE277465) · [Data deposit](https://doi.org/10.17632/fyz3cn8r32.3) · [Data host](https://github.com/KravitzLab/VPViz-data). License: CC BY 4.0.

## Johansen, Fu et al. · HMBA · 2026

Human 25,455 nuclei from five donors; rhesus macaque 11,057 nuclei from two male donors. Anatomical VeP dissections, native labels and supplied embeddings. Expression denominators use aligned-gene counts. Different numbers of donors and sex coverage matter when comparing species.

[Paper](https://doi.org/10.1016/j.cell.2026.10.012) · [Allen dataset documentation](https://alleninstitute.github.io/abc_atlas_access/descriptions/HMBA-10XMultiome-BG-Cross-Species.html) · [Data host](https://github.com/KravitzLab/VPViz-HMBA). License: CC BY-NC 4.0.

## Ottenheimer et al. · 2025 · reprocessed

Mouse 38,971 and rat 25,182 candidate nuclei. VPViz uses independently regenerated Allen reference labels rather than the authors' final annotations. Count and mitochondrial QC do not reproduce their final selection or doublet exclusions. Rat technical libraries originate from one pooled sample and are combined into one observation in cross-species plots. Mouse sample labels represent pooled groups, not automatically independent animals. Rat reference annotation uses exact-symbol matching to the mouse reference, not verified orthology.

[Data and processing provenance](https://github.com/KravitzLab/VPViz-Ottenheimer). Consult the source paper and per-dataset provenance before publication. Article license CC BY-NC 4.0; confirm reuse terms of the deposited data separately.

## What to verify

Review tissue sampling and atlas boundaries, donor information, library preparation, original annotations, QC and reuse licenses in the original papers. A region label does not establish every nucleus's precise location. See [anatomical and technical caveats](caveats.md).
