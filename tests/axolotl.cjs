'use strict';
const {engines}=require('./browser-engines.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib');
const root=(process.env.VPVIZ_AXOLOTL_ROOT||'site/axolotl-data/wang_axolotl')+'/';
const d=JSON.parse(fs.readFileSync(root+'index.json')),q=JSON.parse(fs.readFileSync(root+'qc.json'));
assert.equal(q.qc_pass_cells,667);assert.equal(q.source_cells,7566);assert.equal(q.donors,1);
assert.equal(d.genes.length,18876);assert.equal(d.native_gene_ids.length,18876);
assert.equal(new Set(d.genes.map(g=>g.toUpperCase())).size,18876);
assert(d.cells.every(c=>c.spatial_cluster==='4'&&c.region==='Lateral_medial_forebrain_bundle'&&c.sample==='Adult A'&&c.celltype==='Unclassified'));
assert.equal(d.spatial_context.length,7566);assert.equal(d.spatial_context.filter(p=>p[2]).length,667);
const totals=new Uint32Array(d.cells.length),detections={};
for(let g=0;g<d.genes.length;g++){
 const bytes=zlib.gunzipSync(fs.readFileSync(root+'genes/'+g+'.bin.gz')),n=bytes.length/4;assert(Number.isInteger(n));let prev=-1;
 for(let j=0;j<n;j++){const i=bytes.readUInt16LE(j*2),x=bytes.readUInt16LE((j+n)*2);assert(i>prev&&i<totals.length&&x>0);totals[i]+=x;prev=i}
 if(['GAD1','LHX6','LHX8','NKX2-1','PPP1R1B'].includes(d.genes[g]))detections[d.genes[g]]=n;
}
assert.deepEqual(Array.from(totals),d.totals);
assert.deepEqual(detections,{GAD1:513,LHX6:307,LHX8:366,'NKX2-1':77,PPP1R1B:9});
if(process.env.VPVIZ_AXOLOTL_DATA_ONLY==='1'){console.log('Axolotl sparse count and marker validation passed');process.exit(0)}
const base='http://127.0.0.1:8000/#view=1&studies=axolotl&datasets=wang_axolotl';
(async()=>{for(const engine of engines){
 const browser=await engine.launch();
 try{
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('vpviz-experimental-datasets','true'));
  await page.goto(base+'&tab=UMAP&gene=GAD1&annotationScheme=original');
  await page.waitForFunction(()=>document.querySelectorAll('#output canvas').length===2,{},{timeout:90000});
  assert.equal(await page.evaluate(()=>data.cells.length),667);
  assert.equal(await page.locator('#study-axolotl').isChecked(),true);
  assert.equal(await page.locator('#count-wang_axolotl').textContent(),'667 cells');
  await page.locator('label[for="study-axolotl"] .study-species-short').hover();
  assert(await page.locator('#study-axolotl-details').isVisible());
  assert.match(await page.locator('#study-axolotl-details').innerText(),/667 cells/);
  assert.match(await page.locator('#datasetWarningButton').innerText(),/Candidate pallidum/);
  const expected={gaba:337,other_transmitter:238,ependymal:55,vascular:13,immune:9,immature:8,glut:4,oligo:3};
  const typed=await page.evaluate(()=>data.cells.reduce((m,c)=>{const info=getAnnotationInfo(c,data);if(!info.sourceLabel)throw Error('Missing source annotation');m[info.id]=(m[info.id]||0)+1;return m},{}));
  assert.deepEqual(typed,expected);
  assert(await page.evaluate(()=>data.cells.every(c=>c.celltype==='Unclassified'&&c.cluster.startsWith('Seurat '))));
  assert.equal(await page.evaluate(()=>VPVizCellClasses.classify({...data.cells[0],id:'CELL.unknown'},'wang_axolotl').id),'unresolved');
  assert.equal(await page.evaluate(()=>VPVizCellClasses.classify({...data.cells[0],section:'Wrong section'},'wang_axolotl').id),'unresolved');
  await page.getByRole('button',{name:'Cross-species',exact:true}).click();
  await page.locator('#crossCompositionMode').click();
  await page.waitForFunction(()=>document.querySelector('.composition-bars'));
  const composition=await page.locator('.composition-bars').evaluate(e=>JSON.parse(e.dataset.compositionRows));
  assert.equal(composition[0].total,667);
  for(const [id,count] of Object.entries(expected))assert.equal(composition[0].counts[id],count);
  assert.equal(composition[0].counts.unresolved,0);
  await page.getByRole('button',{name:'Spatial',exact:true}).click();
  await page.waitForFunction(()=>document.querySelectorAll('.spatial-section canvas').length===1);
  assert.match(await page.locator('.spatial-dataset').innerText(),/not validated VP/);
  assert.match(await page.locator('#selectionSummary').innerText(),/667 \/ 667/);
  await page.goto(base+'&tab=Dot%20plot&gene=GAD1&multi=GAD1,LHX6,LHX8&annotationScheme=original');await page.reload();
  await page.waitForFunction(()=>document.querySelector('#output canvas')||document.querySelector('#output table'),{},{timeout:90000});
  assert.equal(await page.evaluate(()=>data.cells.length),667);
  assert.deepEqual(errors,[]);
  console.log(engine.name()+': axolotl candidate raw counts, share URL, UMAP, author classes, composition, spatial context and dot plot verified');
 }finally{await browser.close()}
}})().catch(e=>{console.error(e);process.exit(1)});

