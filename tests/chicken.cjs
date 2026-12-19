'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),crypto=require('node:crypto');
const root=process.env.VPVIZ_CHICKEN_ROOT||'site/chicken-data/hecker_chicken';
const read=f=>fs.readFileSync(root+'/'+f),json=f=>JSON.parse(read(f)),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const d=json('index.json'),q=json('qc.json'),packed=read('expression.bin.gz'),raw=zlib.gunzipSync(packed);
assert.equal(sha(packed),q.expression_sha256);assert.equal(d.cells.length,119);assert.equal(d.genes.length,15119);
assert.equal(new Set(d.genes.map(x=>x.toUpperCase())).size,15119);assert.equal(raw.length,2*119*15119);
assert.equal(d.cells.filter(c=>c.cluster==='INH_1').length,60);assert.equal(d.cells.filter(c=>c.cluster==='INH_2').length,59);
assert(d.cells.every(c=>c.sample===null&&c.author_celltype===c.cluster));
const sums=new Float64Array(119),discovery=json('discovery/index.json');
const summaries=discovery.clusters.map(c=>JSON.parse(zlib.gunzipSync(read('discovery/'+c.file))));
assert.deepEqual(discovery.genes,d.genes);
for(let i=0;i<d.genes.length;i++){
 const det=[0,0],log=[0,0];for(let j=0;j<119;j++){const x=raw.readUInt16LE(2*(i*119+j)),k=d.cells[j].cluster==='INH_1'?0:1;sums[j]+=x;det[k]+=Number(x>0);log[k]+=Math.log1p(x*10000/d.totals[j]);}
 for(let k=0;k<2;k++){assert.equal(det[k],summaries[k].detected[i]);assert(Math.abs(log[k]-summaries[k].sum_log1p_cp10k[i])<1e-9)}
 if(Object.hasOwn(q.markers,d.genes[i]))assert.equal(det[0]+det[1],q.markers[d.genes[i]]);
}
assert.deepEqual(Array.from(sums),d.totals);
const u=json('umap/index.json');assert.equal(u.source_manifest_sha256,sha(read('index.json')));assert.equal(u.cell_ids_sha256,sha(JSON.stringify(d.cells.map(c=>c.id))));assert.equal(u.sha256,sha(zlib.gunzipSync(read('umap/pca.f32.gz'))));
if(process.env.VPVIZ_DATA_ONLY==='1'){console.log('Chicken data verified');process.exit(0)}
const engines=process.env.VPVIZ_LOCAL_CHROMIUM?[require('playwright').chromium]:require('./browser-engines.cjs').engines;
(async()=>{for(const engine of engines){
 const browser=await engine.launch(process.env.VPVIZ_LOCAL_CHROMIUM?{executablePath:process.env.VPVIZ_LOCAL_CHROMIUM,args:['--no-sandbox']}:{});try{
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8000/#view=1&studies=chicken&datasets=hecker_chicken&tab=UMAP&gene=GAD1&annotationScheme=original');
  assert.equal(await page.locator('button[data-species="hecker_chicken"]').isVisible(),false);
  assert.match(await page.locator('#status').innerText(),/Enable them in Settings/);
  await page.locator('#openSettings').click();await page.locator('#experimentalDatasets').check();await page.locator('#closeSettings').click();
  await page.waitForFunction(()=>document.querySelectorAll('#output canvas').length===2,{},{timeout:90000});
  assert(await page.locator('#experimentalNotice').isVisible());
  assert.equal(await page.evaluate(()=>data.cells.length),119);
  assert.equal(await page.evaluate(async()=>Array.from(await values('GAD1')).filter(x=>x>0).length),q.markers.GAD1);
  assert(await page.evaluate(()=>data.cells.every(c=>getAnnotationInfo(c,data).id==='gaba')));
  assert.equal(await page.evaluate(()=>VPVizCellClasses.classify({...data.cells[0],author_celltype:'Other'},'hecker_chicken').id),'unresolved');
  const rows=await page.evaluate(()=>compositionCounts(data,data.cells.map((_,i)=>i)));assert.equal(rows[0].counts.gaba,119);assert.equal(rows[0].samples.length,0);
  assert.match(await page.locator('[data-species="hecker_chicken"]').innerText(),/Unverified VP/);
  assert.match(await page.evaluate(()=>buildShareURL()),/hecker_chicken/);
  assert.deepEqual(errors,[]);
  console.log(engine.name()+': chicken opt-in, UMAP, expression, composition, and sharing verified');
 }finally{await browser.close()}
}})().catch(e=>{console.error(e);process.exit(1)});
