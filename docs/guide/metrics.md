# Metric reference

## Detection (%)

100 × nuclei with a nonzero deposited count / selected nuclei.

## Normalized expression

Per nucleus: log(1 + 10,000 × gene count / source total counts). Means average the log-transformed values, including zeros. HMBA uses aligned-gene totals, so denominators may differ across studies.

## Sample mean

Average of sample detection percentages, with equal weight per sample. Species discovery averages dataset means equally. Sample labels are not necessarily independent animals.

## Difference (pp)

Target detection % minus reference detection %. A change from 10% to 20% is +10 percentage points.

## Co-detection

Observed % = 100 × nuclei with both detected / total selected nuclei.

Expected % = 100 × sum of (A-positive × B-positive / N) within dataset/sample strata / total selected nuclei.

Enrichment = observed / expected. It is not an odds ratio or a p-value. Conditional detection = percentage of anchor-positive (or negative) nuclei with the candidate detected.

## Conservation and association

Conservation: minimum, mean or range of detection across groups. Differential co-expression: compare sample-averaged conditional detection differences across groups. None of these adjusts for all study effects or multiple comparisons.
