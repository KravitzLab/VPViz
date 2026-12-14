# Cross-species

![Illustrative sample comparison](figures/cross.svg)

Choose the gene or panel above the plot. Only highlighted dataset tiles participate. Small dots represent source sample labels; the diamond is their equal-weight mean detection percentage. Rat libraries are combined into one pooled observation. Sample labels are not necessarily independent animals.

## Enriched genes

Compare selected datasets or species. Rank candidate genes by target detection minus the mean of other groups, or target minus the strongest other group. Units are percentage points (pp). Species estimates weight datasets equally, then samples within datasets equally. These are descriptive rankings, not differential-expression tests.

## Conserved genes

Rank by minimum detection across groups, mean detection, or smallest detection range. Set a minimum detection threshold to avoid ranking universally undetected genes as conserved. Conserved detection is not proof of conserved function.

## Differential co-expression

Enter an anchor gene. For each eligible sample, calculate candidate detection in anchor-positive minus anchor-negative nuclei, in percentage points. At least five anchor-positive and five anchor-negative nuclei per eligible sample are required. Compare these associations across selected datasets or species. Reported conditional detection and observed/expected overlap help interpret the association. Anchor-dependent filters can make the comparison impossible.

## Scope and limitations

Discovery scans built-in panels or custom lists of up to 300 candidate genes. It is not a genome-wide cross-species scan or pathway enrichment test. Missing/ambiguous symbols are excluded. Select at least two comparison groups and use compatible slices. Species and study effects, dissection and sequencing sensitivity may be confounded. [Scientific caveats](caveats.md)
