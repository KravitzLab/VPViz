'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib');
const root=process.env.VPVIZ_MERSCOPE_ROOT||'site/human-merscope-data/hmba_human_merscope/';
const read=f=>JSON.parse(fs.readFileSync(root+f));
const d=read('index.json'),qc=read('qc.json');
assert.equal(d.dataset_id,'hmba_human_merscope');
assert.equal(qc.candidate_cells,70814);assert.equal(qc.source_qc_pass_cells,47047);
assert.equal(d.cells.length,47047);assert.equal(qc.qc_pass_cells,d.cells.length);
assert.equal(d.genes.length,299);assert.equal(qc.genes_roundtrip_verified,299);
assert.equal(new Set(d.cells.map(c=>c.id)).size,d.cells.length);
assert.equal(new Set(d.cells.map(c=>c.section)).size,3);
assert(d.cells.every(c=>c.region==='VeP'&&c.sample==='H22.30.001'&&c.sex==='female'&&Number.isFinite(c.spatial_x)&&Number.isFinite(c.spatial_y)));
const totals=new Uint32Array(d.cells.length),positive={};
for(let g=0;g<d.genes.length;g++){
 const bytes=zlib.gunzipSync(fs.readFileSync(root+'genes/'+g+'.bin.gz'));assert.equal(bytes.length%4,0);const n=bytes.length/4;let prev=-1;positive[d.genes[g]]=n;
 for(let j=0;j<n;j++){const i=bytes.readUInt16LE(j*2),x=bytes.readUInt16LE((j+n)*2);assert(i>prev&&i<totals.length&&x>0);totals[i]+=x;prev=i}
}
assert.deepEqual(Array.from(totals),d.totals);
for(const [g,n] of Object.entries(qc.marker_detected))assert.equal(positive[g],n);
assert.equal(positive.DRD1,5106);assert.equal(positive.SLC17A6,1441);assert(!d.genes.includes('DRD2'));assert(!d.genes.includes('INSR'));
assert.equal(Object.values(qc.section_counts).reduce((a,b)=>a+b,0),47047);
if(process.env.VPVIZ_DATA_ONLY==='1'){console.log('Human MERSCOPE sparse counts and anatomy verified');process.exit(0)}
const {engines}=require('./browser-engines.cjs');
(async()=>{for(const engine of engines){
 const browser=await engine.launch();
 try{
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const g=d.genes.includes('DRD1')?'DRD1':d.genes[0];
  await page.goto('http://127.0.0.1:8000/#'+new URLSearchParams({view:'1',studies:'human-merscope',datasets:d.dataset_id,tab:'Spatial',gene:g}));
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('47,047 cells'),{},{timeout:120000});
  assert.equal(await page.locator('.spatial-section canvas').count(),3);
  assert(await page.locator('#study-human-merscope').isChecked());
  assert.equal(await page.evaluate(()=>data.genes.length),299);
  assert.equal(await page.evaluate(async g=>Array.from(await values(g)).filter(x=>x>0).length,g),positive[g]);
  assert.equal(await page.evaluate(()=>profileUnit(data)),'cells');
  // Mouse measures both DRD1 and GAD2; human MERSCOPE measures only DRD1.
  const mixed=new URL('http://127.0.0.1:8000/');
  mixed.hash=new URLSearchParams({view:'1',studies:'yang,human-merscope',datasets:'mouse,hmba_human_merscope',tab:'Co-expression',gene:'DRD1',second:'GAD2'}).toString();
  await page.goto(mixed.href);await page.reload();
  await page.waitForFunction(()=>document.querySelector('.coexpression-score')?.dataset.total==='38130',{},{timeout:120000});
  assert.equal(await page.locator('.coexpression-card').count(),2);
  const mouseCard=page.locator('.coexpression-card[data-dataset="mouse"]'),humanCard=page.locator('.coexpression-card[data-dataset="hmba_human_merscope"]');
  assert.match(await humanCard.innerText(),/Not measured in Human/);
  assert.equal(await humanCard.locator('canvas').count(),0);
  assert.equal(await humanCard.locator('.coexpression-score').getAttribute('data-total'),'0');
  assert.equal(await mouseCard.locator('canvas').count(),1);
  const compare=await page.evaluate(async()=>{
   const a=await plotValues(resolvePlot('DRD1')),b=await plotValues(resolvePlot('GAD2')),p=data.parts.find(p=>p.id==='mouse'),h=data.parts.find(p=>p.id==='hmba_human_merscope');
   return {shared:resolve('GAD2')??null,eligible:measuredIndices([...Array(data.cells.length).keys()],[a,b]).length,missing:b.subarray(h.offset,h.offset+h.d.cells.length).every(Number.isNaN),both:[...b.subarray(p.offset,p.offset+p.d.cells.length)].filter((v,i)=>v>0&&a[i+p.offset]>0).length};
  });
  assert.equal(compare.shared,null);assert.equal(compare.eligible,38130);assert(compare.missing);
  assert.equal(Number(await mouseCard.locator('.coexpression-score').getAttribute('data-both')),compare.both);
  await page.locator('#gene').fill('GAD2');await page.locator('#second').fill('DRD1');await page.locator('#second').press('Tab');
  await page.waitForFunction(()=>document.querySelector('.coexpression-card h3')?.textContent.toLowerCase()==='gad2 × drd1');
  assert.equal(await mouseCard.locator('.coexpression-score').getAttribute('data-total'),'38130');
  await page.getByRole('button',{name:'UMAP',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.compare-tile[data-species="hmba_human_merscope"][data-row="expression"]')?.textContent.includes('Not measured'));
  assert.equal(await page.locator('.compare-tile[data-species="mouse"][data-row="expression"] canvas').count(),1);
  // A partially measured overlay should render the measured gene, not hide the dataset.
  await page.locator('#gene').fill('DRD1');await page.locator('#overlayGenes').fill('GAD2');await page.locator('#overlayGenes').press('Tab');
  await page.waitForFunction(()=>document.querySelector('.compare-tile[data-species="hmba_human_merscope"][data-row="expression"] canvas')&&document.querySelector('.compare-tile[data-species="hmba_human_merscope"][data-row="expression"] .umap-missing')?.textContent.toUpperCase().includes('GAD2'));
  assert.equal(await page.locator('.compare-tile[data-species="mouse"][data-row="expression"] canvas').count(),1);
  assert.match(await page.locator('.compare-tile[data-species="hmba_human_merscope"][data-row="expression"] h3').innerText(),/DRD1/i);
  // Single targeted dataset: unavailable overlays cannot prevent rendering.
  const single=new URL('http://127.0.0.1:8000/');
  single.hash=new URLSearchParams({view:'1',studies:'human-merscope',datasets:d.dataset_id,tab:'UMAP',gene:'DRD1',overlayGenes:'DRD2'}).toString();
  await page.goto(single.href);await page.reload();
  await page.waitForFunction(()=>document.querySelectorAll('#output canvas').length===2&&document.querySelector('.umap-missing')?.textContent.includes('DRD2'),{},{timeout:120000});
  assert.match(await page.locator('#status').innerText(),/Not measured.*DRD2/i);
  await page.locator('#gene').fill('DRD2');await page.locator('#overlayGenes').fill('');await page.locator('#overlayGenes').press('Tab');
  await page.waitForFunction(()=>document.querySelectorAll('#output canvas').length===1&&document.querySelector('#output .empty-plot')?.textContent.includes('DRD2'));
  // Restore the mixed view and the original comparison gene for the other plot tests.
  mixed.hash=new URLSearchParams({view:'1',studies:'yang,human-merscope',datasets:'mouse,hmba_human_merscope',tab:'UMAP',gene:'GAD2'}).toString();
  await page.goto(mixed.href);await page.reload();
  await page.waitForFunction(()=>document.querySelector('.compare-tile[data-species="hmba_human_merscope"][data-row="expression"]')?.textContent.includes('Not measured'),{},{timeout:120000});
  await page.getByRole('button',{name:'Violin',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('.compact-violin')&&document.querySelector('#output table')?.textContent.includes('Not measured'));
  assert.match(await page.locator('#output table').textContent(),/Not measured/);
  await page.getByRole('button',{name:'Dot plot',exact:true}).click();
  await page.locator('#multi').fill('DRD1,GAD2');await page.locator('#multi').press('Tab');
  await page.waitForFunction(()=>document.querySelector('#output table')?.textContent.includes('Not measured'));
  await page.getByRole('button',{name:'Cross-species',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('canvas[data-sample-comparison]')?.dataset.sampleComparison.includes('Not measured'));
  const sampleRows=await page.locator('canvas[data-sample-comparison]').evaluate(c=>JSON.parse(c.dataset.sampleComparison));
  assert.equal(sampleRows.find(r=>r.id==='hmba_human_merscope').reason,'Not measured');
  assert(sampleRows.find(r=>r.id==='mouse').samples.length);
  // A valid gene with partial coverage is not a validation error.
  assert.match(await page.locator('#geneWarning').textContent(),/Measured in 1 of 2 datasets/);
  assert.notEqual(await page.locator('#gene').getAttribute('aria-invalid'),'true');
  await page.locator('#gene').fill('drd2');await page.locator('#gene').press('Tab');
  await page.waitForFunction(()=>document.querySelector('.sample-right-panel h3')?.textContent.toLowerCase().startsWith('drd2 ·')&&document.querySelector('canvas[data-sample-comparison]')?.dataset.sampleComparison.includes('Not measured'));
  const drd2Rows=await page.locator('canvas[data-sample-comparison]').evaluate(c=>JSON.parse(c.dataset.sampleComparison));
  assert.equal(drd2Rows.find(r=>r.id==='hmba_human_merscope').reason,'Not measured');
  assert(drd2Rows.find(r=>r.id==='mouse').samples.length);
  assert.notEqual(await page.locator('#gene').getAttribute('aria-invalid'),'true');
  assert.deepEqual(errors,[]);
  console.log(engine.name()+': Human MERSCOPE exact counts, spatial sections and dataset selection passed');
 }finally{await browser.close()}
}})().catch(e=>{console.error(e);process.exit(1)});
