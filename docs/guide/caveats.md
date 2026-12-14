# Scientific caveats

## Anatomy: a dissection is not a cell's address

VPViz relies on the anatomical identity assigned to sampled tissue by the original investigators. Coordinates, atlas labels and a VP or VeP dissection are useful evidence of origin, not proof of the location of every nucleus. Boundaries vary across species, atlases and cutting planes. Adjacent nucleus accumbens, globus pallidus, basal forebrain or other nearby structures could contribute nuclei depending on the dissection. This is a possibility to assess, not a demonstrated contamination rate for any study.

UMAP coordinates are molecular embedding coordinates, not anatomical stereotaxic coordinates. Do not interpret a cluster position as anterior/posterior, dorsal/ventral or evidence of anatomical connectivity. Use original histology, dissection maps and spatial transcriptomics to validate localization.

## Immune, vascular and other non-neuronal cells

Microglia, macrophages, endothelial cells, pericytes, astrocytes and oligodendrocytes can be real components of sampled brain tissue. Immune signatures can also arise from blood-associated cells, infiltrating cells, border-associated macrophages, ambient RNA or mixed nuclei. The presence of immune cells is not itself proof of contamination or inflammation. Dissociation and nuclei isolation can alter representation.

Check broad cell populations before interpreting a receptor as neuronal. A gene detected across all nuclei may be driven by non-neuronal cells. Inspect original annotations and marker combinations (for example P2RY12/TMEM119 for microglia, CLDN5/PECAM1 for endothelium, and AQP4 for astrocytes); individual markers are not definitive. Do not equate their abundance with in vivo cell proportions.

## Ambient RNA, doublets and detection

Ambient RNA can contribute transcripts to droplets that do not originate from the captured nucleus. Doublets or multiplets can produce apparent mixed identities or co-expression. Low transcript capture can produce many zeros. VPViz detects nonzero deposited counts; absence of a count does not prove absence of expression. Nuclear RNA differs from whole-cell RNA and protein. Transcript expression alone does not prove functional receptors, projections or physiology.

Source QC differs. Ottenheimer reprocessing does not reproduce the authors' final doublet exclusions and final cell set. VPViz does not independently remove all ambient RNA or doublets from every source.

## Cell-type alignment and orthology

Shared classes are broad annotation crosswalks, not proof of fine cell-type homology. Compare original labels and multiple markers before treating clusters as equivalent. Cross-species genes are matched by unambiguous case-insensitive symbols, not verified one-to-one orthologs. Paralogs, gene naming, annotation versions and missing genes can distort comparisons. An absent gene in a matrix is not a zero.

## Study and sample confounding

Species, donor age/sex, dissection, assay, capture depth, sample handling, library preparation and normalization may vary together. Nuclei are not independent animals. The rat dataset is one pooled sample for cross-species comparison; mouse pooled groups and technical libraries need careful interpretation. Sample labels may not equal biological replicates.

Sample-weighted summaries are descriptive. Equal weighting does not remove batch effects. Species averages across datasets are not formal meta-analysis. Prefer independent replication and donor-level models with adequate replication for statistical inference.

## Selection, multiple comparisons and validation

Filtering on a gene creates a selected population. Associations with that gene can be tautological; a difference in cell composition can create an apparent relationship. Use matched populations and check results with and without filters. Discovery rankings are not corrected significance tests. Marker-panel averages are not formal pathway enrichment.

For publication, document the study, data release, selection, denominator, cell labels and sample units. Confirm important findings in original matrices, independent samples and spatial or orthogonal assays. Passing software validation tests is not validation of a biological conclusion.

[Metric definitions](metrics.md) · [Datasets](datasets.md)
