# Metric reference

## Detection percentage

100 × nuclei with nonzero deposited counts / selected nuclei. Report the denominator and distinguish unavailable genes from observed zeros.

## Normalized expression

Per nucleus, log(1 + 10,000 × deposited gene count / source total counts). Means are averages of the log-transformed values, not log-transformed average counts. Source denominators can differ (HMBA uses its aligned-gene matrix). A mean across all nuclei includes zeros.

## Sample mean

Average sample detection percentages with equal weight per sample. Species discovery averages dataset means equally within species. A sample label is not necessarily an independent animal.

## Difference in detection

Target detection % minus reference detection %, in percentage points. A change from 10% to 20% is +10 pp, not +10%.

## Co-detection

Observed overlap = fraction of nuclei positive for both genes. Expected independent overlap is calculated within strata. Observed/expected is a descriptive ratio, not an odds ratio or a significance test. Conditional detection is the proportion of anchor-positive (or negative) nuclei positive for the candidate.

## Conservation and association

Minimum detection across groups, mean detection and range quantify consistency. Differential co-expression compares within-sample conditional detection differences across groups. None of these statistics corrects for all study effects or multiple comparisons.
