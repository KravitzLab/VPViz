// Offline contract test: study identity must remain separate from species.
// Uses deliberately identical barcodes, clusters, and samples in every source.
const {engines}=require('./browser-engines.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const zlib = require('node:zlib');

const siteRoot = path.resolve(__dirname, '..');
const genes = ['Drd1', 'Drd2', 'Gad2', 'Slc17a6'];
const clusterLabels = ['Shared cluster', 'Other cluster'];
const annotationNote = 'Independently regenerated Allen MapMyCells assignments; not author annotations';
const qcNote = 'Count/mitochondrial QC candidates; author ribosomal and SOLO filters not reproduced';
const fixtureRoots = {
  'vpviz-data-root': 'https://yang.vpviz-fixture.test/data/',
  'vpviz-human-root': 'https://human.vpviz-fixture.test/data/',
  'vpviz-ottenheimer-root': 'https://ottenheimer.vpviz-fixture.test/data/'
};

function servedHTML() {
  let html = fs.readFileSync(path.join(siteRoot, 'index.html'), 'utf8');
  for (const [name, base] of Object.entries(fixtureRoots)) {
    const tag = (html.match(/<meta\b[^>]*>/g) || []).find(s =>
      new RegExp('\\bname=["\\\']' + name + '["\\\']').test(s));
    assert(tag, 'Missing data-root meta tag: ' + name);
    const replacement = tag.replace(/(\bcontent=["'])[^"']*(["'])/, (_, start, end) => start + base + end);
    assert.notEqual(replacement, tag, 'Fixture root must replace the production/default root');
    html = html.replace(tag, replacement);
  }
  return html;
}

function makeDataset(id, species, study, counts) {
  const totals = counts[0].map((_, i) => counts.reduce((sum, gene) => sum + gene[i], 0));
  const cells = totals.map((total, i) => ({
    id: 'shared-barcode-' + (i + 1), cluster: clusterLabels[i < 2 ? 0 : 1],
    x: i, y: i % 2, celltype: 'Neuronal', neuronal_celltype: 'Shared subclass',
    sex: 'mixed pooled; individual sex unknown', sample: 'same-pool',
    species, study, dataset_id: id, region: 'VP', library_umis: total,
    annotation_status: id.startsWith('ottenheimer_') ? 'regenerated_mapmycells' : 'author_annotations'
  }));
  return {
    counts,
    manifest: {
      species, study, dataset_id: id, source: id.startsWith('ottenheimer_') ? 'GSE262729' : 'GSE277465',
      encoding: 'u16-gzip', genes, totals, cells,
      units: 'log1p(counts per 10000); source-specific deposited count denominator',
      embedding: 'Separate source-study test coordinates',
      ...(id.startsWith('ottenheimer_') ? {annotation_status: annotationNote, qc_scope: qcNote} : {})
    }
  };
}

const yangCounts = [[1, 0, 4, 0], [2, 6, 0, 10], [7, 14, 36, 40], [0, 0, 0, 0]];
const fixtures = {
  mouse: makeDataset('mouse', 'mouse', 'Yang/Fang', yangCounts),
  macaque: makeDataset('macaque', 'macaque', 'Yang/Fang', yangCounts.map(v => v.map(x => x * 2))),
  baboon: makeDataset('baboon', 'baboon', 'Yang/Fang', yangCounts.map(v => v.map(x => x * 3))),
  ottenheimer_mouse: makeDataset('ottenheimer_mouse', 'mouse', 'Ottenheimer 2025',
    [[5, 0, 0, 20], [2, 0, 4, 4], [93, 200, 76, 136], [0, 0, 0, 0]]),
  ottenheimer_rat: makeDataset('ottenheimer_rat', 'rat', 'Ottenheimer 2025',
    [[0, 0, 1, 20], [4, 8, 0, 10], [76, 32, 19, 70], [0, 0, 0, 0]])
};

function normalized(id, gene = 'Drd2') {
  const f = fixtures[id], values = f.counts[genes.indexOf(gene)];
  return values.map((value, i) => Math.log1p(value * 10000 / f.manifest.totals[i]));
}

function geneBytes(values) {
  const present = values.flatMap((count, i) => count ? [{i, count}] : []);
  const raw = Buffer.alloc(present.length * 4);
  present.forEach(({i, count}, j) => {
    raw.writeUInt16LE(i, j * 2);
    raw.writeUInt16LE(count, (present.length + j) * 2);
  });
  return zlib.gzipSync(raw);
}

function discovery(id) {
  const f = fixtures[id];
  return {
    index: {version: 1, species: f.manifest.species, dataset_id: id, genes,
      clusters: clusterLabels.map((label, i) => ({label, n: 2, file: i + '.json.gz'}))},
    summaries: clusterLabels.map((_, group) => {
      const indices = group ? [2, 3] : [0, 1];
      return {
        detected: genes.map((_, gene) => indices.filter(i => f.counts[gene][i] > 0).length),
        sum_log1p_cp10k: genes.map(gene => indices.reduce((sum, i) => sum + normalized(id, gene)[i], 0))
      };
    })
  };
}

function release() {
  return {schema: 1, source: 'GSE262729', study: 'Ottenheimer 2025', datasets:
    Object.fromEntries(['ottenheimer_mouse', 'ottenheimer_rat'].map(id => [id, {
      dataset_id: id, species: fixtures[id].manifest.species, study: 'Ottenheimer 2025',
      region: 'VP', verified: true, nuclei: 4, genes: genes.length
    }]))};
}

function metaBase(html, name, origin) {
  const tag = (html.match(/<meta\b[^>]*>/g) || []).find(s =>
    new RegExp('\\bname=["\\\']' + name + '["\\\']').test(s));
  assert(tag, 'Missing data-root meta tag: ' + name);
  const content = tag.match(/\bcontent=["']([^"']+)["']/)?.[1];
  assert(content, 'Missing content for ' + name);
  const url = new URL(content, origin).href;
  return url.endsWith('/') ? url : url + '/';
}

async function mockedPage(browser, origin, mode = 'available') {
  const page = await browser.newPage({viewport: {width: 1440, height: 1000}});
  const html = servedHTML();
  const bases = {
    yang: metaBase(html, 'vpviz-data-root', origin),
    human: metaBase(html, 'vpviz-human-root', origin),
    ottenheimer: metaBase(html, 'vpviz-ottenheimer-root', origin)
  };
  const payloads = new Map(), requests = [], errors = [], unexpected = [];
  const addJSON = (url, body) => payloads.set(url, {contentType: 'application/json', body: JSON.stringify(body)});
  for (const [id, f] of Object.entries(fixtures)) {
    const base = id.startsWith('ottenheimer_') ? bases.ottenheimer : bases.yang;
    addJSON(base + id + '/index.json', f.manifest);
    f.counts.forEach((counts, gene) => payloads.set(base + id + '/genes/' + gene + '.bin.gz', {
      contentType: 'application/octet-stream', body: geneBytes(counts)
    }));
    const summaries = discovery(id);
    addJSON(base + id + '/discovery/index.json', summaries.index);
    summaries.summaries.forEach((body, i) => payloads.set(base + id + '/discovery/' + i + '.json.gz', {
      contentType: 'application/octet-stream', body: zlib.gzipSync(JSON.stringify(body))
    }));
  }
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', async route => {
    const url = route.request().url();
    const fulfill = options => route.fulfill({headers: {'access-control-allow-origin': '*'}, ...options});
    const dataRequest = Object.values(bases).some(base => url.startsWith(base));
    if (dataRequest) requests.push(url);
    if (url === bases.ottenheimer + 'version.json') {
      if (mode === 'missing') return fulfill({status: 404, body: 'Not published'});
      const marker = release();
      if (mode === 'unverified') Object.values(marker.datasets).forEach(d => { d.verified = false; });
      if (mode === 'wrong_identity') {
        marker.datasets.ottenheimer_mouse.species = 'rat';
        delete marker.datasets.ottenheimer_rat;
      }
      return fulfill({status: 200, contentType: 'application/json', body: JSON.stringify(marker)});
    }
    if (url === bases.human + 'version.json') return fulfill({status: 404, body: 'No human fixture'});
    if (payloads.has(url)) return fulfill({status: 200, ...payloads.get(url)});
    if (dataRequest) {
      unexpected.push(url);
      return fulfill({status: 404, body: 'Unexpected dataset route'});
    }
    return route.continue();
  });
  await page.goto(origin+'#view=1&studies=yang&datasets=mouse&tab=UMAP&gene=Drd2');
   await page.locator('#annotationScheme').selectOption('original');
  return {page, bases, requests, errors, unexpected};
}

async function ready(page, id) {
  await page.waitForFunction(expected => typeof data !== 'undefined' && data &&
    data.dataset_id === expected && data.cells.length === 4 &&
    !/Loading|Downloading|Preparing/.test(document.querySelector('#status').textContent), id);
}

function equalVector(actual, expected, message) {
  assert.equal(actual.length, expected.length, message);
  actual.forEach((value, i) => assert(Math.abs(value - expected[i]) < 1e-11, message + ': cell ' + i));
}

async function checkExpression(page, id) {
  await ready(page, id);
  await page.locator('#gene').fill('Drd2');
  await page.locator('#gene').press('Tab');
  await page.getByRole('button', {name: 'Data', exact: true}).click();
  await page.waitForFunction(() => document.querySelector('#output tbody tr')?.cells[1]?.textContent === 'Drd2');
  const actual = await page.evaluate(async () => ({
    id: selectedDataset(), species: data.species, totals: data.totals, values: Array.from(await values('Drd2'))
  }));
  assert.equal(actual.id, id);
  assert.equal(actual.species, fixtures[id].manifest.species);
  assert.deepEqual(actual.totals, fixtures[id].manifest.totals);
  equalVector(actual.values, normalized(id), id + ' uses its own raw counts and library denominators');
  const rows = await page.locator('#output tbody tr').evaluateAll(rs => rs.map(r => Array.from(r.cells, c => c.textContent)));
  for (const [group, indexes] of [[clusterLabels[0], [0, 1]], [clusterLabels[1], [2, 3]]]) {
    const row = rows.find(r => r[0] === group), expected = normalized(id);
    assert(row, 'Missing display group ' + group);
    assert.equal(Number(row[2]), 2);
    assert(Math.abs(Number(row[3]) - indexes.reduce((sum, i) => sum + expected[i], 0) / 2) <= 0.000051);
    assert.equal(Number(row[4]), 100 * indexes.filter(i => fixtures[id].counts[1][i] > 0).length / 2);
  }
}

async function selectMouseStudy(page, id) {
  await page.locator('button[data-species="'+id+'"]').click();
  await ready(page, id);
  assert.equal(await page.locator('#species').inputValue(), 'mouse', 'Study does not become a species');
}

async function checkGenomeRouting(context, id) {
  const {page, requests, bases} = context;
  await selectMouseStudy(page, id);
  await page.locator('#cluster').selectOption(clusterLabels[0]);
  await page.getByRole('button', {name: 'Find markers', exact: true}).click();
  const before = requests.length;
  await page.locator('#discovery-scope').selectOption('genome');
  await page.waitForFunction(() => [...document.querySelectorAll('#output tbody tr')].some(r => r.cells[0].textContent === 'Drd2'));
  const headers = await page.locator('#output th').allTextContents();
  const rows = await page.locator('#output tbody tr').evaluateAll(rs => rs.map(r => Array.from(r.cells, c => c.textContent)));
  const row = rows.find(r => r[0] === 'Drd2');
  assert.equal(Number(row[headers.indexOf('selected_n')]), 2);
  assert.equal(Number(row[headers.indexOf('reference_n')]), 2);
  const expected = normalized(id);
  assert(Math.abs(Number(row[headers.indexOf('selected_mean')]) - (expected[0] + expected[1]) / 2) <= 0.000051);
  const base = id.startsWith('ottenheimer_') ? bases.ottenheimer : bases.yang;
  const discoveryRequests = requests.slice(before).filter(url => url.includes('/discovery/'));
  assert(discoveryRequests.includes(base + id + '/discovery/index.json'), id + ' discovery index route');
  assert(discoveryRequests.every(url => url.startsWith(base + id + '/discovery/')), 'Discovery must not read another source');
  await page.locator('#discovery-scope').selectOption('panel');
  await page.locator('#cluster').selectOption('');
  await page.getByRole('button', {name: 'Data', exact: true}).click();
}

async function checkAvailable(browser, origin, engineName) {
  const context = await mockedPage(browser, origin), {page, requests, bases, errors, unexpected} = context;
  try {
    await ready(page, 'mouse');
    await page.waitForFunction(() => !document.querySelector('#study-ottenheimer').disabled);
    assert(await page.locator('#study-yang').isChecked());
    assert(!(await page.locator('#study-ottenheimer').isChecked()));
    assert(!(await page.locator('#datasetStudy').isVisible()));
    assert(await page.locator('button[data-species="ottenheimer_rat"]').isVisible());
    await checkExpression(page, 'mouse');
    assert(await page.locator('#datasetStudy').isHidden());
    assert(await page.locator('button[data-species="mouse"]').isVisible());
    assert(await page.locator('button[data-species="ottenheimer_mouse"]').isVisible());
    // The Ottenheimer fixture makes both study tiles available, unlike the production proxy.
    const heights=await page.evaluate(()=>['mouse','ottenheimer_mouse','ottenheimer_rat'].map(id=>document.querySelector('button[data-species="'+id+'"] .species-icon').getBoundingClientRect().height));
    assert(Math.abs(heights[0]-heights[1])<0.1&&Math.abs(heights[1]-0.7*heights[2])<0.1,'Mouse icons should be equal and smaller than rat: '+heights);
    await selectMouseStudy(page, 'ottenheimer_mouse');
    await checkExpression(page, 'ottenheimer_mouse');
    assert(await page.locator('#datasetWarningButton').isVisible());
    await page.locator('#datasetWarningButton').hover();
    await page.locator('#datasetNote').waitFor({state:'visible'});
    const note = await page.locator('#datasetNote').innerText();
    assert.match(note, /regenerat/i);
    assert.match(note, /count.*mito|mito.*count/i);
    assert.match(note, /author.*(?:unavailable|not available)|(?:unavailable|not available).*author/i);
    await checkGenomeRouting(context, 'ottenheimer_mouse');
    await selectMouseStudy(page, 'mouse');
    await checkExpression(page, 'mouse');
    await checkGenomeRouting(context, 'mouse');
    await selectMouseStudy(page, 'ottenheimer_mouse');
    await checkExpression(page, 'ottenheimer_mouse');
    assert(requests.includes(bases.yang + 'mouse/genes/1.bin.gz'));
    assert(requests.includes(bases.ottenheimer + 'ottenheimer_mouse/genes/1.bin.gz'));

    await page.locator('button[data-species="ottenheimer_rat"]').click();
    await checkExpression(page, 'ottenheimer_rat');
    assert.equal(await page.locator('#species').inputValue(), 'rat');
    assert(!(await page.locator('#datasetStudy').isVisible()), 'Only one included rat study');

    await page.getByRole('button', {name: 'UMAP', exact: true}).click();
    await page.locator('button[data-species="mouse"]').click();
   for(const id of Object.keys(fixtures)){const tile=page.locator('button[data-species="'+id+'"]');if(await tile.getAttribute('aria-pressed')!=='true')await tile.click({modifiers:['Control']});}
    await page.waitForFunction(() => data?.species === 'harmonized' && data.parts?.length === 5 &&
      document.querySelectorAll('.compare-tile canvas').length === 10);
    const combined = await page.evaluate(async () => {
      const colors = compareClusterColors(data);
      return {parts: data.parts.map(p => ({id: p.id, species: p.species, label: p.label,
        prefix: p.prefix, offset: p.offset, count: p.d.cells.length})),
        cells: data.cells.map(c => ({id: c.id, group: c.cluster, sample: c.sample, source: c.sourceDataset,
          color: colors.colors.get(c.cluster), mapping: colors.mappings.get(c.cluster)})),
        values: Array.from(await values('Drd2'))};
    });
    assert.deepEqual(combined.parts.map(p => p.id).sort(), Object.keys(fixtures).sort());
    assert.equal(combined.parts.filter(p => p.species === 'mouse').length, 2, 'Two distinct mouse studies');
    assert.equal(new Set(combined.cells.map(c => c.id)).size, 20, 'Namespaced duplicated barcodes');
    assert.equal(new Set(combined.cells.map(c => c.group)).size, 10, 'Namespaced duplicated cluster labels');
    assert.equal(new Set(combined.cells.map(c => c.sample)).size, 5, 'Namespaced duplicated sample labels');
    for (const part of combined.parts) {
      assert(part.label && part.prefix, 'Each source has its own visible label and namespace');
      const cells = combined.cells.slice(part.offset, part.offset + part.count);
      assert(cells.every(c => c.source === part.id));
      equalVector(combined.values.slice(part.offset, part.offset + part.count), normalized(part.id), part.id + ' compare values');
    }
    const yangCell = combined.cells.find(c => c.source === 'mouse');
    const ottenCell = combined.cells.find(c => c.source === 'ottenheimer_mouse');
    assert.notEqual(yangCell.color, ottenCell.color, 'Identical labels from different studies are not a visual homology match');
    assert.equal(combined.cells.find(c => c.source === 'macaque').color, yangCell.color, 'Original Yang visual color matching remains');
    assert.equal(combined.cells.find(c => c.source === 'baboon').color, yangCell.color, 'Original Yang visual color matching remains');
    assert.equal(ottenCell.mapping.mouse, false, 'Regenerated mouse label is not matched to the original mouse reference');
    for (const row of ['clusters', 'expression']) {
      assert.deepEqual((await page.locator('.compare-tile[data-row="' + row + '"]').evaluateAll(es => es.map(e => e.dataset.species))).sort(), Object.keys(fixtures).sort());
    }
    assert.equal(await page.locator('#output').getAttribute('data-column-count'), '5');
    assert.equal(await page.locator('#output').evaluate(e => getComputedStyle(e).gridTemplateColumns.split(' ').length), 3,
      'Comparison wraps at three dataset columns');
    await page.locator('#cluster').selectOption(ottenCell.group);
    await page.waitForFunction(() => document.querySelectorAll('.compare-tile canvas').length === 2 &&
      document.querySelectorAll('.compare-tile .empty-plot').length === 8);
    await page.getByRole('button', {name: 'Find markers', exact: true}).click();
    await page.waitForFunction(() => [...document.querySelectorAll('#output tbody tr')].some(r => r.cells[0].textContent === 'Drd2'));
    const referenceCounts = await page.locator('#output tbody tr').evaluateAll(rs => rs.map(r => Number(r.cells[2].textContent)));
    assert(referenceCounts.every(n => n === 2), 'Combined discovery reference stays in the selected dataset, including species');
    await page.locator('#cluster').selectOption('');
    await page.getByRole('button', {name: 'UMAP', exact: true}).click();

    await selectMouseStudy(page, 'ottenheimer_mouse');
    await ready(page, 'ottenheimer_mouse');
    assert(!(await page.locator('#datasetStudy').isVisible()));
    assert(await page.locator('button[data-species="macaque"]').isVisible());
    assert(await page.locator('button[data-species="ottenheimer_rat"]').isVisible());
    await page.locator('button[data-species="ottenheimer_mouse"]').click({modifiers:['Control']});
    assert.equal(await page.locator('button[data-species="ottenheimer_mouse"]').getAttribute('aria-pressed'),'true');
    await selectMouseStudy(page, 'mouse');
    await checkExpression(page, 'mouse');
    assert(await page.locator('button[data-species="ottenheimer_rat"]').isVisible());
    assert.deepEqual(unexpected, [], 'Every data request used an expected source route');
    assert.deepEqual(errors, []);
    console.log(engineName + ': source routes, per-study totals, discovery, duplicate identities, rat, and comparison isolation passed');
  } finally { await page.close(); }
}

async function checkUnavailable(browser, origin, mode, engineName) {
  const {page, requests, bases, errors, unexpected} = await mockedPage(browser, origin, mode);
  try {
    await ready(page, 'mouse');
    await page.waitForLoadState('networkidle');
    assert(requests.includes(bases.ottenheimer + 'version.json'));
    assert(await page.locator('#study-ottenheimer').isDisabled());
    assert(!(await page.locator('#study-ottenheimer').isChecked()));
    assert(!(await page.locator('#datasetStudy').isVisible()));
    assert(!(await page.locator('button[data-species="ottenheimer_rat"]').isVisible()));
    await checkExpression(page, 'mouse');
    assert(requests.filter(url => url.startsWith(bases.ottenheimer)).every(url => url === bases.ottenheimer + 'version.json'),
      'An unavailable or invalid optional release must not fetch dataset files');
    assert.deepEqual(unexpected, []);
    assert.deepEqual(errors, []);
    console.log(engineName + ': optional ' + mode + ' release leaves original data functional');
  } finally { await page.close(); }
}

(async () => {
  const server = http.createServer((req, res) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    const target = path.resolve(siteRoot, '.' + (pathname === '/' ? '/index.html' : decodeURIComponent(pathname)));
    if (!target.startsWith(siteRoot + path.sep)) { res.writeHead(403).end(); return; }
    if (target === path.join(siteRoot, 'index.html')) {
      res.setHeader('Content-Type', 'text/html');
      res.end(servedHTML());
      return;
    }
    fs.readFile(target, (error, bytes) => {
      if (error) { res.writeHead(404).end(); return; }
      res.setHeader('Content-Type', target.endsWith('.js') ? 'application/javascript' :
        target.endsWith('.html') ? 'text/html' : 'application/octet-stream');
      res.end(bytes);
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port + '/';
  try {
    const requested = (process.env.VPVIZ_TEST_BROWSERS || 'chromium,firefox').split(',');
    const selectedEngines = engines.filter(e => requested.includes(e.name()));
    assert(selectedEngines.length, 'VPVIZ_TEST_BROWSERS must select chromium or firefox');
    for (const engine of selectedEngines) {
      const browser = await engine.launch();
      try {
        await checkAvailable(browser, origin, engine.name());
        for (const mode of ['missing', 'unverified', 'wrong_identity']) await checkUnavailable(browser, origin, mode, engine.name());
      } finally { await browser.close(); }
    }
  } finally { await new Promise(resolve => server.close(resolve)); }
})().catch(error => { console.error(error); process.exitCode = 1; });
