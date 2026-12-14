// Self-contained integration coverage: real Web Workers and the vendored UMAP
// implementation, with synthetic expression PCs independent of source x/y.
const {chromium, firefox} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const {createHash} = require('node:crypto'), {gzipSync} = require('node:zlib');
const root = path.resolve(__dirname, '..'), sha = bytes => createHash('sha256').update(bytes).digest('hex');
const datasets = new Map(), requests = [];
let delayFeatures = 0, delayGenes = 0, corrupt = '';
for (const [species, shift] of [['mouse', 0], ['macaque', 2], ['baboon', 4]]) {
  const cells = Array.from({length: 182}, (_, i) => ({id: species + '-' + i, cluster: i < 90 ? 'A' : i < 180 ? 'B' : 'Rare', celltype: 'Neuronal', neuronal_celltype: 'GABA', sex: i % 2 ? 'male' : 'female', sample: i < 91 ? 'one' : 'two', x: i % 13, y: Math.floor(i / 13)}));
  const d = {species, encoding: 'u16-gzip', genes: ['Drd1', 'Drd2', 'Gad2', 'Slc17a6'], units: 'log1p(CP10K)', embedding: 'Original fixture coordinates', totals: cells.map(() => 20), cells};
  const raw = Buffer.from(JSON.stringify(d)), pcs = Buffer.alloc(cells.length * 5 * 4);
  cells.forEach((cell, i) => {
    const group = i < 90 ? 0 : 1;
    const row = [group * 5 + Math.sin(i * 1.3), Math.cos(i * .37) + shift, Math.sin(i / 10) * 2, i / 100, (i % 7) / 3];
    row.forEach((x, j) => pcs.writeFloatLE(x, (i * 5 + j) * 4));
  });
  const feature = {schema: 1, dataset_id: species, n_cells: cells.length, n_components: 5, dtype: 'float32-le', file: 'pca.f32.gz', sha256: sha(pcs), cell_ids_sha256: sha(JSON.stringify(cells.map(c => c.id))), source_manifest_sha256: sha(raw), normalization: 'log1p(CP10K)', feature_genes: 2000};
  const genes = d.genes.map((_, j) => {
    const ids = cells.map((_, i) => i).filter(i => j === 2 || i % (j + 2) === 0), b = Buffer.alloc(ids.length * 4);
    ids.forEach((i, k) => {b.writeUInt16LE(i, 2 * k); b.writeUInt16LE(2 + j, 2 * (ids.length + k));});
    return gzipSync(b);
  });
  datasets.set(species, {d, raw, pcs: gzipSync(pcs), feature, genes});
}
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost'), match = url.pathname.match(/^\/(?:data|features)\/([^/]+)\/(.+)$/);
  requests.push(url.pathname);
  if (url.pathname === '/data/version.json') {res.writeHead(404).end(); return;}
  if (match) {
    const item = datasets.get(match[1]), file = match[2];
    if (!item) {res.writeHead(404).end(); return;}
    if (file === 'index.json') {res.setHeader('Content-Type', 'application/json'); res.end(item.raw); return;}
    if (file.startsWith('umap/') && delayFeatures) await new Promise(resolve => setTimeout(resolve, delayFeatures));
    if (file === 'umap/index.json') {
      const m = {...item.feature};
      if (corrupt === 'order') m.cell_ids_sha256 = '0'.repeat(64);
      if (corrupt === 'source') m.source_manifest_sha256 = '0'.repeat(64);
      if (corrupt === 'checksum') m.sha256 = '0'.repeat(64);
      res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(m)); return;
    }
    if (file === 'umap/pca.f32.gz') {res.setHeader('Content-Type', 'application/octet-stream'); res.end(item.pcs); return;}
    const gene = file.match(/^genes\/(\d+)\.bin\.gz$/);
    if (gene && item.genes[+gene[1]]) {if (delayGenes) await new Promise(resolve => setTimeout(resolve, delayGenes));res.setHeader('Content-Type', 'application/octet-stream'); res.end(item.genes[+gene[1]]); return;}
    res.writeHead(404).end(); return;
  }
  const relative = url.pathname === '/' ? 'index.html' : url.pathname.slice(1), full = path.resolve(root, relative);
  if (!full.startsWith(root + path.sep) || !fs.existsSync(full) || !fs.statSync(full).isFile()) {res.writeHead(404).end(); return;}
  const ext = path.extname(full);res.setHeader('Content-Type', ext === '.html' ? 'text/html' : ext === '.js' ? 'application/javascript' : ext === '.png' ? 'image/png' : 'text/plain');
  let bytes = fs.readFileSync(full);
  if (ext === '.html') {
    let html = bytes.toString();
    html = /<meta name="vpviz-umap-root"/.test(html) ? html.replace(/<meta name="vpviz-umap-root"[^>]*>/, '<meta name="vpviz-umap-root" content="features/">') : html.replace('<meta name="vpviz-data-root"', '<meta name="vpviz-umap-root" content="features/"><meta name="vpviz-data-root"');
    bytes = Buffer.from(html);
  }
  res.end(bytes);
});
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
async function nodeWorkerTests(url) {
  const {Worker} = require('node:worker_threads');
  const item = datasets.get('mouse');
  const job = {datasetId: 'mouse', nCells: item.d.cells.length, indices: Array.from({length: 90}, (_, i) => i), cellIdsHash: item.feature.cell_ids_sha256, sourceManifestHash: item.feature.source_manifest_sha256, featureURL: url + '/features/mouse/umap/index.json'};
  function fit(input = job) {
    return new Promise((resolve, reject) => {
      const worker = new Worker(path.join(__dirname, 'umap-worker-node.cjs'), {workerData: {root}});
      worker.on('error', reject);
      worker.on('message', value => {
        if (value.type === 'complete' || value.type === 'error') {worker.terminate();resolve(value);}
      });
      worker.postMessage(input);
    });
  }
  const a = await fit();
  assert.equal(a.type, 'complete', a.message);
  assert.equal(a.coordinates.length, 180);
  assert(Array.from(a.coordinates).every(Number.isFinite));
  assert.equal(a.details.nComponents, 5);
  assert.equal(a.details.nNeighbors, 30);
  assert.equal(a.details.seed, 42);
  assert.deepEqual((await fit()).coordinates, a.coordinates, 'same expression rows and seed produce identical coordinates');
  assert.equal((await fit({...job, indices: [0, 1]})).type, 'error');
  assert.equal((await fit({...job, indices: [0, 1, 1]})).type, 'error');
  assert.equal((await fit({...job, indices: [0, 1, 182]})).type, 'error');
  const tiny = await fit({...job, indices: [0, 1, 2]});
  assert.equal(tiny.type, 'complete', tiny.message);
  assert.equal(tiny.details.nNeighbors, 2);
  assert.equal(tiny.coordinates.length, 6);
  for (const kind of ['order', 'source', 'checksum']) {
    corrupt = kind;const failure = await fit();
    assert.equal(failure.type, 'error');
    assert.match(failure.message, /do not match|failed validation/);
  }
  corrupt = '';delayFeatures = 250;
  const worker = new Worker(path.join(__dirname, 'umap-worker-node.cjs'), {workerData: {root}});
  let completed = false;
  worker.on('message', value => {if (value.type === 'complete') completed = true;});
  const started = new Promise(resolve => worker.once('message', resolve));
  worker.postMessage(job);await started;await worker.terminate();await pause(600);
  assert.equal(completed, false, 'terminated worker cannot publish a stale fit');
  delayFeatures = 0;
  console.log('node worker: production UMAP, exact expression-PC rows, deterministic seed, tiny/invalid selections, hash/order/source validation and cancellation passed');
}
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const url = 'http://127.0.0.1:' + server.address().port;
  if (process.env.VPVIZ_TEST_BROWSER === 'node') {await nodeWorkerTests(url);return;}
  const engines = process.env.VPVIZ_TEST_BROWSER === 'chromium' ? [chromium] : [chromium, firefox];
  for (const engine of engines) {
    const browser = await engine.launch({headless: true, ...(engine === chromium && process.env.VPVIZ_CHROMIUM_EXECUTABLE ? {executablePath: process.env.VPVIZ_CHROMIUM_EXECUTABLE} : {})});
    try {
      const page = await browser.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(() => {
        const OriginalWorker = window.Worker;window.umapJobs = [];
        window.Worker = class extends OriginalWorker {postMessage(value, transfer) {window.umapJobs.push(JSON.parse(JSON.stringify(value))); return super.postMessage(value, transfer);}};
      });
      await page.goto(url+'#view=1&studies=yang&datasets=mouse&tab=UMAP&gene=Drd2');await page.locator('#annotationScheme').selectOption('original');
      await page.waitForFunction(() => document.querySelectorAll('#output canvas').length === 2);
      const identity = await page.evaluate(() => JSON.stringify(data.cells));
      await page.locator('#cluster').selectOption('A');
      await page.waitForFunction(() => document.querySelector('#selectionSummary').textContent.includes('90 / 182'));
      const original = await page.evaluate(() => data.cells.map((_, i) => [subsetUMAP.x(data, i), subsetUMAP.y(data, i)]));
      assert.match(await page.locator('#recomputeUMAP').innerText(), /Recompute UMAP.*~/);
      assert.equal(await page.locator('#umapQuality').inputValue(),'fast');
      await page.locator('#recomputeUMAP').click();
      await page.waitForFunction(() => document.querySelector('#umapStatus').textContent.startsWith('Subset UMAP'), { }, {timeout: 60000});
      const fitted = await page.evaluate(() => data.cells.map((_, i) => [subsetUMAP.x(data, i), subsetUMAP.y(data, i)]));
      assert.notDeepEqual(fitted.slice(0, 90), original.slice(0, 90), 'selected coordinates must change');
      assert.deepEqual(fitted.slice(90), original.slice(90), 'unselected cells are untouched');
      assert.equal(await page.evaluate(() => JSON.stringify(data.cells)), identity, 'source labels and x/y stay unchanged');
      assert.match(await page.locator('#output h3').first().getAttribute('title'), /full-dataset expression PCs/);
      const job = await page.evaluate(() => umapJobs.at(-1));
      assert.equal(job.quality,'fast');
      assert.deepEqual(job.indices, Array.from({length: 90}, (_, i) => i));
      assert.match(job.featureURL, /\/features\/mouse\/umap\/index.json$/);
      await page.locator('#gene').fill('Gad2');await page.locator('#gene').press('Tab');
      await page.waitForFunction(() => document.querySelectorAll('#output h3')[1]?.textContent.startsWith('Gad2'));
      assert.deepEqual(await page.evaluate(() => data.cells.map((_, i) => [subsetUMAP.x(data, i), subsetUMAP.y(data, i)])), fitted, 'gene coloring preserves the fitted embedding');
      await page.getByRole('button', {name: 'Restore original', exact: true}).click();
      assert.deepEqual(await page.evaluate(() => data.cells.map((_, i) => [subsetUMAP.x(data, i), subsetUMAP.y(data, i)])), original);
      // A second fit of the same feature rows reproduces the exact coordinates.
      await page.locator('#recomputeUMAP').click();
      await page.waitForFunction(() => document.querySelector('#umapStatus').textContent.startsWith('Subset UMAP'));
      assert.deepEqual(await page.evaluate(() => data.cells.map((_, i) => [subsetUMAP.x(data, i), subsetUMAP.y(data, i)])), fitted);
      await page.locator('#cluster').selectOption('B');
      await page.waitForFunction(() => document.querySelector('#umapStatus').textContent.includes('Selection changed'));
      assert.deepEqual(await page.evaluate(() => data.cells.map((_, i) => [subsetUMAP.x(data, i), subsetUMAP.y(data, i)])), original);
      // A two-cell selection is explicitly too small; it is never silently padded.
      await page.locator('#cluster').selectOption('Rare');
      await page.waitForFunction(() => document.querySelector('#recomputeUMAP').disabled);
      assert.match(await page.locator('#umapStatus').innerText(), /at least three/);
      await page.locator('#cluster').selectOption('A');
      await page.waitForFunction(() => !document.querySelector('#recomputeUMAP').disabled);
      // A filter edit during an earlier gene fetch cannot bind old row indices
      // to the new filter text. Wait for the committed new selection to resolve.
      delayGenes = 350;
      await page.locator('.slice-genes summary').click();
      await page.locator('#positive').fill('Slc17a6');await page.locator('#positive').press('Tab');
      await page.waitForFunction(() => document.querySelector('#recomputeUMAP').disabled);
      await page.locator('#positive').fill('Drd1');await pause(700);
      assert(await page.locator('#recomputeUMAP').isDisabled());
      await page.locator('#positive').press('Tab');
      await page.waitForFunction(() => document.querySelector('#selectionSummary').textContent.includes('45 / 182') && !document.querySelector('#recomputeUMAP').disabled);
      await page.locator('#positive').fill('');await page.locator('#positive').press('Tab');
      await page.waitForFunction(() => document.querySelector('#selectionSummary').textContent.includes('90 / 182'));
      delayGenes = 0;
      // Feature provenance mismatch must fail closed, preserving source positions.
      for (const kind of ['order', 'source', 'checksum']) {
        corrupt = kind;await page.locator('#recomputeUMAP').click();
        await page.waitForFunction(() => /do not match|failed validation/.test(document.querySelector('#umapStatus').textContent));
        assert.deepEqual(await page.evaluate(() => data.cells.map((_, i) => [subsetUMAP.x(data, i), subsetUMAP.y(data, i)])), original);
      }
      corrupt = '';delayFeatures = 350;
      await page.locator('#recomputeUMAP').click();
      await page.waitForFunction(() => document.querySelector('#umapStatus').textContent.includes('Loading expression'));
      await page.locator('#cancelUMAP').click();await pause(800);
      assert.equal(await page.locator('#umapStatus').innerText(), 'UMAP cancelled.');
      assert(await page.locator('#restoreUMAP').isHidden());
      // Selection changes during a pending fetch also cancel, without applying
      // the old slice's coordinates to the newly selected nuclei.
      await page.locator('#recomputeUMAP').click();
      await page.waitForFunction(() => document.querySelector('#umapStatus').textContent.includes('Loading expression'));
      await page.locator('#cluster').selectOption('B');await pause(800);
      assert(await page.locator('#restoreUMAP').isHidden());
      assert.deepEqual(await page.evaluate(() => data.cells.map((_, i) => [subsetUMAP.x(data, i), subsetUMAP.y(data, i)])), original);
      // Dataset changes during fetch must invalidate the worker result.
      await page.locator('#recomputeUMAP').click();
      await page.waitForFunction(() => document.querySelector('#umapStatus').textContent.includes('Loading expression'));
      await page.locator('[data-species="macaque"]').click();await pause(800);
      await page.waitForFunction(() => document.querySelector('#status').textContent.includes('macaque'));
      assert(await page.locator('#restoreUMAP').isHidden());
      delayFeatures = 0;
      // Compare mode performs independent fits with source-local row indices.
      await page.locator('.species-stops button[data-species]:visible').first().click();
   for(const tile of await page.locator('.species-stops button[data-species]:visible').all())if(await tile.getAttribute('aria-pressed')!=='true')await tile.click({modifiers:['Control']});
      await page.waitForFunction(() => document.querySelectorAll('#output canvas').length === 6);
      const jobsBefore = await page.evaluate(() => umapJobs.length);
      await page.locator('#recomputeUMAP').click();
      await page.waitForFunction(() => document.querySelector('#umapStatus').textContent.startsWith('Subset UMAP'), {}, {timeout: 60000});
      const compareJobs = await page.evaluate(n => umapJobs.slice(n), jobsBefore);
      assert.deepEqual(compareJobs.map(j => j.datasetId), ['mouse', 'macaque', 'baboon']);
      assert(compareJobs.every(j=>j.quality==='fast'));
      assert(compareJobs.every(j => j.indices.length === 182 && j.indices[0] === 0 && j.indices.at(-1) === 181));
      assert.deepEqual(errors, []);
      console.log(engine.name() + ': real subset UMAP, independent PCs, deterministic repeat, reset, cancellation, source/order/checksum validation, and separate comparison fits passed');
    } finally {await browser.close();delayFeatures = 0;delayGenes = 0;corrupt = '';}
  }
})().catch(error => {console.error(error);process.exitCode = 1;}).finally(() => server.close());
