# Glossary and FAQ

## Why is my gene missing?

Check spelling, case-insensitive suggestions and selected datasets. The combined list requires unambiguous shared symbols. Try a single dataset to distinguish a missing gene from absence of observed counts.

## Why do I see immune cells?

A tissue dissection contains multiple cell populations. Microglia and other immune or vascular cells can be genuine tissue constituents or reflect sampling/technical effects. See [scientific caveats](caveats.md).

## Why does a gene look different across studies?

Potential differences include cell composition, sex, age, dissection, sequencing depth and normalization. A species difference may be a study effect. Check independent datasets and matched populations.

## Why can't I run discovery?

Select at least two comparison groups for cross-species discovery. Whole-transcriptome marker discovery requires a single dataset and complete annotated populations. Clear incompatible sample, cluster or gene filters. If an optional host is unavailable, try its original study later.

## Glossary

- **snRNA-seq:** single-nucleus RNA sequencing; captures nuclear transcripts.
- **Nucleus:** one captured observation, not an animal.
- **UMI:** unique molecular identifier, used to count captured molecules.
- **Ambient RNA:** background transcripts from material outside the target nucleus.
- **Doublet:** two nuclei captured in one barcode.
- **Ortholog:** gene related by speciation; shared symbols alone are not proof.
- **Pseudoreplication:** treating nested measurements such as nuclei as independent animals.
- **pp:** percentage points.
- **VeP:** anatomical label used for ventral pallidum in the HMBA data.
