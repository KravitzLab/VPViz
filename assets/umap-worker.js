'use strict';
// UMAP-JS 1.4.0 is vendored so fitting never depends on a third-party CDN.
importScripts('vendor/umap-js-1.4.0.min.js');

const digest = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), x => x.toString(16).padStart(2, '0')).join('');
const validHash = x => typeof x === 'string' && /^[a-f0-9]{64}$/.test(x);
function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = Math.imul(state ^ state >>> 15, 1 | state);
    t ^= t + Math.imul(t ^ t >>> 7, 61 | t);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
async function request(url) {
  const response = await fetch(url, {signal: AbortSignal.timeout(60000)});
  if (!response.ok) throw Error(response.status === 404 ? 'UMAP features are not available for this dataset yet.' : 'UMAP feature request failed (HTTP ' + response.status + ').');
  return response;
}
async function loadFeatures(job) {
  if (!Number.isInteger(job.nCells) || job.nCells < 3 || !validHash(job.cellIdsHash) || !validHash(job.sourceManifestHash)) throw Error('Invalid UMAP source identity.');
  const meta = await (await request(job.featureURL)).json();
  if (meta.schema !== 1 || meta.dataset_id !== job.datasetId || meta.n_cells !== job.nCells || meta.dtype !== 'float32-le' ||
      !Number.isInteger(meta.n_components) || meta.n_components < 2 || meta.n_components > 256 || meta.file !== 'pca.f32.gz' ||
      !validHash(meta.sha256) || meta.cell_ids_sha256 !== job.cellIdsHash || meta.source_manifest_sha256 !== job.sourceManifestHash) {
    throw Error('UMAP features do not match this dataset and cell order.');
  }
  const compressed = await (await request(new URL(meta.file, job.featureURL))).arrayBuffer();
  const bytes = await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  if (bytes.byteLength !== meta.n_cells * meta.n_components * 4 || await digest(bytes) !== meta.sha256) throw Error('UMAP feature file failed validation.');
  const view = new DataView(bytes), rows = [], width = meta.n_components;
  let previous = -1, varied = false;
  for (let offset = 0; offset < bytes.byteLength; offset += 4) {
    if (!Number.isFinite(view.getFloat32(offset, true))) throw Error('UMAP features contain a non-finite value.');
  }
  for (const id of job.indices) {
    if (!Number.isInteger(id) || id <= previous || id >= meta.n_cells) throw Error('Invalid selected nucleus indices.');
    previous = id;
    const row = Array.from({length: width}, (_, j) => view.getFloat32((id * width + j) * 4, true));
    if (rows.length && row.some((x, j) => x !== rows[0][j])) varied = true;
    rows.push(row);
  }
  if (rows.length < 3) throw Error('Select at least three nuclei to recompute UMAP.');
  if (!varied) throw Error('The selected nuclei have no variation in the expression features.');
  return {meta, rows};
}
self.onmessage = async event => {
  try {
    const job = event.data;
    postMessage({type: 'progress', stage: 'Loading expression features', progress: 0});
    const {meta, rows} = await loadFeatures(job);
    const nNeighbors = Math.min(30, rows.length - 1), nEpochs = job.quality === 'fast' ? 200 : job.quality === 'full' ? 500 : rows.length > 10000 ? 200 : 500;
    postMessage({type: 'progress', stage: 'Finding neighbors', progress: 0});
    const model = new UMAP.UMAP({nComponents: 2, nNeighbors, minDist: 0.3, nEpochs, random: seededRandom(42)});
    const epochs = model.initializeFit(rows);
    const optimizationStarted = performance.now();
    for (let i = 0; i < epochs; i++) {
      model.step();
      if (i % 10 === 0 || i === epochs - 1) postMessage({type: 'progress', stage: 'Optimizing UMAP', progress: (i + 1) / epochs, elapsedMs: performance.now() - optimizationStarted});
    }
    const embedding = model.getEmbedding();
    if (embedding.length !== rows.length || embedding.some(row => row.length !== 2 || row.some(x => !Number.isFinite(x)))) throw Error('UMAP did not produce valid coordinates.');
    const coordinates = new Float32Array(embedding.length * 2);
    embedding.forEach((row, i) => {coordinates[2 * i] = row[0]; coordinates[2 * i + 1] = row[1];});
    postMessage({type: 'complete', coordinates, details: {nComponents: meta.n_components, featureGenes: meta.feature_genes, normalization: meta.normalization, nNeighbors, minDist: 0.3, nEpochs: epochs, seed: 42}}, [coordinates.buffer]);
  } catch (error) {
    postMessage({type: 'error', message: error.name === 'TimeoutError' ? 'UMAP feature request timed out. Try again.' : error.message || 'Unable to recompute UMAP.'});
  }
};
