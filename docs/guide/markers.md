# Find markers

Which genes are more often detected in your selected cells than in the reference cells?

Choose a reference, ranking metric and minimum detection. The reference excludes the selected nuclei, respects sex/sample filters and can be restricted by broad population. Genes used in detection filters are excluded from candidates.

- **All genes:** one dataset and complete original annotated populations. Clear sex, sample and detection filters for this mode.
- **Custom list or panel:** use with more flexible slices.

Detection differences are in percentage points. Expression differences use log1p(CP10K) means including zeros. The table shows up to 100 hits; CSV includes all passing hits.

Rankings are not p-values. Genes used to define a cluster may rank highly by construction. Validate findings independently.
