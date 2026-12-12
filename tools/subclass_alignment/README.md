# Reproduce VPViz shared neuronal families

This directory contains the pinned scientific display crosswalk and the code for the separate per-nucleus reference-transfer analysis. The scientific interpretation, family boundaries and deliberately unresolved relationships are described in [the methods document](../../docs/subclass-alignment.md).

The small display crosswalk can be rebuilt offline. Repeating the expression-based transfers additionally requires the exact source count cohorts, official reference statistics and a pinned mapper environment. No source labels, counts or embeddings are overwritten by either workflow.

## Offline display-crosswalk check

From the repository root:

```bash
python3 tools/subclass_alignment/build_family_crosswalk.py --check
```

This command uses only the Python standard library. It verifies the stored and uncompressed input SHA-256 checksums, reads the cached cell values from the published spreadsheet without executing spreadsheet content, reconstructs the current HMBA hierarchy from three official metadata CSVs, and reproduces these two committed files byte for byte:

- `assets/cell-subclasses.js`
- `tools/subclass_alignment/family-crosswalk.csv`

To inspect regenerated intermediate tables without replacing the committed module, run the generator without options. Output goes to the ignored `work/crosswalk/` directory. To deliberately rebuild the committed module and CSV after a reviewed scientific or implementation change, use `--install`. The JavaScript template is `cell-subclasses.template.js`; edit the template rather than the generated asset.

### Pinned crosswalk inputs

`inputs/manifest.json` gives the source URL, byte length, stored checksum and original checksum of every retained input. The inputs occupy about 166 KiB and include:

- The original preprint Table S3.1 workbook, `PMC12724601.1/media-10.xlsx`, sheet `MWB_Consensus_homology`.
- The current HMBA taxonomy's cluster, term and membership tables from release `20261031`.
- The WMB `20231215` cluster hierarchy and fine-cluster transmitter table.

The bridge is explicitly pinned to the open preprint spreadsheet. The final article calls the corresponding resource Table S12, but the final spreadsheet was not retrieved and is not claimed to be identical. Stable Group accessions join the preprint relationships to current names. The final article is identified by URL and retrieved-text checksum; its full text is not redistributed.

The generated registry contains 26 neuronal families, 61 HMBA Groups, 453 current human and 388 current macaque reference clusters, and the WMB hierarchy needed to validate exact target ancestry and transmitter boundaries. Original nonneuronal and immature-neuron broad classes are retained. A valid reference identity outside a reviewed unique bridge stays unaligned.

## Repeating the expression-based transfers

### Environment and external inputs

The original analysis used Python 3.12.16 and `cell_type_mapper` 1.7.5 at commit `5c4998810ea64b98f0bb45834508e8d8a53e0ab2`. `pipeline/pins/mapper-requirements.lock.txt` records the resolved environment, including Git dependencies and `setuptools` 80.10.2. Node.js is also needed for the exact browser-classifier checks during assessment.

For example, from the repository root:

```bash
python3.12 -m venv tools/subclass_alignment/work/mapper-venv
tools/subclass_alignment/work/mapper-venv/bin/python -m pip install -r tools/subclass_alignment/pipeline/pins/mapper-requirements.lock.txt
export VPVIZ_ALIGNMENT_WORKDIR="$PWD/tools/subclass_alignment/work"
export VPVIZ_ALIGNMENT_MAPPER_PYTHON="$VPVIZ_ALIGNMENT_WORKDIR/mapper-venv/bin/python"
```

Every Python command below should use that interpreter. The runner verifies its installed mapper version before starting. It does not modify the mapper algorithm. These task-specific environment variables can select existing inputs instead of copying them:

| Variable | Default | Purpose |
|---|---|---|
| `VPVIZ_ALIGNMENT_WORKDIR` | `tools/subclass_alignment/work` | Derived features, queries, model files and results |
| `VPVIZ_ALIGNMENT_MANIFEST_DIR` | `$VPVIZ_ALIGNMENT_WORKDIR/manifests` | Exact source `<dataset>/index.json` files |
| `VPVIZ_ALIGNMENT_RAT_NATIVE_PATH` | `$VPVIZ_ALIGNMENT_WORKDIR/native/rat-annotated-native-counts.h5ad` | Exact prepared rat native-count cohort |
| `VPVIZ_ALIGNMENT_MAPPER_PYTHON` | The current Python executable | Interpreter used to launch the mapper |

`pipeline/pins/resource-manifest.json` pins source-manifest hashes, ordered-barcode hashes, native bundle digests, marker files, gene annotations, orthology snapshot and all reference model URLs/hashes. Input downloads fail on checksum differences rather than silently adopting a changed cohort or reference.

```bash
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/fetch_inputs.py --models --native-bundles --rat-native
```

The three official model files total about 2.6 GB. The three Yang/Fang native count bundles total about 790 MB. Their retained GitHub Actions artifact IDs come from `KravitzLab/VPViz-data` run `48793500243`, commit `29556a45fa6b3201e761f4138ab40c8c3402ae37`; fetching them requires authenticated `gh` access. If those artifacts expire, an archived byte-identical copy is required for this pinned analysis. The fetcher does not recreate or substitute a different cohort automatically.

The native rat H5AD must be supplied separately, or reproduced from the VPViz-Ottenheimer processing workflow. Its expected SHA-256 is `71b64e88379bc83028bce9fecccce64f4836a824e40340861505167eb97891ac`. The public sequencing source is [GSE262729](https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE262729). Public availability of raw sequencing data does not by itself identify the exact previously selected VPViz cohort. The query builder checks every barcode, feature identifier and full-library count total before using this file.

Use `fetch_inputs.py --check` with the same selection flags to verify existing inputs without downloading. Running without `--models` or `--native-bundles` downloads only the annotation resources and six exact source manifests. No large models or count matrices are committed here.

### Feature construction and count-denominator audit

```bash
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/build_family_crosswalk.py --output-dir "$VPVIZ_ALIGNMENT_WORKDIR/crosswalk"
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/audit_native_totals.py
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/extract_orthologs.py
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/marker_feasibility.py
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/make_native_marker_features.py
```

The orthology source is the Allen GeneOrthology frozen NCBI snapshot `20231113`, commit `05300f8dd1fdbe38db56d318337c682437227974`. The join rejects ambiguous identifiers, duplicate source symbols and multiple native features mapping to one human GeneID. It does not uppercase symbols, infer aliases, aggregate many-to-one genes or replace missing genes with zero. This supplies gene correspondence for cross-species queries; it does not establish cell-type homology.

Yang/Fang mouse uses a same-species exact-symbol-to-official-WMB-identifier join, retaining 6,452 reference markers. The source symbols and target identifiers must each be unique. This native route avoids discarding mouse markers solely because they lack a human ortholog. The macaque reference uses official `NCBIGene:` identifiers; rat and nonhuman-primate cross-reference queries use the ambiguity-rejected orthology join.

`audit_native_totals.py` reconstructs every Yang/Fang library total from every native gene vector. Query construction then keeps only the present reference-marker columns but normalizes them using the **full original library count**, including genes excluded from the query:

```text
log2(1 + 1,000,000 * native_gene_count / full_native_library_UMIs)
```

The query is float32 CSR. Passing it to the mapper with `normalization='log2CPM'` avoids rounding expression or renormalizing a marker-only library. Original VPViz expression remains separate.

### Final analysis routes

| Source | Primary route | Additional requirement |
|---|---|---|
| Yang/Fang mouse | WMB, `native-ids` variant | Same-species reference; class/subclass support |
| Yang/Fang macaque | HMBA macaque | WMB `neuronal` validation variant; same family on both routes |
| Yang/Fang baboon | HMBA macaque | Full WMB validation route; same family on both routes |
| Ottenheimer rat | WMB | Verified gene orthology and native counts |
| HMBA human | Existing current native annotation | Exact accession/hierarchy join; no remapping |
| Ottenheimer mouse | Existing independently regenerated WMB annotation | Exact join and inherited class/subclass bootstrap gate; no new mapping job |

Create each primary and secondary query:

```bash
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/prepare_mapping_query.py mouse WMB_MOUSE --variant native-ids
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/prepare_mapping_query.py macaque HMBA_MACAQUE
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/prepare_mapping_query.py macaque WMB_MOUSE
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/prepare_neuronal_validation.py macaque
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/prepare_mapping_query.py baboon HMBA_MACAQUE
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/prepare_mapping_query.py baboon WMB_MOUSE
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/prepare_mapping_query.py ottenheimer_rat WMB_MOUSE
```

The macaque validation subset contains all 13,696 originally annotated source neurons, selected by the reviewed broad classifier and original source order. Nonneuronal cells retain their shared class and need no finer transfer. This subset was the completed retry after an interrupted all-cell macaque WMB run. Use the recorded subset and variant to reproduce its chunk composition and random-number sequence; do not substitute a different cell selection.

Run the six completed reference routes:

```bash
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/run_reference_mapping.py mouse WMB_MOUSE full --variant native-ids
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/run_reference_mapping.py macaque HMBA_MACAQUE full
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/run_reference_mapping.py macaque WMB_MOUSE full --variant neuronal
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/run_reference_mapping.py baboon HMBA_MACAQUE full
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/run_reference_mapping.py baboon WMB_MOUSE full
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/run_reference_mapping.py ottenheimer_rat WMB_MOUSE full
```

The fixed settings are 100 bootstrap iterations, bootstrap factor 0.5, random seed 11235813, chunk size 500, two processes and five recorded runners-up. WMB supertype is dropped from traversal and backfilled; HMBA uses its full hierarchy. Query and raw-result hashes are recorded. HDF5 byte-level metadata and machine-dependent numerical libraries can affect file hashes or numerical results on another platform; the exact source identities, parameters, resolved environment and semantic outputs should also be checked.

The query preparer writes a deterministic, cluster-stratified 1,000-cell pilot alongside each full query. `run_reference_mapping.py ... pilot` runs that pilot. The earlier mouse-to-HMBA-human pilot informed route selection; it is not a published primary route and is not required to reproduce the released assignments.

### Assessment, acceptance and browser sidecars

Summarize and assess the six raw routes with the frozen display module:

```bash
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/summarize_mapping.py mouse WMB_MOUSE full --variant native-ids
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/summarize_mapping.py macaque HMBA_MACAQUE full
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/summarize_mapping.py macaque WMB_MOUSE full --variant neuronal
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/summarize_mapping.py baboon HMBA_MACAQUE full
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/summarize_mapping.py baboon WMB_MOUSE full
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/summarize_mapping.py ottenheimer_rat WMB_MOUSE full
```

Each command invokes `assess_reference_labels.cjs` to validate exact names and ancestry against the classifier, and records that module's checksum. Raw predicted identity remains separate from acceptance. A candidate can remain visible as a prediction while the displayed cell stays in its unaligned broad row.

Pack the four sources that require new transfers:

```bash
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/pack_validated_sidecars.py mouse
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/pack_validated_sidecars.py macaque
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/pack_validated_sidecars.py baboon
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/pack_validated_sidecars.py ottenheimer_rat
```

Acceptance requires exact target accession/name/ancestry, a unique reviewed family, agreement of source broad class, reference fine-cluster transmitter and family broad class, and bootstrap support of at least 0.80 at the family evidence node and every ancestor above it. Macaque and baboon must independently pass these gates against both reference taxonomies and identify the same family for the same nucleus. Both routes use the same counts; agreement is a robustness check, not independent biological replication.

Bootstrap fractions and their products are not calibrated posterior probabilities. Correlations are retained; missing, nonfinite or nonpositive evidence-node correlation blocks publication for review, and no universal positive correlation cutoff is inferred. Cells outside the reference crosswalk, contradictory predictions and weakly supported assignments remain unaligned. Nonneuronal cells and immature neurons retain their reviewed shared classes.

The browser joins each sidecar by exact source manifest SHA-256, nucleus count and ordered-barcode SHA-256. Packets include a label registry, per-cell registry indices, support arrays, separate acceptance/reason codes and model/query provenance. Source labels, original embedding and source cell order remain intact. The loader validates the association before presenting aligned results.

Outputs are written under `$VPVIZ_ALIGNMENT_WORKDIR/final-sidecars/`. Each source has a compressed browser packet, a separate per-cell validation-mask packet and a public provenance/count report. Macaque and baboon also have compressed secondary-reference prediction packets with unrounded support, full hierarchy labels and explicit original source indices. The secondary packets preserve the evidence used for paired decisions; they are not accepted browser assignments. Primary and secondary family-minimum support arrays retain the exact statistic used by the gate, including weak ancestors above an otherwise confident fine node.

### Independent verification

```bash
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/audit_family_module.py
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/validate_final_sidecars.py mouse macaque baboon ottenheimer_rat
"$VPVIZ_ALIGNMENT_MAPPER_PYTHON" tools/subclass_alignment/pipeline/build_release_expected_counts.py
```

The native audit independently recomputes expected classes and families from source annotations and the published reference tables, then compares them with the actual classifier. The final-packet validator independently reads every raw mapper result, reconstructs the coarsest family evidence node, checks all ancestor votes, resolves fine-cluster transmitter boundaries and recomputes the acceptance and first-failed-reason decision for every nucleus. It checks native ID order, label-registry identities, numerical support, family minima, masks and secondary prediction packets against the raw results. The helper `validation_reference.py` contains the unchanged independent broad-class rules and reads the pinned metadata; it does not call the JavaScript classifier to derive expected decisions.

`build_release_expected_counts.py` combines those reports into `work/evidence/release_expected_counts.json`, including source and packet digests and separate family, retained-class and unaligned counts. The application's `tests/subclass-release.cjs` is a distinct integration check: it loads the actual release sidecars with the UI loader and verifies all six sources against these independently derived expectations. Reproducing a computational decision does not establish the biological validity of a fine-type homology claim.

`pipeline/source-script-snapshots.json` records the original analysis script and packaged script hashes and the portability changes. The package changes file locations and reference-metadata loading; it preserves the mapping, normalization, family and acceptance algorithms. No mapping jobs run as part of the offline `--check` command or the ordinary UI build.

The Ottenheimer annotations remain independently regenerated transfers. The authors' original `mmc.csv` and final exclusions were unavailable; the displayed cohorts are the previously staged count/mitochondrial candidates. The original/shared views preserve these limitations, and the finer mode does not convert them into author-provided annotations.
