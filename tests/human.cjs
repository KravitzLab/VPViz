const {engines}=require('./browser-engines.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs'),zlib=require('node:zlib');
const root=(process.env.VPVIZ_TEST_DATA||'site/data').replace(/\/$/,'')+'/';
(async()=>{
 const marker=fs.existsSync(root+'human-version.json')?'human-version.json':'version.json';
 const version=JSON.parse(fs.readFileSync(root+marker));
 if(!version.human?.verified){assert(!process.env.VPVIZ_REQUIRE_HUMAN,'Verified human release is required');console.log('Human release not published; skipping human integration tests');return}
 const macaqueRelease=version.datasets?.hmba_macaque;
 const hasMacaque=macaqueRelease?.verified===true;
 const sourceIds=['mouse','macaque',...(hasMacaque?['hmba_macaque']:[]),'baboon','human'];
 const combinedCount=170851+(hasMacaque?macaqueRelease.nuclei:0);
 const macaque=hasMacaque?JSON.parse(fs.readFileSync(root+'hmba_macaque/index.json')):null;
 const oligoCount=53344+(macaque?macaque.cells.filter(c=>c.celltype==='OPC-Oligo'&&c.neuronal_celltype==='Oligodendrocyte').length:0);
 for(const engine of engines){
  const browser=await engine.launch();
  try{
   const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:8000/');
   await page.locator('#annotationScheme').selectOption('original');
   await page.waitForFunction(()=>!document.querySelector('#study-hmba').disabled);
   assert(await page.locator('#study-yang').isChecked());
   assert(!(await page.locator('#study-hmba').isChecked()));
   await page.locator('#study-hmba').check();
   await page.getByRole('button',{name:'Human · Johansen',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('human · 25,455 nuclei')&&document.querySelectorAll('#output canvas').length===2,{},{timeout:60000});
   const d=JSON.parse(fs.readFileSync(root+'human/index.json'));assert.equal(d.cells.length,25455);assert.equal(d.genes.length,16630);assert.equal(new Set(d.cells.map(c=>c.sample)).size,5);assert(d.cells.every(c=>c.region==='VeP'&&c.study==='HMBA'));
   const gene=d.genes.find(g=>g.toLowerCase()==='drd2');assert(gene);
   await page.locator('#gene').fill(gene);await page.locator('#gene').press('Tab');
   await page.getByRole('button',{name:'Data',exact:true}).click();
   await page.waitForFunction(g=>document.querySelector('#output tbody tr')?.cells[1].textContent===g,gene);
   const rows=await page.locator('#output tbody tr').evaluateAll(rs=>rs.map(r=>Array.from(r.cells,c=>c.textContent)));
   const raw=zlib.gunzipSync(fs.readFileSync(root+'human/genes/'+d.genes.indexOf(gene)+'.bin.gz'));
   assert.equal(rows.reduce((s,r)=>s+Number(r[2]),0),25455);
   assert.equal(Math.round(rows.reduce((s,r)=>s+Number(r[2])*Number(r[4])/100,0)),raw.length/4);
   // Independently counted from the released Allen HMBA Class/Subclass annotations.
   for(const [klass,count] of [
    ['Oligodendrocytes',6420],['Oligodendrocyte precursor cells',918],
    ['Astrocytes',4177],['Ependymal / choroid plexus cells',3],
    ['Endothelial cells',159],['Other vascular cells',223]
   ]){
    await page.locator('#majorClass').selectOption({label:klass});
    await page.waitForFunction(n=>document.querySelector('#status').textContent.startsWith('human · '+n.toLocaleString()+' nuclei'),count);
    assert.equal(await page.locator('#output tbody tr').evaluateAll(rs=>rs.reduce((n,r)=>n+Number(r.cells[2].textContent),0)),count,klass);
   }
   await page.locator('#majorClass').selectOption('');
   await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('human · 25,455 nuclei'));
   await page.getByRole('button',{name:'UMAP',exact:true}).click();
   await page.locator('.species-stops button[data-species]:visible').first().click();
   for(const tile of await page.locator('.species-stops button[data-species]:visible').all())if(await tile.getAttribute('aria-pressed')!=='true')await tile.click({modifiers:['Control']});
   await page.waitForFunction(({n,k})=>document.querySelector('#status').textContent.startsWith('Compare · '+n.toLocaleString()+' nuclei')&&document.querySelectorAll('.compare-tile canvas').length===k,{n:combinedCount,k:sourceIds.length*2},{timeout:60000});
   assert.equal(await page.locator('#output').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),Math.min(3,sourceIds.length));
   const order=await page.locator('.compare-tile').evaluateAll(es=>es.map(e=>e.dataset.row+':'+e.dataset.species));
   assert.deepEqual(order,['clusters','expression'].flatMap(row=>sourceIds.map(id=>row+':'+id)));
   const layout=await page.locator('.compare-tile').evaluateAll(es=>es.map(e=>({id:e.dataset.species,row:e.dataset.row,col:Number(e.style.gridColumn),line:Number(e.style.gridRow)})));
   for(const [i,id] of sourceIds.entries()){const c=layout.find(p=>p.id===id&&p.row==='clusters'),v=layout.find(p=>p.id===id&&p.row==='expression');assert.equal(c.col,i%3+1);assert.equal(v.col,c.col);assert.equal(v.line,c.line+1);assert.equal(c.line,1+2*Math.floor(i/3));}
   assert.match(await page.locator('#status').getAttribute('title'),/study-specific/);
   const share=await page.evaluate(()=>buildShareURL());const linked=await browser.newPage();try{
    await linked.goto(share);await linked.waitForFunction(n=>document.querySelectorAll('.compare-tile canvas').length===n,sourceIds.length*2,{timeout:60000});
    assert.deepEqual(await linked.locator('.species-stops button[aria-pressed="true"]').evaluateAll(es=>es.map(e=>e.dataset.species)),sourceIds);
    assert(await linked.locator('#study-hmba').isChecked());assert(await linked.locator('#study-yang').isChecked());
   }finally{await linked.close()}
   const mapping=await page.evaluate(()=>{const keys=new Set(data.cells.filter(c=>c.sourceDataset==='human').map(c=>c.cluster));return [...compareClusterColors(data).mappings].filter(([key])=>keys.has(key)).map(([,m])=>m)});
   assert(mapping.length===52&&mapping.every(m=>!m.mouse));
   await page.locator('#majorClass').selectOption({label:'Oligodendrocytes'});
   await page.waitForFunction(n=>document.querySelector('#status').textContent.startsWith('Compare · '+n.toLocaleString()+' nuclei'),oligoCount);
   await page.locator('#majorClass').selectOption('');
   await page.waitForFunction(n=>document.querySelector('#status').textContent.startsWith('Compare · '+n.toLocaleString()+' nuclei'),combinedCount);

   await page.getByRole('button',{name:'Dot plot',exact:true}).click();
   await page.waitForFunction(n=>document.querySelectorAll('.comparison-chart-column canvas').length===n,sourceIds.length,{timeout:60000});
   assert.equal(new Set(await page.locator('.comparison-chart-column canvas').evaluateAll(es=>es.map(e=>e.dataset.colorMax))).size,1);
   assert.equal(await page.locator('.comparison-chart-grid').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),1);
   await page.getByRole('button',{name:'Violin',exact:true}).click();
   await page.waitForFunction(n=>document.querySelectorAll('.comparison-chart-column .compact-violin canvas').length===n,sourceIds.length,{timeout:60000});
   assert.equal(await page.locator('.comparison-chart-grid').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),Math.min(3,sourceIds.length));
   await page.getByRole('button',{name:'UMAP',exact:true}).click();
   await page.locator('#study-yang').uncheck();
   if(hasMacaque)await page.getByRole('button',{name:'Human · Johansen',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('human · 25,455 nuclei')&&document.querySelectorAll('#output canvas').length===2,{},{timeout:60000});
   assert(!(await page.locator('button[data-species="mouse"]').isVisible()));
   assert.equal(await page.locator('.species-stops button[data-species]:visible').count(),hasMacaque?2:1);
   // A real click attempts to deselect the final study; the app intentionally restores it.
   await page.locator('#study-hmba').click();
   assert(await page.locator('#study-hmba').isChecked(),'At least one study stays selected');
   await page.locator('#study-yang').check();
   await page.locator('#study-hmba').uncheck();
   await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('mouse · 38,130 nuclei')&&document.querySelectorAll('#output canvas').length===2,{},{timeout:60000});
   assert.deepEqual(errors,[]);
   console.log(engine.name()+': human class counts, raw Drd2 counts, study selection, multi-study UMAP/dot/violin, and original dataset restoration passed');
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exit(1)});

