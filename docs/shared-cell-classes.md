# Shared cell classes

## Experimental candidates (crosswalk 1.2, VPViz 0.19.6)

The Wang axolotl H5AD bundle originally retained per-section Seurat cluster labels
and did not contain the authors' integrated cell-type annotation. The separate
[Figshare release](https://doi.org/10.6084/m9.figshare.30082183), Result.tar.gz
(file 60749521, SHA-256
`909fe89aede8c40402c53fd0e208100d8fe94c7932e62a4fedefe9e590cea7f0`),
contains `All_Stage_250909.meta.csv.gz` (SHA-256
`3da54bc276224b68f0c6a331132dc64032d25a1c95a218b2e49cb3194d0076a9`).
Filter Batch exactly to
`Adult_telencephalon_rep3_DP8400015234BL_A4-1_Celltype` (7,566 unique IDs).
Join `CellID` to the candidate manifest's `cells[].id` and import
`Celltype250811` for all 667 unique candidate IDs. This is the same
section/ID join used by the authors in Code/ST_Celltype250813.ipynb.
The original Seurat clusters, region, expression and embeddings are unchanged.
The integrated annotation metadata has different count totals from the shipped
H5AD layer; the annotation join is by section and cell ID, not by counts.
Neither these totals nor broad labels independently validate VP anatomy.

| Source labels | Shared class | Cells |
|---|---|---:|
| gadIN, sstIN, scgnIN, vipIN, obIN, MSN | GABAergic | 337 |
| CMPN | Other transmitter neurons | 238 |
| mpEX | Glutamatergic | 4 |
| obNBL, dNBL | Immature neurons | 8 |
| CP, wntEGC | Ependymal / choroid | 55 |
| Endo, VLMC | Vascular | 13 |
| MCG | Microglia / immune | 9 |
| Oligo | Oligodendrocytes | 3 |

CMPN is the author's pooled cholinergic/monoaminergic/peptidergic category;
it does not resolve an individual transmitter (178/238 detect GAD1 and 191/238
detect SLC32A1 in the shipped matrix). It is not assigned wholesale to cholinergic
or GABAergic. The archive's wntEGC and dNBL names are retained and grouped broadly,
not forced into a mammalian fine subtype. Some source-labeled nonneuronal cells
also have GABA marker signal; annotations are not an independent validation of
cell purity or neurotransmission. The 113 Hain TEGABA11 cells already have the
source GABAergic neuronal label and MGE assignment; all map to GABAergic.
Both datasets remain **Unverified VP**, opt-in only.

## HMBA macaque extension (crosswalk 1.1, VPViz 0.10.0)

The anatomically selected rhesus macaque VeP cohort contains 11,057 nuclei and
48 published HMBA Groups. Forty-seven Groups have exactly the same reviewed
Class/Subclass metadata as the human lookup. The additional `SN GATA3-PAX8 GABA`
Group has published Class `F M GABA` and Subclass `F M GATA3 GABA` and receives
the broad GABAergic display class. All 11,057 labels were checked against their
native metadata; unrecognized or inconsistent tuples remain unresolved.

The [published import summary](https://kravitzlab.github.io/VPViz-HMBA/data/hmba_macaque/annotation-summary.json)
preserves the full hierarchy, per-Group counts, original source-cluster IDs,
donors and library enrichment. The macaque display contains 3,539 GABAergic,
663 glutamatergic, 69 cholinergic, 2,098 astrocyte, 2,636 oligodendrocyte,
338 precursor, 1,004 immune, 403 vascular and 307 ependymal nuclei. These are
counts within the sampled and enriched libraries, not unbiased tissue abundances.

VPViz groups the studies into a common set of broad cell classes so their plots can use the same row names and colors. This is a versioned crosswalk of existing annotations, not a new transcriptomic taxonomy or a joint clustering analysis. The Shared view is the default; the Original view retains each dataset's supplied labels. The mapping export makes the correspondence reviewable.

The crosswalk does **not** establish that similarly named fine types are homologous across species. It does not turn every D1- or D2-labeled population into a striatal projection-neuron type. For example, HMBA's `AMY-SLEA-BNST D1 GABA` remains within the broad GABAergic group, without being equated to `STR D1 SPN`.

## Sources and assignment rules

| Dataset | Annotation used |
|---|---|
| Yang/Fang mouse, macaque and baboon | Exact reviewed original cluster label plus the supplied `celltype` and `neuronal_celltype`. Neuronal groups use the authors' GABAergic, glutamatergic or cholinergic annotation. |
| Human and macaque HMBA | Exact reviewed original label plus the supplied Class and Subclass. Explicit cholinergic, mixed GABA/glutamate and nonneuronal subclasses resolve broader mixed classes. |
| Reprocessed Ottenheimer mouse and rat | Exact original Allen `cluster_label`, with both fine-cluster and subclass names checked against the pinned WMB reference. Neuronal transmitter classes use the reference's published **fine-cluster neurotransmitter field**, rather than words in the parent subclass name. |

Unknown labels, inconsistent metadata and unsupported reference assignments remain **Unresolved**. They are not assigned by a guessed name match or a gene-expression threshold.

The WMB table is taxonomy **CCN20230722**, metadata release **20231215**:

<https://allen-brain-cell-atlas.s3.us-west-2.amazonaws.com/metadata/WMB-taxonomy/20231215/views/cluster_to_cluster_annotation_membership_pivoted.csv>

SHA-256 of the downloaded source CSV:

```text
396e690a16638791dd0ef4d29e3053cf92b01e373f9f7a7b0688f7c209337f8d
```

The source contains 5,322 reference clusters. Crosswalk version 1 includes the 957 exact reference clusters used by the current Ottenheimer bundles. The original stored fine-cluster and subclass names were checked for every one of those bundles' 64,153 nuclei.

## Shared groups and intentional pooling

| Shared group | Interpretation |
|---|---|
| GABAergic; glutamatergic; cholinergic neurons | Broad source/reference transmitter annotations. These do not demonstrate transmitter release from every nucleus or imply exclusive use of one transmitter. |
| GABA / glutamate neurons | Explicit mixed GABA/glutamate reference or source annotation. |
| Other transmitter neurons | Other explicit transmitter annotations, including dopamine and GABA/glycine in the current data. |
| Immature neurons | Explicit immature-neuron annotation. The entire WMB `045 OB-STR-CTX Inh IMN` subclass is kept together here, before transmitter grouping. |
| Astrocytes; oligodendrocytes | Broad glial lineages; immature astrocyte and oligodendrocyte source labels remain in their respective lineage. |
| Oligo. precursors | OPC and committed oligodendrocyte precursor (COP) annotations. Exact WMB COP fine clusters within `327 Oligo NN` are assigned here, alongside HMBA COP. |
| Microglia / immune | Microglia, macrophages and other immune annotations. |
| Vascular cells | Endothelial, mural and vascular leptomeningeal annotations. Some source studies supply only an unsplit vascular label. |
| Ependymal / choroid | Broad epithelial grouping; ependymal and choroid epithelial cells are not claimed to be the same fine type. |
| Olfactory ensheathing; Unresolved | Reserved distinct categories; they need not be represented in every loaded dataset. |

The COP exception uses the exact validated WMB fine-cluster IDs ending `5272`, `5273`, `5275`, `5276` and `5277`. It moves 166 mouse and 194 rat nuclei from the source's broad oligodendrocyte subclass into the shared precursor group. The immature-neuron rule covers two mouse and five rat nuclei. Neither rule changes the original annotation.

Fine-cluster resolution matters. Within `058 PAL-STR Gaba-Chol`, the current mouse data map to **332 cholinergic and 83 GABAergic** reference assignments; rat maps to **141 cholinergic and 18 GABAergic** assignments. Calling the whole parent subclass cholinergic would therefore be incorrect. In the mouse data, CHAT detection was 93.67% in the reference-cholinergic subset and 6.02% in the reference-GABA subset. This was an expression sanity check, not the assignment rule.

## Interpretation and analysis limits

Original labels in the Ottenheimer bundles are **independently regenerated Allen assignments**, not recovered authors' annotation files. The bundles retain count/mitochondrial-QC candidates; the authors' ribosomal filtering, doublet exclusions and final selected neuronal cohort were not reproduced. Rat mapping uses exact-symbol matching to a mouse reference, without a verified-orthology claim. Shared classes retain these limitations.

The crosswalk changes grouping and display only. Native counts, nucleus identities, per-study normalization denominators, expression values and separate source embeddings are unchanged. Shared names do not make sampling, assays, dissections, cell proportions or fine-type composition equivalent across studies.

Missing genes are **unavailable**, not zero expression. For example, the current native rat gene list lacks uniquely available CHAT, SLC18A3 and PVALB symbols. Similarly, a shared row with no assigned nuclei does not demonstrate that the biological class is absent from that species or brain region.

Some original subclasses contain more than one shared class. A shared-class filter can therefore select only part of an original population. Whole-transcriptome discovery continues to require complete original populations because its precomputed summaries use those original populations; it refuses partial-population selections. Use candidate or panel genes for such selections. No fractional reuse of a whole-population summary is performed.

## References

- [Yang, Fang et al., Science Advances (2024)](https://doi.org/10.1126/sciadv.adq6017).
- [Allen HMBA basal-ganglia taxonomy documentation](https://alleninstitute.github.io/abc_atlas_access/descriptions/HMBA-BG-taxonomy.html).
- [Allen cluster-annotation tutorial](https://alleninstitute.github.io/abc_atlas_access/notebooks/cluster_annotation_tutorial.html).
- [Yao et al., whole-mouse-brain transcriptomic and spatial atlas, Nature (2023)](https://www.nature.com/articles/s41586-023-06812-z).
- [Pinned WMB fine-cluster annotation table](https://allen-brain-cell-atlas.s3.us-west-2.amazonaws.com/metadata/WMB-taxonomy/20231215/views/cluster_to_cluster_annotation_membership_pivoted.csv).
- [Ottenheimer et al., Science Advances (2025)](https://doi.org/10.1126/sciadv.adp3059); [VPViz mouse processing provenance](https://kravitzlab.github.io/VPViz-Ottenheimer/data/ottenheimer_mouse/provenance.json) and [rat processing provenance](https://kravitzlab.github.io/VPViz-Ottenheimer/data/ottenheimer_rat/provenance.json).
