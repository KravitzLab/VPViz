# Reactome v99 human pathway gene sets
Source: Reactome release 99, published December 2026, [official gene-set archive](https://reactome.org/download/99/ReactomePathways.gmt.zip).
Credit: Reactome Knowledgebase, OICR, NYU Grossman School of Medicine, EMBL-EBI and OHSU; [download and license](https://reactome.org/download-data), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (attribution provided; see Reactome's detailed terms for annotation-file CC0).
Modification: the original GMT file was losslessly recompressed from ZIP to gzip for browser decompression. Pathway gene symbols are matched case-insensitively, and duplicate symbols within each set are removed at runtime. No gene symbols were otherwise modified. Human pathway names and membership do not imply that mechanisms are conserved or active in the selected species.

Upstream ZIP SHA-256: 417d34232f689fbfcd9c6f292eaf4acc6d4b3c94da1151652fbb33a4024f4c36
Bundled gzip SHA-256: f7a1abc4456297c1659cdc76fbe7c174f694038a6a8329204bafb7d92d469d71

The pathway popup uses live Reactome Content Service SBGN layout and participant metadata (GET requests using only the public Reactome pathway ID). VPViz redraws the curated glyphs and connections with simplified straight arcs, and overlays locally calculated Pearson correlations, matching reference gene symbols to the bundled v99 membership. The current Reactome diagram may differ from the v99 snapshot. No correlation values are transmitted; unavailable diagrams fall back to a gene membership map.
