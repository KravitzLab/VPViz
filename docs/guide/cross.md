# Cross-species

![Illustrative sample comparison](figures/cross.svg)

Pick a gene or panel above the plot. Panels show every gene separately on a 0–100% detection scale. Unmeasured genes are marked “Not measured,” not zero. Only selected animal tiles are included. Small dots are samples; diamonds are their equal-weight means. Rat libraries count as one pooled sample.

## Enriched genes

Find genes with higher detection in your target dataset or species than the average of the others (or the strongest other group). Differences are in percentage points (pp).

## Conserved genes

Find genes detected across groups. Rank by minimum detection, mean detection or smallest range. Set a minimum detection threshold to skip universally undetected genes.

## Differential co-expression

Pick an anchor gene, e.g. Drd2. Compare how much more often another gene is detected in anchor-positive versus anchor-negative nuclei. Each sample needs at least five nuclei in each category. Avoid filtering on the anchor itself.

## Limits

Choose at least two groups. Scan a panel or up to 300 candidate genes, not the whole genome. For discovery rankings, missing or ambiguous symbols are excluded. Species means weight datasets equally; datasets weight samples equally.

These rankings are not significance tests or pathway enrichment. Conserved detection does not prove conserved function. [Things to watch out for](caveats.md)
