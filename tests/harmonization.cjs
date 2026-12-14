// Offline numerical contract for shared cell classes. Original populations are
// deliberately unequal, and one Allen subclass contains GABA and cholinergic
// reference clusters so it cannot use a whole-subclass discovery summary.
const {engines}=require('./browser-engines.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const zlib = require('node:zlib');

const siteRoot = path.resolve(__dirname, '..');
const genes = ['Drd1', 'Drd2', 'Gad2', 'Slc17a6', 'Actb'];
const bases = {
  yang: 'https://yang.harmonization-fixture.test/data/',
  human: 'https://human.harmonization-fixture.test/data/',
  ottenheimer: 'https://ottenheimer.harmonization-fixture.test/data/'
};
const rootNames = {'vpviz-data-root': bases.yang, 'vpviz-human-root': bases.human,
  'vpviz-ottenheimer-root': bases.ottenheimer};
const sharedLabels = {gaba: 'GABAergic neurons', glut: 'Glutamatergic neurons',
  chol: 'Cholinergic neurons', astro: 'Astrocytes'};

const yangCells = [
  {cluster: 'Drd1_Pdzd2', celltype: 'Neuronal', neuronal_celltype: 'GABAergic'},
  ...Array.from({length: 3}, () => ({cluster: 'Drd2_Pdzd2', celltype: 'Neuronal', neuronal_celltype: 'GABAergic'})),
  {cluster: 'Slc17a6_Tcf7l2', celltype: 'Neuronal', neuronal_celltype: 'Glutamatergic'},
  ...Array.from({length: 2}, () => ({cluster: 'Astrocyte', celltype: 'Astrocyte', neuronal_celltype: ''}))
];
const yangCounts = [[5, 10, 0, 2, 0, 0, 0], [5, 0, 0, 2, 1, 0, 0],
  [10, 30, 20, 6, 0, 0, 0], [0, 0, 0, 0, 19, 0, 0], [80, 60, 30, 10, 80, 50, 100]];
const allenCell = (subclass, number, name, extra = {}) => ({
  cluster: subclass, celltype: 'Neurons', neuronal_celltype: subclass, is_neuronal: true,
  class_name: '08 CNU-MGE GABA', subclass_name: subclass,
  cluster_label: 'CS20230722_CLUS_' + number, cluster_name: number + ' ' + name, ...extra
});
const ottenheimerCells = [
  allenCell('058 PAL-STR Gaba-Chol', '0935', 'PAL-STR Gaba-Chol_3'),
  allenCell('058 PAL-STR Gaba-Chol', '0926', 'PAL-STR Gaba-Chol_1'),
  ...Array.from({length: 2}, () => allenCell('061 STR D1 Gaba', '0958', 'STR D1 Gaba_6', {class_name: '09 CNU-LGE GABA'})),
  ...Array.from({length: 2}, () => allenCell('319 Astro-TE NN', '5227', 'Astro-TE NN_3',
    {celltype: 'Astrocytes', class_name: '30 Astro-Epen', is_neuronal: false}))
];
const ottenheimerCounts = [[0, 0, 2, 5, 0, 0], [0, 8, 8, 0, 1, 0],
  [20, 0, 30, 5, 0, 0], [0, 0, 0, 0, 0, 0], [80, 32, 60, 10, 99, 50]];

function fixture(id, species, cells, counts) {
  const study = id.startsWith('ottenheimer_') ? 'Ottenheimer 2025' : 'Yang/Fang';
  const totals = cells.map((_, i) => counts.reduce((sum, gene) => sum + gene[i], 0));
  return {counts, manifest: {species, study, dataset_id: id, encoding: 'u16-gzip', genes, totals,
    units: 'log1p(CP10K)', embedding: 'Independent fixture coordinates',
    cells: cells.map((c, i) => ({...c, id: 'shared-barcode-' + i, x: i, y: i % 3,
      sample: 'shared-pool', sex: 'unknown', species, study, dataset_id: id, library_umis: totals[i]}))}};
}
const fixtures = {
  mouse: fixture('mouse', 'mouse', yangCells, yangCounts),
  macaque: fixture('macaque', 'macaque', yangCells.map(c => ({...c, cluster:
    c.cluster === 'Drd1_Pdzd2' ? 'Drd1_Pdzd2_Tac1' : c.cluster === 'Slc17a6_Tcf7l2' ? 'Slc17a6_Cck' : c.cluster})),
    yangCounts.map(v => v.map(x => x * 2))),
  baboon: fixture('baboon', 'baboon', yangCells.map(c => ({...c,
    cluster: c.cluster === 'Slc17a6_Tcf7l2' ? 'Slc17a6_Slc17a7' : c.cluster})),
    yangCounts.map(v => v.map(x => x * 3))),
  ottenheimer_mouse: fixture('ottenheimer_mouse', 'mouse', ottenheimerCells, ottenheimerCounts),
  ottenheimer_rat: fixture('ottenheimer_rat', 'rat', ottenheimerCells,
    ottenheimerCounts.map(v => v.map(x => x * 2)))
};
const totalCells = Object.values(fixtures).reduce((n, f) => n + f.manifest.cells.length, 0);

function normalized(id, gene = 'Drd2') {
  const f = fixtures[id];
  return f.counts[genes.indexOf(gene)].map((count, i) => Math.log1p(count * 10000 / f.manifest.totals[i]));
}
function expectedSummary(id, indices, gene = 'Drd2') {
  const vector = normalized(id, gene);
  return {n: indices.length, mean: indices.reduce((sum, i) => sum + vector[i], 0) / indices.length,
    pct: 100 * indices.filter(i => vector[i] > 0).length / indices.length};
}
function near(actual, expected, message) { assert(Math.abs(Number(actual) - expected) <= 0.000051, message); }
function assertSummary(row, expected, message) {
  assert(row, message + ': row exists');
  assert.equal(Number(row.n), expected.n, message + ': nucleus count');
  near(row.mean, expected.mean, message + ': mean includes zero counts and weights nuclei');
  near(row.pct, expected.pct, message + ': detection includes zero counts');
}
function geneBytes(counts) {
  const present = counts.flatMap((count, i) => count ? [{i, count}] : []), raw = Buffer.alloc(present.length * 4);
  present.forEach(({i, count}, j) => { raw.writeUInt16LE(i, j * 2); raw.writeUInt16LE(count, (present.length + j) * 2); });
  return zlib.gzipSync(raw);
}
function servedHTML() {
  let html = fs.readFileSync(path.join(siteRoot, 'index.html'), 'utf8');
  for (const [name, base] of Object.entries(rootNames)) {
    const tag = (html.match(/<meta\b[^>]*>/g) || []).find(s => new RegExp('\\bname=["\\\']' + name + '["\\\']').test(s));
    assert(tag, 'Missing data root ' + name);
    html = html.replace(tag, tag.replace(/(\bcontent=["'])[^"']*(["'])/, (_, a, b) => a + base + b));
  }
  return html;
}
function csvRows(text) {
  const rows = []; let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') { if (quoted && text[i + 1] === '"') { field += '"'; i++; } else quoted = !quoted; }
    else if (!quoted && (ch === ',' || ch === '\n')) { row.push(field); field = ''; if (ch === '\n') { rows.push(row); row = []; } }
    else if (ch !== '\r' || quoted) field += ch;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  const headers = rows.shift(); return rows.map(values => Object.fromEntries(headers.map((key, i) => [key, values[i]])));
}
async function tableRows(page) {
  return page.locator('#output table').first().evaluate(table => {
    const headers = [...table.querySelectorAll('thead th')].map(x => x.textContent);
    return [...table.querySelectorAll('tbody tr')].map(tr => Object.fromEntries([...tr.cells].map((c, i) => [headers[i], c.textContent])));
  });
}
async function settled(page) {
  await page.waitForFunction(() => data && !/Loading|Downloading|Preparing/.test(document.querySelector('#status').textContent));
}
async function dataTab(page) {
  await page.getByRole('button', {name: 'Data', exact: true}).click();
  await settled(page); await page.locator('#output table').waitFor();
  return tableRows(page);
}
async function mockedPage(browser, origin) {
  const page = await browser.newPage({viewport: {width: 1440, height: 1100}, acceptDownloads: true});
  const payloads = new Map(), errors = [], unexpected = [];
  const add = (url, body) => payloads.set(url, {contentType: 'application/json', body: JSON.stringify(body)});
  for (const [id, f] of Object.entries(fixtures)) {
    const base = id.startsWith('ottenheimer_') ? bases.ottenheimer : bases.yang;
    add(base + id + '/index.json', f.manifest);
    f.counts.forEach((v, j) => payloads.set(base + id + '/genes/' + j + '.bin.gz', {contentType: 'application/octet-stream', body: geneBytes(v)}));
    const clusters = [...new Set(f.manifest.cells.map(c => c.cluster))].sort();
    const indices = clusters.map(label => f.manifest.cells.flatMap((c, i) => c.cluster === label ? [i] : []));
    add(base + id + '/discovery/index.json', {version: 1, species: f.manifest.species, dataset_id: id, genes,
      clusters: clusters.map((label, i) => ({label, n: indices[i].length, file: i + '.json.gz'}))});
    indices.forEach((ids, j) => payloads.set(base + id + '/discovery/' + j + '.json.gz', {contentType: 'application/octet-stream',
      body: zlib.gzipSync(JSON.stringify({detected: genes.map(g => ids.filter(i => f.counts[genes.indexOf(g)][i] > 0).length),
        sum_log1p_cp10k: genes.map(g => ids.reduce((sum, i) => sum + normalized(id, g)[i], 0))}))}));
  }
  add(bases.ottenheimer + 'version.json', {schema: 1, source: 'GSE262729', study: 'Ottenheimer 2025', datasets:
    Object.fromEntries(['ottenheimer_mouse', 'ottenheimer_rat'].map(id => [id, {dataset_id: id,
      species: fixtures[id].manifest.species, study: 'Ottenheimer 2025', region: 'VP', verified: true,
      nuclei: fixtures[id].manifest.cells.length, genes: genes.length}]))});
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', async route => {
    const url = route.request().url(), fulfill = options => route.fulfill({headers: {'access-control-allow-origin': '*'}, ...options});
    if (payloads.has(url)) return fulfill({status: 200, ...payloads.get(url)});
    if (url === bases.human + 'version.json') return fulfill({status: 404, body: 'No human fixture'});
    if (Object.values(bases).some(base => url.startsWith(base))) { unexpected.push(url); return fulfill({status: 404, body: 'Unexpected data route'}); }
    return route.continue();
  });
  await page.goto(origin+'#view=1&studies=yang&datasets=mouse&tab=UMAP&gene=Drd2'); await settled(page);
  return {page, errors, unexpected};
}

async function checkSharedClasses(browser, origin, engineName) {
  const {page, errors, unexpected} = await mockedPage(browser, origin);
  try {
    assert.equal(await page.locator('#annotationScheme').inputValue(), 'shared');
    const original = await page.evaluate(() => data.cells.map(c => c.cluster));
    assert.deepEqual(original, yangCells.map(c => c.cluster));
    let rows = await dataTab(page);
    assert.equal(rows.length, 3, 'Four original mouse populations merge into three shared classes');
    assertSummary(rows.find(r => r.group === sharedLabels.gaba), expectedSummary('mouse', [0, 1, 2, 3]), 'Unequal GABA population merge');
    assert.equal(rows.reduce((sum, r) => sum + Number(r.n), 0), 7);
    assert(rows.every(r => /shared|harmon/i.test(r.annotation_scheme)), 'Summary identifies its annotation scheme');

    await page.getByRole('button', {name: 'UMAP', exact: true}).click(); await settled(page);
    const canvas = page.locator('#output canvas').first();
    const point = await canvas.evaluate(c => { const r = c.getBoundingClientRect(); return {
      x: r.left + c.clientLeft + 21.25 * c.clientWidth / c.width,
      y: r.top + c.clientTop + 481.25 * c.clientHeight / c.height}; });
    await page.mouse.move(point.x, point.y);
    const tooltip = page.locator('.cluster-tooltip:not([hidden])'); await tooltip.waitFor();
    assert.match(await tooltip.innerText(), /GABAergic neurons/);
    assert.match(await tooltip.innerText(), /Drd1_Pdzd2/, 'Shared hover keeps the original cluster');

    await page.locator('#annotationScheme').selectOption('original');
    rows = await dataTab(page);
    assert.deepEqual(rows.map(r => r.group).sort(), [...new Set(original)].sort(), 'Original view is recoverable');
    assertSummary(rows.find(r => r.group === 'Drd2_Pdzd2'), expectedSummary('mouse', [1, 2, 3]), 'Original summary unchanged');
    await page.locator('#annotationScheme').selectOption('shared');
    await page.locator('#cluster').selectOption('gaba');
    await page.getByRole('button', {name: 'Find markers', exact: true}).click();
    await page.locator('#discovery-scope').selectOption('genome');
    await page.waitForFunction(() => document.querySelector('#genome-results') &&
      [...document.querySelectorAll('#output tbody tr')].some(r => r.cells[0].textContent === 'Drd2'));
    const discovered = (await tableRows(page)).find(r => r.gene === 'Drd2');
    const a = expectedSummary('mouse', [0, 1, 2, 3]), b = expectedSummary('mouse', [4, 5, 6]);
    assert.equal(Number(discovered.selected_n), 4); assert.equal(Number(discovered.reference_n), 3);
    near(discovered.selected_mean, a.mean, 'Whole-population union discovery mean');
    near(discovered.reference_mean, b.mean, 'Whole-population discovery reference');
    near(discovered.difference_pp, a.pct - b.pct, 'Whole-population union discovery detection');
    await page.locator('#discovery-scope').selectOption('panel');
    await page.locator('#cluster').selectOption('');
    await page.getByRole('button', {name: 'Data', exact: true}).click();

    await page.waitForFunction(() => !document.querySelector('#study-ottenheimer').disabled);
    await page.locator('#study-ottenheimer').check();
    await page.locator('button[data-species="ottenheimer_mouse"]').click(); await settled(page);
    await page.locator('#cluster').selectOption('chol');
    await page.getByRole('button', {name: 'Find markers', exact: true}).click();
    await page.locator('#discovery-scope').selectOption('genome');
    // Find markers reports "nuclei selected" before its asynchronous summary
    // request completes. Wait for a finished result or handled error instead.
    await page.waitForFunction(() => document.querySelector('#status button') ||
      /genes compared/.test(document.querySelector('#status').textContent));
    assert.match(await page.locator('#status').innerText(), /complete|partial|split|whole/i,
      'A shared class splitting an original population cannot use whole-population summaries');
    assert.equal(await page.locator('#output tbody tr').count(), 0, 'Split population produces no misleading discovery result');
    await page.locator('#discovery-scope').selectOption('panel');
    await page.locator('#cluster').selectOption('');
    await page.getByRole('button', {name: 'Data', exact: true}).click();

    await page.locator('.species-stops button[data-species]:visible').first().click();
   for(const tile of await page.locator('.species-stops button[data-species]:visible').all())if(await tile.getAttribute('aria-pressed')!=='true')await tile.click({modifiers:['Control']}); await settled(page);
    const combined = await page.evaluate(() => ({parts: data.parts.map(p => ({id: p.id, prefix: p.prefix})),
      cells: data.cells.map(c => ({source: c.sourceDataset, original: c.originalCluster, cluster: c.cluster,
        type: getAnnotationInfo(c).id, color: getAnnotationInfo(c).color}))}));
    assert.equal(combined.cells.length, totalCells);
    for (const p of combined.parts) {
      const sourceCells = combined.cells.filter(c => c.source === p.id);
      assert.deepEqual(sourceCells.map(c => c.original), fixtures[p.id].manifest.cells.map(c => c.cluster));
      assert(sourceCells.every(c => c.cluster.startsWith(p.prefix + ' · ')), 'Original source namespace remains intact');
    }
    assert.equal(new Set(combined.cells.filter(c => c.type === 'gaba').map(c => c.color)).size, 1,
      'Shared classes have the same color in different datasets');
    await page.getByRole('button', {name: 'UMAP', exact: true}).click(); await settled(page);
    await page.locator('.shared-compare-legend').waitFor({state:'visible'});
    const legend=await page.locator('.shared-compare-legend [data-class-id]').evaluateAll(es=>es.map(e=>({id:e.dataset.classId,label:e.textContent})));
    assert.equal(legend.length,new Set(legend.map(e=>e.id)).size,'One legend entry per shared class, not per dataset');
    assert.deepEqual(legend.map(e=>e.id).sort(),[...new Set(combined.cells.map(c=>c.type))].sort(),'Legend covers all displayed classes');
    assert.equal(await page.locator('.compare-cluster-key').count(),0);
    await page.locator('#cluster').selectOption('gaba'); await settled(page);
    await page.waitForFunction(()=>document.querySelectorAll('.shared-compare-legend [data-class-id]').length===1);
    assert.equal(await page.locator('.shared-compare-legend [data-class-id]').getAttribute('data-class-id'),'gaba');
    await page.locator('#cluster').selectOption(''); await settled(page);
    const prefix = id => combined.parts.find(p => p.id === id).prefix + ' · ';
    rows = await dataTab(page);
    assertSummary(rows.find(r => r.group === prefix('mouse') + sharedLabels.gaba), a, 'Yang mouse stays separate');
    assertSummary(rows.find(r => r.group === prefix('ottenheimer_mouse') + sharedLabels.gaba),
      expectedSummary('ottenheimer_mouse', [0, 2, 3]), 'Ottenheimer mouse stays separate');
    for (const p of combined.parts) {
      const sourceRows = rows.filter(r => r.group.startsWith(p.prefix + ' · '));
      assert.equal(sourceRows.reduce((sum, r) => sum + Number(r.n), 0), fixtures[p.id].manifest.cells.length);
      const pooled = sourceRows.reduce((sum, r) => sum + Number(r.n) * Number(r.mean), 0);
      assert(Math.abs(pooled - normalized(p.id).reduce((a, b) => a + b, 0)) < 0.001,
        'Shared grouping conserves source expression totals');
    }

    for (const name of ['Dot plot', 'Violin']) {
      await page.getByRole('button', {name, exact: true}).click(); await settled(page);
      const aligned = await page.locator('.comparison-chart-column canvas').evaluateAll(cs =>
        cs.map(c => JSON.parse(c.dataset.groupLabels)));
      assert.equal(aligned.length, 5);
      assert(aligned[0].includes(sharedLabels.glut) && aligned[0].includes(sharedLabels.chol));
      for (const labels of aligned) assert.deepEqual(labels, aligned[0], name + ' rows align across every source');
      rows = await tableRows(page);
      const missing = rows.find(r => r.group === prefix('ottenheimer_mouse') + sharedLabels.glut);
      assert(missing, 'Absent population has an explicit row');
      assert.equal(Number(missing.n), 0); assert.equal(missing.mean, ''); assert.equal(missing.pct, '');
      assert.equal(missing.status, 'No assigned nuclei', 'Absent population is not zero expression');
    }
    await page.locator('#cluster').selectOption('gaba');
    rows = await dataTab(page);
    assert.equal(rows.length, 5, 'Shared filter selects matching classes across all sources');
    assert.equal(rows.reduce((sum, r) => sum + Number(r.n), 0), 18);
    await page.locator('#cluster').selectOption(''); await settled(page);

    await page.locator('#openClassHelp').click();
    assert(await page.locator('#classHelpDialog').isVisible());
    const download = page.waitForEvent('download');
    await page.locator('#downloadClassMap').click();
    const mapping = csvRows(fs.readFileSync(await (await download).path(), 'utf8'));
    for (const p of combined.parts) assert.equal(mapping.filter(r => r.source_dataset === p.id)
      .reduce((sum, r) => sum + Number(r.nuclei), 0), fixtures[p.id].manifest.cells.length, 'Crosswalk retains every source nucleus');
    const mixed = mapping.filter(r => r.source_dataset === 'ottenheimer_mouse' && r.original_cluster === '058 PAL-STR Gaba-Chol');
    assert.deepEqual(mixed.map(r => r.shared_class).sort(), [sharedLabels.gaba, sharedLabels.chol].sort());
    assert(mixed.every(r => r.reference_cluster && r.mapping_basis && r.annotation_scheme), 'Crosswalk documents fine reference identity and basis');

    await page.locator('#closeClassHelp').click();
    assert(await page.locator('#classHelpDialog').isHidden());
    await page.locator('#annotationScheme').selectOption('original'); await settled(page);
    rows = await dataTab(page);
    assert.equal(rows.reduce((sum, r) => sum + Number(r.n), 0), totalCells);
    for (const p of combined.parts) assert.deepEqual(rows.filter(r => r.group.startsWith(p.prefix + ' · ')).map(r => r.group).sort(),
      [...new Set(fixtures[p.id].manifest.cells.map(c => p.prefix + ' · ' + c.cluster))].sort());
    assert.deepEqual(unexpected, [], 'All expression and discovery files use the correct source');
    assert.deepEqual(errors, []);
    console.log(engineName + ': shared weighted summaries, original restoration, discovery union/split guard, study isolation, aligned missing rows, hover and crosswalk passed');
  } finally { await page.close(); }
}

(async () => {
  const server = http.createServer((req, res) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    const target = path.resolve(siteRoot, '.' + (pathname === '/' ? '/index.html' : decodeURIComponent(pathname)));
    if (!target.startsWith(siteRoot + path.sep)) { res.writeHead(403).end(); return; }
    if (target === path.join(siteRoot, 'index.html')) { res.setHeader('Content-Type', 'text/html'); res.end(servedHTML()); return; }
    fs.readFile(target, (error, bytes) => {
      if (error) { res.writeHead(404).end(); return; }
      res.setHeader('Content-Type', target.endsWith('.js') ? 'application/javascript' : target.endsWith('.json') ? 'application/json' : 'application/octet-stream');
      res.end(bytes);
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port + '/';
  try {
    const requested = (process.env.VPVIZ_TEST_BROWSERS || 'chromium,firefox').split(',');
    const selectedEngines = engines.filter(e => requested.includes(e.name()));
    assert(selectedEngines.length, 'Select chromium or firefox in VPVIZ_TEST_BROWSERS');
    for (const engine of selectedEngines) {
      const browser = await engine.launch();
      try { await checkSharedClasses(browser, origin, engine.name()); }
      finally { await browser.close(); }
    }
  } finally { await new Promise(resolve => server.close(resolve)); }
})().catch(error => { console.error(error); process.exitCode = 1; });
