// The published annotation packets must join the exact source release and
// reproduce the independently audited family counts through the real UI code.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const repo = path.resolve(__dirname, '..');
const annotationRoot = process.env.VPVIZ_ALIGNMENT_ANNOTATIONS || path.join(repo, 'annotations/subclasses');
const dataRoot = process.env.VPVIZ_ALIGNMENT_DATA || process.env.VPVIZ_TEST_DATA || path.join(repo, 'test-data');
const releasePath = path.join(repo, 'annotations/subclasses/release.json');
const reportOnly = process.argv.includes('--report');
const release = fs.existsSync(releasePath) ? JSON.parse(fs.readFileSync(releasePath)) : null;
assert(release || reportOnly, 'Missing independently reviewed subclass release manifest');
const sha = value => crypto.createHash('sha256').update(value).digest('hex');
const broad = require('../assets/cell-classes.js');
const fine = require('../assets/cell-subclasses.js');
const catalog = new Map(fine.catalog.map(c => [c.id, c]));
const sourceIds = ['mouse', 'macaque', 'baboon', 'human', 'ottenheimer_mouse', 'ottenheimer_rat'];
const packets = new Set(['mouse', 'macaque', 'baboon', 'ottenheimer_rat']);
const context = {crypto:crypto.webcrypto, TextEncoder, Response, DecompressionStream, AbortSignal,
  fetch: async url => {
    const filename = url.split('/').at(-1).split('?')[0];
    assert(/^(mouse|macaque|baboon|ottenheimer_rat)\.json\.gz$/.test(filename));
    return new Response(fs.readFileSync(path.join(annotationRoot, filename)));
  }};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(repo, 'assets/subclass-mappings.js'), 'utf8'), context);
const mappings = context.VPVizSubclassMappings;
const ordered = values => Object.fromEntries(Object.entries(values).sort(([a],[b]) => a.localeCompare(b)));
const increment = (counts, key) => {counts[key] = (counts[key] || 0) + 1;};

async function sourceManifest(id) {
  const filename = path.join(dataRoot, id, 'index.json');
  if (fs.existsSync(filename)) return fs.readFileSync(filename);
  assert(!process.env.VPVIZ_ALIGNMENT_DATA, 'Missing explicitly supplied local manifest: ' + filename);
  const host = id === 'human' ? 'VPViz-HMBA' : id.startsWith('ottenheimer_') ? 'VPViz-Ottenheimer' : 'VPViz-data';
  const response = await fetch('https://kravitzlab.github.io/' + host + '/data/' + id + '/index.json', {signal:AbortSignal.timeout(60000)});
  assert(response.ok, id + ' source manifest HTTP ' + response.status);
  const raw = Buffer.from(await response.arrayBuffer());
  fs.mkdirSync(path.dirname(filename), {recursive:true});
  fs.writeFileSync(filename, raw);
  return raw;
}

(async () => {
  if (release) {
    assert.equal(release.taxonomy_module_sha256, sha(fs.readFileSync(path.join(repo, 'assets/cell-subclasses.js'))));
    assert.deepEqual(Object.keys(release.sources).sort(), [...sourceIds].sort());
  }
  const report = {schema:1, taxonomy_module_sha256:sha(fs.readFileSync(path.join(repo, 'assets/cell-subclasses.js'))), sources:{}};
  for (const id of sourceIds) {
    const raw = await sourceManifest(id), source = JSON.parse(raw);
    const sourceHash = sha(raw), originalHash = sha(JSON.stringify(source));
    const original = {...source, sourceDataset:id, sourceManifestSHA256:sourceHash};
    assert.equal(new Set(original.cells.map(c => c.id)).size, original.cells.length, id + ' cell IDs must be unique');
    const expected = release?.sources[id];
    if (expected) assert.equal(sourceHash, expected.source_manifest_sha256, id + ' source changed');
    const derived = await mappings.prepare(original);
    assert(mappings.isReady(derived), id + ' annotations must be ready');
    assert.equal(sha(JSON.stringify(source)), originalHash, id + ' original labels/counts/coordinates are immutable');
    assert.equal(derived.totals, original.totals, id + ' expression denominators must be unchanged');
    assert.equal(derived.genes, original.genes, id + ' gene order must be unchanged');
    const familyCounts = {}, statusCounts = {}, reasons = {};
    for (let i = 0; i < derived.cells.length; i++) {
      const c = derived.cells[i], b = broad.classify(c,id), f = fine.classify(c,id,b);
      assert.equal(c.id, original.cells[i].id, id + ' barcode order changed');
      assert(catalog.has(f.id), id + ' family missing from display catalog');
      assert.equal(f.broad_id, b.id, id + ' finer alignment changed source broad class');
      increment(familyCounts, f.id); increment(statusCounts, f.status);
      if (f.support?.validation?.reason) increment(reasons, f.support.validation.reason);
      if (f.status === 'expression-supported candidate') {
        assert.equal(c.harmonized_mapping?.validation_status, 'supported');
        assert.equal(c.harmonized_mapping?.validation?.reason, 'supported');
      }
      if (f.status === 'regenerated reference') {
        assert(c.class_bootstrapping_probability >= .8 && c.subclass_bootstrapping_probability >= .8,
          id + ' retained regenerated family does not meet the shared support threshold');
      }
    }
    const record = {source_manifest_sha256:sourceHash, n_cells:derived.cells.length,
      family_counts:ordered(familyCounts), status_counts:ordered(statusCounts), validation_reason_counts:ordered(reasons)};
    if (packets.has(id)) record.sidecar_sha256 = sha(fs.readFileSync(path.join(annotationRoot, id + '.json.gz')));
    if (expected) {
      assert.equal(record.n_cells, expected.n_cells, id + ' cell count');
      assert.deepEqual(record.family_counts, expected.family_counts, id + ' independently reviewed family counts');
      assert.deepEqual(record.status_counts, expected.status_counts, id + ' independently reviewed evidence statuses');
      if (record.sidecar_sha256) assert.equal(record.sidecar_sha256, expected.sidecar_sha256, id + ' annotation packet changed');
    }
    report.sources[id] = record;
    if (!reportOnly) console.log(id + ': ' + record.n_cells.toLocaleString() + ' nuclei, immutable joins and audited family/status counts passed');
  }
  assert.equal(Object.values(report.sources).reduce((n,s) => n+s.n_cells,0), 235004);
  if (reportOnly) console.log(JSON.stringify(report,null,2));
  else console.log('Subclass release: all 235,004 nuclei match the reviewed data and annotation release');
})().catch(error => {console.error(error);process.exitCode=1;});
