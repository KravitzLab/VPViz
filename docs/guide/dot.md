# Dot plot

![Illustrative dot plot](figures/dot.svg)

Rows are cell populations; columns are genes.

- **Size:** percent of nuclei with detected RNA.
- **Color:** mean normalized expression, including zeros.

Choose a marker panel or type a comma-separated list of genes. Comparison plots start with shared color scales.

A small, dark dot can mean high expression in a few nuclei. A big, light dot can mean low expression in many nuclei. Detection depends on capture depth. Missing genes are not zeros, and marker panels do not prove cell identity.

Drag either endpoint of the mean-expression color bar (or click the track) to adjust that dataset's display. Each plot starts with the common full range; reset restores it. Dot area, detection percentages, underlying expression and CSV values are unchanged. Compare colors across datasets only when their displayed limits match.
