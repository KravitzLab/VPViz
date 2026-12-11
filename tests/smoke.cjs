const {chromium,firefox}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 for(const engine of [chromium,firefox]){
  const browser=await engine.launch({headless:true});
  try{
   const page=await browser.newPage({acceptDownloads:true});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:8000/');
   await page.waitForFunction(()=>document.querySelectorAll('#output canvas').length===2,{},{timeout:60000});
   assert.match(await page.locator('#status').innerText(),/38,130 nuclei/);
   assert.equal(await page.locator('#dark').isChecked(),true);
   assert.equal(await page.locator('html').evaluate(e=>getComputedStyle(e).colorScheme),'dark');
   await page.getByRole('button',{name:'Data',exact:true}).click();
   await page.waitForSelector('#output tbody tr');
   const rows=await page.locator('#output tbody tr').evaluateAll(rs=>rs.map(r=>Array.from(r.cells,c=>c.textContent)));
   assert.equal(rows.reduce((s,r)=>s+Number(r[2]),0),38130);
   assert.equal(Math.round(rows.reduce((s,r)=>s+Number(r[2])*Number(r[4])/100,0)),4292);
   await page.locator('#cluster').selectOption('Drd2_Pdzd2');
   await page.waitForFunction(()=>document.querySelectorAll('#output tbody tr').length===1);
   assert.match(await page.locator('#status').innerText(),/3,047 nuclei/);
   await page.locator('#cluster').selectOption('');
   await page.getByRole('button',{name:'Dot plot',exact:true}).click();
   await page.waitForFunction(()=>document.querySelectorAll('#output tbody tr').length===108);
   assert.equal(await page.locator('#output canvas').count(),1);
   await page.getByRole('button',{name:'Co-expression',exact:true}).click();
   await page.waitForFunction(()=>document.querySelectorAll('#output tbody tr').length===27 && document.querySelector('#output th:nth-child(3)')?.textContent==='both_positive_pct');
   const sums=await page.locator('#output tbody tr').evaluateAll(rs=>rs.map(r=>Array.from(r.cells).slice(2).reduce((s,c)=>s+Number(c.textContent),0)));
   assert(sums.every(s=>Math.abs(s-100)<0.001));
   const download=page.waitForEvent('download');await page.getByRole('button',{name:'Download CSV'}).click();assert.equal((await download).suggestedFilename(),'VPViz-summary.csv');
   await page.locator('#dark').uncheck();
   assert.equal(await page.locator('html').evaluate(e=>e.style.colorScheme),'light');
   await page.locator('#dark').check();
   assert.equal(await page.locator('html').evaluate(e=>e.style.colorScheme),'dark');
   await page.getByRole('button',{name:'Violin',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('#output h3')?.textContent.includes('expression distribution'));
   await page.locator('#sex').selectOption('female');
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('17,928 nuclei'));
   await page.locator('#sex').selectOption('');
   await page.locator('#positive').fill('Drd2');
   await page.locator('#run').click();
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('4,292 nuclei'));
   await page.locator('#negative').fill('Drd2');
   await page.locator('#run').click();
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('No nuclei selected'));
   assert.deepEqual(errors,[]);
   console.log(engine.name()+': mouse UMAP, Drd2 detection, cluster filter, dot plot, co-expression, CSV and dark mode passed');
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exit(1)});
