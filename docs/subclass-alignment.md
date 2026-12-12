# Shared neuronal families in VPViz

The **Aligned subclasses (experimental)** view places cells into a common set of neuronal families while retaining each study's original annotations. Its resolution is usually an Allen whole-mouse-brain (WMB) subclass. Several narrower human groups share a family, and some reference branches remain unaligned. A shared row means that the available evidence supports comparison at this family resolution; it does not establish a one-to-one match between every fine cell type in the row.

The crosswalk is implemented in [`assets/cell-subclasses.js`](../assets/cell-subclasses.js). It is a pure display classifier: it returns a label and evidence without changing source annotations, expression values, cell order, or embedding coordinates. The separately loaded per-nucleus mapping sidecars are joined to immutable copies of the source data by exact dataset identity, manifest hash, nucleus count, and ordered barcode hash.

## Scientific reference and versioning

The primary bridge is the authors' curated **HMBA Group-to-WMB homology table**, distributed as Table S3.1 of *Cross-species consensus atlas of the primate basal ganglia*, preprint version `2025.12.15.694496v1`, `PMC12724601.1`. This table records proposed WMB neighborhood, class, subclass, supertype and cluster correspondences, together with genomic and spatial support and qualifications. VPViz uses the curated relationships and preserves the table's ambiguity notes. It does not derive these relationships by searching marker names in cluster labels.

The final Cell paper, *Cross-species multiomic atlas of the primate basal ganglia*, describes the corresponding resource as **Table S12**. That final spreadsheet was identified but was not retrieved through the available download routes. **The implemented crosswalk is pinned to the openly distributed preprint spreadsheet; it is not represented as a verified copy of final Table S12.** The final article supports the current nomenclature and several limits of the correspondence, including merged cholinergic populations and the D2 SMYD2-HTR7 relationship.

| Reference component | Version used | Exact source or checksum |
|---|---|---|
| Curated mouse homology table | Preprint Table S3.1; sheet `MWB_Consensus_homology`; 61 Groups | [Official PMC spreadsheet](https://pmc-oa-opendata.s3.amazonaws.com/PMC12724601.1/media-10.xlsx); SHA-256 `ceed735c761a3f0ccbd65843ef0d3dc78e8055fc6f7ebd875d81dbabc80622ed` |
| Current HMBA hierarchy | Taxonomy `CCN20261031`; metadata/matrix release `20261031`; source manifest `releases/20261130/manifest.json` | [Official taxonomy documentation](https://alleninstitute.github.io/abc_atlas_access/descriptions/HMBA-BG-taxonomy.html) |
| WMB hierarchy and fine-cluster transmitter | Taxonomy `CCN20230722`; metadata release `20231215`; 5,322 reference clusters | [Official Allen metadata CSV](https://allen-brain-cell-atlas.s3.us-west-2.amazonaws.com/metadata/WMB-taxonomy/20231215/views/cluster_to_cluster_annotation_membership_pivoted.csv); SHA-256 `396e690a16638791dd0ef4d29e3053cf92b01e373f9f7a7b0688f7c209337f8d` |
| Final article | Cell, DOI `10.1016/j.cell.2026.10.012`; `PMC13786409` | [Final article](https://pmc.ncbi.nlm.nih.gov/articles/PMC13786409/) |

Current HMBA names are joined to the table through stable **Group accession IDs**. The `CS20250428` accession prefix is retained in the current taxonomy; it does not mean the displayed names come from an outdated release. The join reconciles 16 name changes, including MSN → SPN, Hybrid → Eccentric, OT D1 ICj → OT ICj Granule, and the renaming of the former STRd D2 StrioMat Hybrid group to STR D2 SMYD2-HTR7 SPN. Exact cluster aliases, including suffixes such as `Human-521_1`, are preserved.

The module contains the current 453 human and 388 macaque consensus cluster-to-Group relationships. Rows in the metadata archive that are absent from the current mapper's leaf set are not treated as valid reference targets. WMB fine-cluster relationships are encoded from the full 5,322-cluster reference and checked against the official hierarchy; the browser registry includes the names of the branches needed for these display families.

## The 26 neuronal families

The WMB numbers below are explicit subclass identifiers, not marker thresholds. Fine-cluster transmitter restrictions also apply. Nonneuronal cells and immature neurons retain the previously reviewed shared-class resolution.

| Display family | Stable VPViz ID | WMB subclass boundary |
|---|---|---|
| D1 spiny projection neurons | `d1_spn` | `061 STR D1 Gaba` |
| D2 spiny projection neurons | `d2_spn` | `062 STR D2 Gaba` |
| Eccentric SPN / CHST9 family | `eccentric_spn` | `063 STR D1 Sema5a Gaba` and `064 STR-PAL Chst9 Gaba` |
| Olfactory tubercle granule | `ot_granule` | `060 OT D3 Folh1 Gaba` |
| GPe SOX6 / MEIS2 family | `gpe_sox6` | `059 GPe-SI Sox6 Cyp26b1 Gaba` |
| LHX8 forebrain / pallidal | `lhx8_bf_pallidal` | `057 NDB-SI-MA-STRv Lhx8 Gaba` |
| Striatal LHX8 family | `str_lhx8` | `055 STR Lhx8 Gaba` |
| Striatal PROX1 / LHX6 | `str_prox1_lhx6` | `054 STR Prox1 Lhx6 Gaba` |
| SST / CHODL family | `sst_chodl` | `056 Sst Chodl Gaba` |
| SST family | `sst` | `053 Sst Gaba` |
| PVALB family | `pvalb` | `052 Pvalb Gaba` |
| LAMP5 / LHX6 family | `lamp5_lhx6` | `050 Lamp5 Lhx6 Gaba` |
| LAMP5 family | `lamp5` | `049 Lamp5 Gaba` |
| VIP family | `vip` | `046 Vip Gaba` |
| Olfactory FRMD7 family | `ob_frmd7` | `041 OB-in Frmd7 Gaba` |
| Olfactory DOPA / GABA | `ob_dopa_gaba` | GABA-compatible members of `044 OB Dopa-Gaba` |
| ACB / BST D1 family | `acb_bst_d1` | GABA-compatible members of `081 ACB-BST-FS D1 Gaba` |
| CEA / BST EBF1 family | `cea_bst_ebf1` | `082 CEA-BST Ebf1 Pdyn Gaba` |
| ZI PAX6 / GPi core family | `zi_pax6` | GABA-compatible members of `101 ZI Pax6 Gaba` |
| SNr SIX3 family | `snr_six3` | `197 SNr Six3 Gaba` |
| SNr / VTA PAX5 family | `snr_pax5` | `195 SNr-VTA Pax5 Npas1 Gaba` |
| Forebrain / striatal cholinergic | `chol_bf_str` | Official transmitter `Chol` within `058 PAL-STR Gaba-Chol` |
| GPi shell GABA / glutamate | `gpi_shell` | `112 GPi Tbr1 Cngb3 Gaba-Glut` |
| SKOR1 glutamatergic family | `skor1_glut` | Glut-compatible members of `119 SI-MA-LPO-LHA Skor1 Glut` |
| STN / PSTN PITX2 family | `stn_pitx2` | `135 STN-PSTN Pitx2 Glut` |
| SNc / VTA dopaminergic | `sn_dopa` | Dopa-compatible members of `215 SNc-VTA-RAmb Foxa1 Dopa` |

Matrix, striosome and ventral D1 groups share the D1 row. The corresponding D2 subdivisions share the D2 row. The eccentric family combines WMB Sema5a and CHST9 branches because the published spatial notes describe overlapping, one-to-many relationships with the primate eccentric and NUDAP groups. VPViz does not assign a matrix, striosome or NUDAP identity to a source cell solely because it belongs to one of these families.

The LHX8 forebrain/pallidal family is limited to subclass 057. Subclass 055 has its own striatal family, and subclass 085 is not merged into 057 because it also expresses LHX8. Likewise, a PVALB-containing source label does not automatically enter the PVALB family: the published bridge places STR FS PTHLH-PVALB in subclass 054, while STR LYPD6-RSPO2 maps to subclass 052.

## Deliberately unresolved relationships

Seven neuronal HMBA Groups have no accepted unique family bridge in this implementation:

| Current HMBA Group | Reason for retaining an unaligned row |
|---|---|
| STR TAC3-PLPP4 GABA | The table records no alignment. A nearby LHX8 reference match alone does not establish the missing correspondence. |
| STR SST-ADARB2 GABA | Marked one-to-many; its curated SST subclass and listed NDB-LHX8/PAL-STR supertypes belong to different branches. |
| VTR-HTH Glut | Marked one-to-many; a listed PH PITX2 supertype is outside the stated STN-PSTN parent subclass. |
| SN-VTR-HTH GATA3-TCF7L2 GABA | Marked one-to-many. |
| ZI-HTH GABA | Marked one-to-many and includes a term that is not a subclass in the pinned WMB taxonomy. |
| IP EBF2 GABA | No supported mouse correspondence is established by the selected reference. |
| IP SEMA5A GABA | No supported mouse correspondence is established by the selected reference. |

The preprint table also contains a mismatched fine-supertype number/name for GPe-NDB-SI LHX6-LHX8-GBX1: `0247 ... Lhx8 Gaba_8`. VPViz does not use that erroneous fine entry. Its explicitly curated, independently validated subclass-057 relationship is usable at the broader family resolution.

An unaligned row means that this implementation lacks sufficient compatible evidence for an assignment. It does not mean the cells are biologically unclassified, absent from a species, or a novel type. The original source annotation and any candidate reference prediction remain available.

## Broad-class and transmitter boundaries

Every assigned neuronal family must agree with the cell's reviewed original broad class. Reference predictions that disagree with that class remain unaligned. The application does not silently change a source GABAergic cell into a glutamatergic or cholinergic cell to accommodate a prediction.

WMB transmitter checks use the **official fine-cluster annotation**. Subclass names alone are insufficient: 058 contains both GABA and cholinergic clusters; 044, 081, 101, 119 and 215 also contain more than one transmitter assignment. A minority transmitter assignment that conflicts with a family's broad boundary retains the appropriate unaligned broad-class row. The single human OB Dopa-GABA grouping is also subject to its original broad annotation rather than being forced into a GABA-only row.

Cholinergic membership can include cotransmission. Neither a transcriptomic label nor detection of a transmitter-related gene demonstrates transmitter release by each nucleus. No cell is retyped from one marker or from a threshold on the genes currently displayed in a dot plot.

## What the evidence status means

| Status | Interpretation |
|---|---|
| `published reference` | A native HMBA annotation is joined by exact current accession and hierarchy to the published family bridge. |
| `regenerated reference` | An existing independently regenerated Ottenheimer-to-WMB annotation passes the inherited class/subclass support gate and is joined to the published bridge. These are not the Ottenheimer authors' unpublished final annotation files. |
| `expression-supported candidate` | A new per-nucleus reference transfer passed the separately documented support and applicability checks and agrees with the source broad class. It remains an inferred family assignment. |
| `shared cell class` | The previously reviewed nonneuronal or immature-neuron class is retained without a finer shared subtype assignment. |
| `unresolved` | A unique compatible family is unavailable, reference labels are inconsistent, or a new prediction has not passed the support requirements. |

The mapper's bootstrap and aggregate values are support statistics, **not calibrated posterior probabilities**. Confidence should be evaluated at the coarsest reference node whose descendants all belong to the same display family. For example, a high-support D1 subclass can support the D1 family even when matrix versus striosome Group votes are divided. The module exposes this node as `evidence_level`, `evidence_id` and `evidence_label`; it does not invent a pooled probability by adding incompatible statistics.

The `inspectMapping()` API validates a proposed target and returns its candidate family and evidence node without accepting the assignment. `classify()` requires `validation_status: "supported"` for a new transfer, and then applies the taxonomy and broad-class checks. Existing regenerated WMB assignments also require valid **class and subclass bootstrap support of at least 0.80** before entering a finer family. Missing, invalid or lower support leaves the cell unaligned in finer mode, while Original clusters and Shared cell classes remain unchanged. Original WMB bootstrap fields and their minimum over the required ancestors are retained in the returned evidence.

### Transfer validation policy and release counts

The following policy applies to new transfers. The counts below are from the complete final packets joined through the actual UI loader and classifier. A separate independent audit recomputed every new acceptance decision from the raw mapper outputs, and verified IDs, labels, support metrics, first-failed reasons, gate masks and both secondary prediction packets with zero discrepancies. Native human and Ottenheimer-mouse decisions were also checked independently against the source annotations and reference tables. No provisional pilot acceptance rate is used as a release count.

1. The target accession, exact name and supplied ancestors must match the reviewed reference hierarchy, and the published bridge must define a family for that target.
2. The original source broad class, the reference fine-cluster transmitter class where available, and the family's broad class must agree.
3. Bootstrap support must be at least **0.80 at the family evidence node and every ancestor above it**. Finer decisions inside an already resolved family do not affect this test. This is the VPViz acceptance threshold, not a claim that 0.80 is a calibrated posterior probability or a universal Allen recommendation.
4. **Macaque and baboon require paired-reference agreement:** HMBA macaque and WMB must predict the same reviewed family for the same nucleus, and each route must separately pass the preceding gates. A single high-support nearest-reference answer is insufficient. The two analyses use the same query counts and are not independent biological replication.
5. Yang/Fang mouse uses the same-species WMB reference with unique native identifiers. Rat uses WMB after the frozen, ambiguity-rejected gene-orthology join. These single-reference routes must pass the hierarchy, broad-class and ancestor-support gates.

Correlations are retained for review. Missing, nonfinite or nonpositive evidence-node correlations in otherwise supported candidates block publication for review; this release does not infer a universal positive correlation cutoff. Targets outside the crosswalk, failed paired agreement, missing evidence and unresolved published relationships remain unaligned. Native HMBA annotations retain their published-reference status. Existing Ottenheimer-mouse assignments use the same 0.80 requirement at class and subclass, while remaining explicitly identified as independently regenerated annotations.

| Source | Reference / validation policy | Supported neuronal family | Retained shared class | Unaligned |
|---|---|---:|---:|---:|
| Yang/Fang mouse | Native-identifier WMB; hierarchy, broad-class and ancestor-bootstrap gates | 16,104 | 13,260 | 8,766 |
| Yang/Fang macaque | Paired HMBA macaque + WMB agreement, with all gates on both routes | 4,707 | 35,846 | 8,989 |
| Yang/Fang baboon | Paired HMBA macaque + WMB agreement, with all gates on both routes | 3,268 | 41,431 | 13,025 |
| HMBA human | Exact current native accession crosswalk | 10,092 | 14,896 | 467 |
| Ottenheimer mouse | Existing regenerated WMB assignment, published bridge and class/subclass bootstrap ≥0.80 | 14,171 | 16,052 | 8,748 |
| Ottenheimer rat | Orthology-based WMB; hierarchy, broad-class and ancestor-bootstrap gates | 4,995 | 15,214 | 4,973 |

These counts retain all **235,004 source nuclei**. Finer coverage is deliberately limited for the two Yang/Fang primate datasets: 34.4% of macaque neurons and 20.1% of baboon neurons pass the paired-reference family gates. Those proportions describe computational coverage of the available cohorts, not biological abundance or the fraction of neurons that have evolutionary counterparts. All other neurons remain visible in their unaligned broad rows, with original labels and candidate reference evidence preserved. Retained shared classes include nonneuronal cells and the previously reviewed immature-neuron populations.

The portable build and transfer code is retained in [`tools/subclass_alignment/`](../tools/subclass_alignment/). Its small pinned inputs reproduce the display module and crosswalk CSV without downloading reference models. Large query matrices and model statistics are described by source URLs and checksums rather than committed to the UI repository.

## Interpreting plots and exports

Comparison panels retain separate source datasets and embeddings. Common family names and colors do not create a joint embedding or correct study, donor, dissection or sequencing effects. Empty family rows mean no nuclei were assigned in the current selection; they do not establish biological absence.

Gene plots continue to use native source expression and the existing study-specific normalization denominators. The displayed cross-species gene intersection uses shared symbols. Orthology verification for reference-transfer features does not automatically make every plotted shared symbol a verified ortholog or every expression mean directly comparable.

Hover information and label-mapping exports retain original labels, assigned or candidate families, evidence status, reference identity and available bootstrap support. Summary values must be recomputed from the selected nuclei after a finer alignment splits an original population. Whole-population discovery caches cannot be substituted for a partial source population.

## Primary references

- [Johansen and colleagues, preprint consensus atlas](https://pmc.ncbi.nlm.nih.gov/articles/PMC12724601/) and its [curated mouse homology spreadsheet](https://pmc-oa-opendata.s3.amazonaws.com/PMC12724601.1/media-10.xlsx).
- [Cross-species multiomic atlas of the primate basal ganglia, final Cell article](https://doi.org/10.1016/j.cell.2026.10.012).
- [Allen HMBA-BG taxonomy documentation](https://alleninstitute.github.io/abc_atlas_access/descriptions/HMBA-BG-taxonomy.html).
- [Allen WMB cluster-annotation documentation](https://alleninstitute.github.io/abc_atlas_access/notebooks/cluster_annotation_tutorial.html) and [pinned transmitter/hierarchy metadata](https://allen-brain-cell-atlas.s3.us-west-2.amazonaws.com/metadata/WMB-taxonomy/20231215/views/cluster_to_cluster_annotation_membership_pivoted.csv).
- [Authors' HMBA analysis repository](https://github.com/AllenInstitute/BG_Consensus_Taxonomy), including the mouse homology construction scripts; [archived analysis release](https://zenodo.org/records/22821534).
- [Yang/Fang VP study](https://doi.org/10.1126/sciadv.adq6017).
- [Ottenheimer VP study](https://doi.org/10.1126/sciadv.adp3059) and [deposited sequencing data, GSE262729](https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE262729).
