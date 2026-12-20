# Cross-species

![Illustrative sample comparison](figures/cross.svg)

Pick a gene or panel above the plot. Panels show every gene separately; each axis extends to the largest sample percentage plus 10% (1% if all zero or unavailable). Genes measured by only some selected datasets still display available results; the gene field indicates the coverage. Unmeasured genes are marked “Not measured,” not zero. Only selected animal tiles are included. Small dots are samples; diamonds are their equal-weight means. Rat libraries count as one pooled sample.

## Cell composition

Switch to **Cell composition** to compare cell types across selected datasets. Choose all selected profiles or neurons only. The stacked bars show pooled proportions on a 0–100% scale; pick a cell class to see individual sample dots and their mean on an automatically scaled axis. Shared annotations are used even in original-cluster mode. Expand the counts table to check denominators or export the CSV.

These are proportions of captured profiles, not necessarily proportions in the intact VP. Dissection, cell capture and assay differences can affect them.

## Evolutionary expression trends

Select datasets that span at least three of these **ordinal proxy levels**: mouse/rat (1), marmoset (2), macaque/baboon (3), human (4). This ordering is not a quantitative measure of complexity, phylogenetic distance or biological advancement. The default minimum is four distinct species. By default **Population: Whole selected datasets** ignores cell filters (but respects dataset and assay selection), and the histogram loads automatically using compact precomputed summaries. Choose **Current cell slice** to respect all cell filters. The Genes selector includes every existing gene panel, all measured genes, or up to 300 custom symbols. Select **Refresh histogram** to retry or **Scan genes** to analyze a filtered slice. The histogram shows the full distribution of defined R values. Adjust the R cutoff and direction, choose the top 10, 20, 30, 50 or 100 hits per page, search hits by symbol and select a hit to view its scatter plot. The CSV contains all hits and the underlying species and dataset estimates. **Gene function (MyGene.info)** sends the selected symbol to that external service and displays the exact human gene annotation when available.

Detection is the fraction of selected profiles with nonzero counts. Mean log1p(CP10K) is available with sequencing only. Each dataset is pooled over its selected cells; available datasets within a species receive equal weight, and each species has equal weight in R. This differs from the sample-weighted plots above. Gene symbols need not be available in every dataset, but each gene must meet the minimum species and three-level coverage rules. Unmeasured or ambiguous symbols are not treated as zero, and constant genes have no defined correlation. Use the detection floor to exclude genes with very low detection in every measured dataset.

Whole-dataset scans use one compact pooled summary per selected dataset, generated at deployment from the exact original-cluster summaries. R is calculated locally for the selected datasets, population and gene set. Filtered all-gene scans require complete original clusters and may download many summaries; gene panels and custom genes support any nonempty slice. The results and CSV identify the population used. A progress indicator and Cancel button are available. Changing the R cutoff, direction or number of hits per page does not recompute the scan.

The estimates are descriptive. Species-specific assay coverage, sequencing sensitivity, donor differences, dissection and cell composition can all produce apparent trends. Symbol matching is not verified orthology, and the small number of species is not an independent phylogenetic sample. A high R is a hypothesis-generating screen, not proof of evolutionary change or conserved function. [Things to watch out for](caveats.md)
