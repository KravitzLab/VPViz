const {chromium,firefox}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const expected={mouse:38130,macaque:49542,baboon:57724};
(async()=>{
 for(const engine of [chromium,firefox]){
  const browser=await engine.launch();
  try{
   const page=await browser.newPage();
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:8000/');
   for(const species of ['mouse','macaque','baboon','mouse']){
    const d=JSON.parse(fs.readFileSync('site/data/'+species+'/index.json'));
    const qc=JSON.parse(fs.readFileSync('site/data/'+species+'/qc.json'));
    assert.equal(d.cells.length,expected[species]);
    assert.equal(qc.genes_roundtrip_verified,d.genes.length);
    await page.locator('button[data-species="'+species+'"]').click();
    assert.equal(await page.locator('#speciesSlider').inputValue(),String(['mouse','macaque','baboon'].indexOf(species)));
    assert.equal(await page.locator('button[data-species="'+species+'"]').getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('button[data-species][aria-pressed="true"]').count(),1);
    await page.waitForFunction(({species,n})=>document.querySelector('#status').textContent.startsWith(species+' · '+n.toLocaleString()+' nuclei')&&document.querySelectorAll('#output canvas').length===2,{species,n:expected[species]},{timeout:60000});
    const gene=d.genes.find(g=>g.toLowerCase()==='drd2')||d.genes[0];
    await page.locator('#gene').fill(gene);
    await page.locator('#run').click();
    await page.waitForFunction(g=>document.querySelectorAll('#output h3')[1]?.textContent.startsWith(g+' ·'),gene);
    console.log(engine.name(),species,d.cells.length,d.genes.length,'passed');
   }
   await page.locator('#speciesSlider').focus();
   await page.locator('#speciesSlider').press('ArrowRight');
   await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('macaque · 49,542 nuclei')&&document.querySelectorAll('#output canvas').length===2,{},{timeout:60000});
   assert.equal(await page.locator('#speciesSlider').getAttribute('aria-valuetext'),'Macaque');
   await page.locator('#speciesSlider').press('Home');
   await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('mouse · 38,130 nuclei')&&document.querySelectorAll('#output canvas').length===2,{},{timeout:60000});
   assert.deepEqual(errors,[]);
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exit(1)});
