# Separate UI and sequencing data deployment

## Phase 1 (no production changes)

Create public KravitzLab/VPViz-data, enable Pages using GitHub Actions, grant the GitHub integration access. Copy `tools/publish-data.yml` into the new repository as `.github/workflows/publish-data.yml`. It pins the previously validated VPViz pipeline revision 892a6a9f64bbf7dd3fb78f73a7ad0252a615fa5d, downloads and checks the original public GEO inputs, generates exact sparse counts and discovery summaries, and runs both real-data browser suites before publication. The site contains only data and attribution. No cross-repository write token is required. The new data URL will be https://kravitzlab.github.io/VPViz-data/data/.

## Phase 2 (only after successful publication)

Verify version.json, all three species manifests and QC files, and representative gene and discovery payloads from the public endpoint. Route every remote manifest, binary gene and discovery request in app.js through one configurable data base; retain relative data/ for local tests and explicit local-folder mode. Both sites have the same origin (kravitzlab.github.io), so no cross-origin permission is needed. Browser tests must exercise the external base and species switching, combined view, overlays, and genome discovery.

## Phase 3 (after verification)

Replace full-site automatic deployments with a small UI-only Pages artifact (index.html and app.js, plus any UI assets). Gate on syntax and lightweight browser smoke tests against the stable published data. Keep full scientific validation as a separate manual/data-change workflow without publishing over the UI-only site. Serialize Pages publications so a legacy job cannot overwrite a new UI release. Pin the compatible data version and fail closed if it is unavailable. Roll back by restoring the verified full-site workflow and relative data path.

Do not switch the live app or disable its existing deployment until the independent data endpoint has been verified. No change to the currently published UI is made by this preparation.
