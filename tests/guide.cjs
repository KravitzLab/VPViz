const {engines}=require('./browser-engines.cjs');
const assert=require('node:assert/strict');
(async()=>{for(const engine of engines){const browser=await engine.launch({headless:true});try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:8000/#view=1&studies=yang&datasets=mouse&tab=UMAP&gene=Drd2');
 await page.waitForFunction(()=>document.querySelectorAll('#output canvas').length===2,{},{timeout:60000});
 const original=await page.locator('#gene').inputValue();
 await page.locator('#openGuide').click();
 await page.getByRole('heading',{name:'VPViz user guide'}).waitFor();
 await page.locator('#guideSearch').fill('immune');
 await page.waitForFunction(()=>!!document.querySelector('#guideContent [data-page="caveats"]'));
 await page.locator('#guideContent [data-page="caveats"]').click();
 await page.getByRole('heading',{name:'Scientific caveats',exact:true}).waitFor();
 assert.match(await page.locator('#guideContent').innerText(),/dissection is not a cell's address/);
 assert.match(await page.locator('#guideContent').innerText(),/not itself proof of contamination/);
 await page.locator('#guideHome').click();await page.locator('#guideContent [data-page="examples"]').click();
 await page.waitForFunction(()=>document.querySelectorAll('#guideContent a[data-example]').length===10);
 const url=await page.locator('#guideContent a[data-example="Dopamine receptor overlays"]').getAttribute('href');
 const linked=await browser.newPage();try{await linked.goto(url);await linked.waitForFunction(()=>data?.parts?.length===3&&document.querySelectorAll('#output canvas').length===6,{},{timeout:60000});assert.equal(await linked.locator('#gene').inputValue(),'Drd1');assert.equal(await linked.locator('#overlayGenes').inputValue(),'Drd2')}finally{await linked.close()}
 await page.locator('#guideClose').click();assert.equal(await page.locator('#gene').inputValue(),original);
 await page.getByRole('button',{name:'Dot plot',exact:true}).click();await page.locator('#plotGuide').click();
 await page.locator('#vpGuide').getByRole('heading',{name:'Dot plot',exact:true}).waitFor();
 await page.waitForFunction(()=>{const img=document.querySelector('#guideContent img');return img?.complete&&img.naturalWidth>0});
 await page.keyboard.press('Escape');assert.equal(await page.locator('#vpGuide').evaluate(e=>e.open),false);
 await page.setViewportSize({width:390,height:844});await page.locator('#openGuide').click();assert(await page.locator('#vpGuide').evaluate(e=>e.scrollWidth<=e.clientWidth+1));await page.locator('#guideClose').click();
 assert.deepEqual(errors,[]);console.log(engine.name()+': searchable guide, caveats, contextual help, example URL and mobile layout passed');
 }finally{await browser.close()}}})().catch(e=>{console.error(e);process.exit(1)});