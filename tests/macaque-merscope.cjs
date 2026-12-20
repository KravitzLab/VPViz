'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib');
const root=process.env.VPVIZ_MACAQUE_MERSCOPE_ROOT||'site/macaque-merscope-data/hmba_macaque_merscope/';
const read=f=>JSON.parse(fs.readFileSync(root+f));
const d=read('index.json'),qc=read('qc.json');
assert.equal(d.dataset_id,'hmba_macaque_merscope');assert.equal(d.species,'macaque');
assert.equal(qc.candidate_cells,11183);assert.equal(qc.source_qc_pass_cells,11032);
assert.equal(d.cells.length,11032);assert.equal(qc.qc_pass_cells,d.cells.length);
assert.equal(d.genes.length,300);assert.equal(qc.genes_roundtrip_verified,300);
assert.equal(new Set(d.cells.map(c=>c.id)).size,d.cells.length);
assert.equal(new Set(d.cells.map(c=>c.section)).size,2);
assert(d.cells.every(c=>c.region==='VeP'&&c.sample==='QM23.50.001'&&c.sex==='male'&&Number.isFinite(c.spatial_x)&&Number.isFinite(c.spatial_y)));
const totals=new Uint32Array(d.cells.length),positive={};
for(let g=0;g<d.genes.length;g++){
 const bytes=zlib.gunzipSync(fs.readFileSync(root+'genes/'+g+'.bin.gz'));assert.equal(bytes.length%4,0);const n=bytes.length/4;let prev=-1;positive[d.genes[g]]=n;
 for(let j=0;j<n;j++){const i=bytes.readUInt16LE(j*2),x=bytes.readUInt16LE((j+n)*2);assert(i>prev&&i<totals.length&&x>0);totals[i]+=x;prev=i}
}
assert.deepEqual(Array.from(totals),d.totals);
for(const [g,n] of Object.entries(qc.marker_detected))assert.equal(positive[g],n);
assert.deepEqual(qc.marker_detected,{GAD2:2965,SLC17A6:1373,DRD1:1340,DRD2:2562,CHAT:1994,LHX6:1823});
assert(d.genes.includes('DRD2'));assert(d.genes.includes('GAD2'));assert(d.genes.includes('LHX6'));assert(!d.genes.includes('INSR'));assert(!d.genes.includes('GAD1'));
assert.equal(Object.values(qc.section_counts).reduce((a,b)=>a+b,0),11032);
const classes=require('../assets/cell-classes.js'),types={};
for(const c of d.cells){const type=classes.classify(c,d.dataset_id).id;types[type]=(types[type]||0)+1}
assert(types.gaba>0&&types.oligo>0&&types.astro>0&&types.chol>0);
assert.equal(Object.values(types).reduce((a,b)=>a+b,0),11032);
console.log('Macaque MERSCOPE reviewed broad classes',types);
if(process.env.VPVIZ_DATA_ONLY==='1'){console.log('Macaque MERSCOPE sparse counts and anatomy verified');process.exit(0)}
const {engines}=require('./browser-engines.cjs');
(async()=>{for(const engine of engines){
 const browser=await engine.launch();
 try{
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const g=d.genes.includes('DRD1')?'DRD1':d.genes[0];
  await page.goto('http://127.0.0.1:8000/#'+new URLSearchParams({view:'1',studies:'macaque-merscope',datasets:d.dataset_id,tab:'Spatial',gene:g}));
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('11,032 cells'),{},{timeout:120000});
  assert.equal(await page.locator('.spatial-section canvas').count(),2);
  assert(await page.locator('#study-macaque-merscope').isChecked());
  assert.equal(await page.evaluate(()=>data.genes.length),300);
  assert.equal(await page.evaluate(async g=>Array.from(await values(g)).filter(x=>x>0).length,g),positive[g]);
  assert.equal(await page.evaluate(()=>profileUnit(data)),'cells');
  assert.deepEqual(errors,[]);
  console.log(engine.name()+': Macaque MERSCOPE exact counts, spatial sections and dataset selection passed');
 }finally{await browser.close()}
}})().catch(e=>{console.error(e);process.exit(1)});
