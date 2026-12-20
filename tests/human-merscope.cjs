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
  assert.deepEqual(errors,[]);
  console.log(engine.name()+': Human MERSCOPE exact counts, spatial sections and dataset selection passed');
 }finally{await browser.close()}
}})().catch(e=>{console.error(e);process.exit(1)});
