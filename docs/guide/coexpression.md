# Co-expression

![Illustrative overlapping populations](figures/coexpression.svg)

Pick a gene and one or more genes to compare with it. Every selected dataset has its own scatter plot and statistics for each gene pair, with the number of eligible profiles shown. Axes are independently scaled to each dataset’s expression range; differences in expression units and assays can affect direct comparisons.

- **Observed:** percent of selected nuclei with both genes detected.
- **Expected:** overlap if detection were independent within each dataset/sample. See [formula](metrics.md).
- **Enrichment:** observed divided by expected. Above 1 means more overlap than expected; undefined ratios are not zero.
- **Conditional detection:** of nuclei with A detected, how many also have B? The reverse can differ.

Cell mixture, dropout, ambient RNA and doublets can affect overlap. Co-detection does not prove protein expression, regulation or molecular interaction.

[Compare associations across species](cross.md)

Each dataset's gene pair uses only its own selected profiles, and only when both genes are measured. A targeted assay that does not measure one gene is labeled **Not measured** and excluded from the scatter, co-detection percentage, expected overlap and conditional percentages. Missing measurement is not equivalent to zero detection. If no selected profiles measure both genes the result is unavailable. Other gene pairs can have different denominators.
