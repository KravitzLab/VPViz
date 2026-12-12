# v0.9.0 subclass-alignment release checkpoint

## Release status

Scientific processing and the independent audit completed successfully for all 235,004 nuclei. Publication was interrupted when the execution workspace disconnected during the annotation-file upload. This branch is a checkpoint; it is **not a complete deployable release** until the files below have been attached and the final CI/deployment checks have passed. Main remains at v0.8.1, commit 545193e162c51e360d237bdada81faad8b03f6f4.

The finalized application, classifier, immutable annotation loader, CSV evidence fields, browser regression tests, and release-integrity test are preserved in this branch. The final workflow intentionally requires the annotation baseline and reproducibility package; those dependencies must be uploaded before running it.

## Final audited coverage

| Dataset | Shared neuronal family | Retained broad class | Unaligned neuron | Total |
|---|---:|---:|---:|---:|
| Yang/Fang mouse | 16,104 | 13,260 | 8,766 | 38,130 |
| Yang/Fang macaque | 4,707 | 35,846 | 8,989 | 49,542 |
| Yang/Fang baboon | 3,268 | 41,431 | 13,025 | 57,724 |
| HMBA human | 10,092 | 14,896 | 467 | 25,455 |
| Ottenheimer mouse | 14,171 | 16,052 | 8,748 | 38,971 |
| Ottenheimer rat | 4,995 | 15,214 | 4,973 | 25,182 |
| Total | 53,337 | 136,699 | 44,968 | 235,004 |

The family total comprises 29,074 newly supported reference assignments, 10,092 native human published annotations connected by the curated crosswalk, and 14,171 inherited regenerated Ottenheimer mouse annotations passing the support gate. Immature neurons retain their broad class.

## Scientific interpretation

The 26 shared neuronal families are usually at WMB subclass resolution. They include D1 and D2 SPNs, eccentric/CHST9, SST/CHODL, LHX8, SOX6/MEIS2, cholinergic, SKOR1, and other reviewed families. A shared family is not proof of one-to-one fine-type or evolutionary homology.

New transfers require exact reference IDs, names and ancestry; a unique reviewed family; agreement among the original broad class, reference fine-cluster transmitter and family; and bootstrap support >=0.80 at the family evidence node and every ancestor. Macaque and baboon additionally require agreement between independently gated HMBA-macaque and WMB-mouse predictions. This supports only 34.4% of macaque and 20.1% of baboon mature neurons; uncertainty remains explicit.

Mouse uses native identifiers against WMB. Rat uses verified orthology against WMB. Native human annotations remain distinguishable from regenerated and newly transferred labels. The original labels, expression counts, denominators and embeddings remain intact. Plotted cross-dataset gene symbols still have the existing unverified-orthology limitation; mapping orthology does not change plotted expression denominators.

The crosswalk is derived from the accessible preprint Table S3.1 and current official reference accessions. The final Cell Table S12 was identified but not downloaded, so exact table equivalence is not claimed.

Primary sources:
- https://pmc.ncbi.nlm.nih.gov/articles/PMC12724601/
- https://pmc.ncbi.nlm.nih.gov/articles/PMC13786409/
- https://alleninstitute.github.io/abc_atlas_access/descriptions/HMBA-BG-taxonomy.html
- https://pmc.ncbi.nlm.nih.gov/articles/PMC11633743/

## Verified checkpoints

- Frozen classifier SHA256: d53321e35693b6fcd60cf6ac1b641bad2186481dfa740e490d0b8b24afa6039e.
- All four final transfer packets and both preserved secondary prediction packets passed independent raw-result audits with zero ID, label, support, decision, reason or gate-mask discrepancies.
- Actual loader/classifier counts matched the independently derived counts for every source and all 235,004 nuclei.
- Original source annotations, totals and genes were verified unchanged.
- Preflight commit 5741da6cc3ad8512b31fadd24f50da1017cf071f passed the existing and new browser suites in Chromium and Firefox (Actions run 48934618781). Final packaging/minimum-support additions still require the final workflow.
- Local loader identity/immutability checks and offline crosswalk reconstruction passed after the final additions.
- The portable raw-result validators reproduced all four final reports byte-for-byte. The native report differed only in a documented crosswalk provenance hash.

## Files to recover from the existing workspace

Workspace: /workspace/scratch/39991be25aeb

1. Copy all files from fine-alignment-work/pipeline/final-sidecars/ into annotations/subclasses/. The completed mirror already contains these copies in vpviz-ui/annotations/subclasses/.
2. Copy fine-alignment-work/evidence/release_expected_counts.json to annotations/subclasses/release.json after confirming its schema matches tests/subclass-release.cjs.
3. Preserve the detailed independent reports and fine-alignment-work/evidence/release_independent_vs_ui_validation.json.
4. Upload the finished vpviz-ui/tools/subclass_alignment/ package, excluding work/ and __pycache__. It contains 34 files, 367,725 bytes.
5. The full docs/subclass-alignment.md and tools/subclass_alignment/README.md were recovered exactly from prior tool content and are now preserved on this branch. The remaining 33 reproducibility-package files still need to be recovered from the original workspace.
6. Run python3 tools/subclass_alignment/build_family_crosswalk.py --check and the actual release-integrity test; run final CI in both browsers; then fast-forward main with an expected-SHA lease, verify deployment, and check the live interface.

### Final packet SHA256 values

| File | SHA256 |
|---|---|
| mouse.json.gz | efd0a0330abeb79792800a44fcd5e34ebc51fd0bbb2fb7b873a23d6722a9b5b3 |
| macaque.json.gz | c77a1d87c7f2f2bd0110d433417ea46fbabaa2f8c7198f09f72348b35c6dd4d1 |
| baboon.json.gz | bccc070879ab555fc0c71639013a95bce51dbf428c9d09d093e3dbcc6550b8a1 |
| ottenheimer_rat.json.gz | 2964e32032b6fc3fcb11c9a0d5d00cc796fd80a8d1d1cb3353ef573781af3bc8 |

The four browser packets total 4,049,196 compressed bytes. Additional files preserve primary/secondary hierarchy minima, eight-gate masks, per-source-cluster reasons, sanitized provenance, and the complete secondary predictions. Macaque secondary predictions cover all 13,696 original neuronal IDs with explicit source indices; baboon secondary predictions cover all 57,724 IDs.

The independent expected-count baseline SHA256 is 10cda7f9619d1001623832bbb9b8c9e15bf8179a782c3d20c40753ee0bc45101. Its original path is fine-alignment-work/evidence/release_expected_counts.json. The UI comparison report is fine-alignment-work/ui-release-counts.json.

No mapping jobs remain. Recover and attach the completed files before considering any rerun.

## Recovery update

The direct file-transfer fallback also returned 409 environment_offline. No annotation file was saved by that attempt. The two recovered documentation files were read back and checked byte-for-byte: methods 18,710 bytes; reproduction README 17,925 bytes. Their preservation does not replace the still-required annotation uploads or final CI.
