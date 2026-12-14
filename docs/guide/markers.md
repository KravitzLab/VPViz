# Find markers

Rank genes enriched in the selected nuclei relative to a non-overlapping reference. Reference selection can match broad population; sex and sample restrictions are carried into the reference. Gene detection filter symbols are excluded from candidates.

## Choose a search

All genes uses offline cluster-level summaries for one dataset and complete original annotated populations. Sex, sample or detection filters can require a candidate list instead. Custom gene lists and built-in marker panels allow more flexible selections. Use the minimum detection threshold and choose a ranking metric.

## Read the results

Detection difference is a percentage-point difference. Mean expression differences use log1p(CP10K) including zeros. The table displays up to 100 hits and CSV includes all hits passing the criteria. Rankings are descriptive effects, not adjusted p-values.

## Avoid circular conclusions

A marker used to define a population may rank highly by construction; a cluster selected for one gene is not independent evidence that this gene defines it. Compare against a relevant reference and verify candidates in independent data.
