'use strict';
const assert=require('node:assert/strict');
const engines=process.env.VPVIZ_LOCAL_CHROMIUM?[require('playwright').chromium]:require('./browser-engines.cjs').engines;
const archived=['lamanna_lamprey','tibi_goldfish','pandey_zebrafish','wang_axolotl','hain_pogona','hecker_chicken'];
const order=['mouse','allen_mouse_merfish','zhang_mouse_merfish','ottenheimer_mouse','ottenheimer_rat','hmba_marmoset_xenium','macaque','hmba_macaque','hmba_macaque_merscope','baboon','human','hmba_human_merscope'];
(async()=>{for(const engine of engines){
 const browser=await engine.launch(process.env.VPVIZ_LOCAL_CHROMIUM?{executablePath:process.env.VPVIZ_LOCAL_CHROMIUM,args:['--no-sandbox']}:{});
 try{
  const page=await browser.newPage(),errors=[],candidateRequests=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(archived.some(id=>r.url().includes('/'+id+'/')))candidateRequests.push(r.url())});
  await page.addInitScript(()=>localStorage.setItem('vpviz-experimental-datasets','true'));
  await page.goto('http://127.0.0.1:8000/#view=1&studies=yang,pogona&datasets=mouse,hain_pogona&tab=UMAP&gene=GAD1');
  await page.waitForFunction(()=>typeof tileOrder!=='undefined'&&tileOrder.length===12);
  assert(await page.locator('#archivedShareNotice').isVisible());
  assert.equal(await page.locator('#experimentalDatasets').count(),0);
  assert.deepEqual(await page.evaluate(()=>tileOrder),order);
  assert.deepEqual(await page.evaluate(()=>sampleComparisonOrder),order);
  assert.deepEqual(await page.locator('.species-stops button[data-species]').evaluateAll(es=>es.map(e=>e.dataset.species)),order);
  for(const id of archived){
   assert.equal(await page.evaluate(id=>Object.hasOwn(datasetSources,id),id),false);
   assert.equal(await page.evaluate(id=>activeDatasets.has(id),id),false);
   assert.equal(await page.evaluate(async id=>{try{await manifest(id);return false}catch(e){return /Archived dataset/.test(e.message)}},id),true);
  }
  assert.equal(await page.evaluate(()=>localStorage.getItem('vpviz-experimental-datasets')),null);
  assert.deepEqual(candidateRequests,[]);
  assert.deepEqual(errors,[]);
  console.log(engine.name()+': archived datasets excluded from registry, tiles, comparison order and legacy URLs');
 }finally{await browser.close()}
}})().catch(e=>{console.error(e);process.exit(1)});
