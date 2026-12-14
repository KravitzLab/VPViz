# Co-expression

![Illustrative overlapping populations](figures/coexpression.svg)

Select an anchor gene and one or more comparison genes. Observed co-detection is the percentage of selected nuclei with nonzero counts for both genes. Expected overlap under independent detection is computed within dataset/sample strata as the sum of A-positive × B-positive / N, divided by total nuclei.

## What the values mean

Observed / expected above one indicates excess co-detection relative to that marginal-detection baseline. Conditional detection P(B detected | A detected) and its reverse answer different questions. Undefined ratios are not zero.

## What it does not mean

Co-detection does not establish molecular interaction, regulation, protein expression or functional co-expression. Cell-type mixture, dropout, ambient RNA and doublets can affect results. For differential associations between species, see [Cross-species](cross.md).
