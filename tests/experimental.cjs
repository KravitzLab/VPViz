'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),crypto=require('node:crypto');
const root=process.env.VPVIZ_POGONA_ROOT||'site/pogona-data/hain_pogona';
const d=JSON.parse(fs.readFileSync(root+'/index.json')),q=JSON.parse(fs.readFileSync(root+'/qc.json')),packed=fs.readFileSync(root+'/expression.bin.gz'),raw=zlib.gunzipSync(packed);
assert.equal(crypto.createHash('sha256').update(packed).digest('hex'),q.expression_sha256);
assert.equal(d.cells.length,113);assert.equal(new Set(d.cells.map(c=>c.sample)).size,6);assert.equal(d.genes.length,21217);assert.equal(raw.length,4*113*21217);
const sums=new Float64Array(113);
for(let i=0;i<d.genes.length;i++){let n=0;for(let j=0;j<113;j++){const x=raw.readFloatLE(4*(i*113+j));assert(Number.isFinite(x)&&x>=0);sums[j]+=Math.expm1(x);n+=x>0}if(Object.hasOwn(q.markers,d.genes[i]))assert.equal(n,q.markers[d.genes[i]])}
assert(sums.every(x=>Math.abs(x-10000)<0.01));
if(process.env.VPVIZ_DATA_ONLY==='1'){console.log('Pogona bundle verified');process.exit(0)}
const engines=process.env.VPVIZ_LOCAL_CHROMIUM?[require('playwright').chromium]:require('./browser-engines.cjs').engines;
(async()=>{for(const engine of engines){
 const browser=await engine.launch(process.env.VPVIZ_LOCAL_CHROMIUM?{executablePath:process.env.VPVIZ_LOCAL_CHROMIUM,args:['--no-sandbox']}:{});
 try{
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const base='http://127.0.0.1:8000/',url=base+'#view=1&studies=pogona&datasets=hain_pogona&tab=UMAP&gene=GAD1&annotationScheme=original';
  await page.goto(url);
  assert.equal(await page.locator('#experimentalDatasets').isChecked(),false);
  assert.equal(await page.locator('button[data-species="hain_pogona"]').isVisible(),false);
  assert.equal(await page.locator('button[data-species="wang_axolotl"]').isVisible(),false);
  assert.match(await page.locator('#status').innerText(),/Enable them in Settings/);
  await page.locator('#openSettings').click();
  await page.locator('#experimentalDatasets').check();
  await page.locator('#closeSettings').click();
  await page.waitForFunction(()=>document.querySelectorAll('#output canvas').length===2,{},{timeout:90000});
  assert.equal(await page.evaluate(()=>data.cells.length),113);
  assert(await page.locator('#experimentalNotice').isVisible());
  assert.equal(await page.evaluate(async()=>Array.from(await values('GAD1')).filter(x=>x>0).length),95);
  assert(await page.evaluate(()=>data.cells.every(c=>getAnnotationInfo(c,data).id==='gaba'&&getAnnotationInfo(c,data).sourceLabel==='TEGABA11')));
  assert.equal(await page.evaluate(()=>VPVizCellClasses.classify({...data.cells[0],cluster:'Other cluster'},'hain_pogona').id),'unresolved');
  assert.deepEqual(await page.evaluate(()=>sampleComparisonOrder.filter(inhibitorySelectionId)),['lamanna_lamprey','tibi_goldfish','pandey_zebrafish','hain_pogona','hecker_chicken']);
  await page.getByRole('button',{name:'Cross-species',exact:true}).click();
  await page.locator('#crossCompositionMode').click();
  await page.locator('.composition-excluded-row[data-dataset="hain_pogona"]').waitFor();
  assert.match(await page.locator('.composition-excluded').innerText(),/113 selected profiles/);
  assert.equal(await page.locator('.composition-row').count(),0);
  assert.equal(await page.locator('.composition-samples canvas').count(),0);
  assert.equal(await page.locator('.composition-bars').evaluate(e=>JSON.parse(e.dataset.compositionRows).length),0);
  await page.locator('.sample-data-details summary').click();
  assert.match(await page.locator('.sample-data-details tbody').innerText(),/Excluded/);
  await page.getByRole('button',{name:'UMAP',exact:true}).click();
  await page.waitForFunction(()=>document.querySelectorAll('#output canvas').length===2);
  // Verify cross-species display order and the actual canvas label, including unavailable rows.
  const display=await page.evaluate(()=>{
   const labels=[],original=CanvasRenderingContext2D.prototype.fillText;
   CanvasRenderingContext2D.prototype.fillText=function(text,...args){labels.push(String(text));return original.call(this,text,...args)};
   try{
    const panel=document.createElement('div');
    drawSampleComparison(panel,'GAD1',sampleComparisonOrder.map(id=>({id,samples:[],reason:'Not measured'})));
    return {order:sampleComparisonOrder,labels,aria:panel.querySelector('canvas').getAttribute('aria-label')};
   }finally{CanvasRenderingContext2D.prototype.fillText=original}
  });
  assert.deepEqual(display.order,['lamanna_lamprey','tibi_goldfish','pandey_zebrafish','wang_axolotl','hain_pogona','hecker_chicken','mouse','allen_mouse_merfish','zhang_mouse_merfish','ottenheimer_mouse','ottenheimer_rat','hmba_marmoset_xenium','macaque','hmba_macaque','baboon','human']);
  const selectorOrder=['mouse','allen_mouse_merfish','zhang_mouse_merfish','ottenheimer_mouse','ottenheimer_rat','hmba_marmoset_xenium','macaque','hmba_macaque','baboon','human','lamanna_lamprey','tibi_goldfish','pandey_zebrafish','wang_axolotl','hain_pogona','hecker_chicken'];
  assert.deepEqual(await page.evaluate(()=>tileOrder),selectorOrder);
  assert.deepEqual(await page.locator('.species-stops button[data-species]').evaluateAll(es=>es.map(e=>e.dataset.species)),selectorOrder);
  assert.equal(display.labels.filter(x=>x==='Unverified VP').length,6);
  for(const species of ['Lamprey','Goldfish','Zebrafish','Axolotl','Bearded dragon','Chicken'])assert.equal(display.labels[display.labels.indexOf(species)+2],'Unverified VP');
  assert.match(display.aria,/Axolotl · Wang · candidate pallidal \(Unverified VP\)/);
  assert.match(display.aria,/Bearded dragon · Hain · candidate pallidal \(Unverified VP\)/);
  await page.reload();await page.waitForFunction(()=>document.querySelectorAll('#output canvas').length===2,{},{timeout:90000});
  assert(await page.locator('#experimentalDatasets').isChecked());
  await page.locator('#openSettings').click();
  await page.locator('#experimentalDatasets').uncheck();
  await page.locator('#closeSettings').click();
  assert.equal(await page.locator('button[data-species="hain_pogona"]').isVisible(),false);
  assert.equal(await page.evaluate(()=>activeDatasets.has('hain_pogona')),false);
  assert.equal(await page.evaluate(()=>sourceDatasets.includes('wang_axolotl')),false);
  assert.equal(await page.locator('#experimentalNotice').isVisible(),false);
  assert.deepEqual(errors,[]);
  console.log(engine.name()+': default gate, explicit opt-in, expression, persistence and removal verified');
 }finally{await browser.close()}
}})().catch(e=>{console.error(e);process.exit(1)});
