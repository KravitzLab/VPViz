const {engines}=require('./browser-engines.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs'),zlib=require('node:zlib');
const dataRoot=(process.env.VPVIZ_TEST_DATA||'site/data').replace(/\/$/,'')+'/';
const expected={mouse:38130,macaque:49542,baboon:57724};
(async()=>{
 for(const engine of engines){
  const browser=await engine.launch();
  try{
   const page=await browser.newPage();
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:8000/');
   await page.locator('#annotationScheme').selectOption('original');
   assert(await page.locator('#study-yang').isChecked());
   assert(!(await page.locator('#study-hmba').isChecked()));
   assert(!(await page.locator('[data-species="human"]').isVisible()));
   for(const species of ['mouse','macaque','baboon','mouse']){
    const d=JSON.parse(fs.readFileSync(dataRoot+''+species+'/index.json'));
    const qc=JSON.parse(fs.readFileSync(dataRoot+''+species+'/qc.json'));
    assert.equal(d.cells.length,expected[species]);
    assert.equal(qc.genes_roundtrip_verified,d.genes.length);
    await page.locator('button[data-species="'+species+'"]').click();
    assert.equal(await page.locator('#datasetStudy').inputValue(),species);
    assert.equal(await page.locator('button[data-species="'+species+'"]').getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('button[data-species][aria-pressed="true"]').count(),1);
    await page.waitForFunction(({species,n})=>document.querySelector('#status').textContent.startsWith(species+' · '+n.toLocaleString()+' nuclei')&&document.querySelectorAll('#output canvas').length===2,{species,n:expected[species]},{timeout:60000});
    const gene=d.genes.find(g=>g.toLowerCase()==='drd2')||d.genes[0];
    await page.locator('#gene').fill(gene);
    await page.locator('#gene').press('Tab');
    await page.waitForFunction(g=>document.querySelectorAll('#output h3')[1]?.textContent.startsWith(g+' ·'),gene);
    console.log(engine.name(),species,d.cells.length,d.genes.length,'passed');
   }
   await page.locator('button[data-species="macaque"]').focus();
   await page.locator('button[data-species="macaque"]').press('Enter');
   await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('macaque · 49,542 nuclei')&&document.querySelectorAll('#output canvas').length===2,{},{timeout:60000});
   assert.equal(await page.locator('button[data-species="macaque"]').getAttribute('aria-pressed'),'true');
   await page.locator('button[data-species="mouse"]').click();
   await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('mouse · 38,130 nuclei')&&document.querySelectorAll('#output canvas').length===2,{},{timeout:60000});
   await page.locator('#annotationScheme').selectOption('shared');
   await page.locator('#majorClass').selectOption('Neurons');
   await page.locator('#cluster').selectOption('gaba');
   await page.locator('button[data-species="macaque"]').click();
   await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('macaque ·')&&document.querySelectorAll('#output canvas').length===2);
   assert.equal(await page.locator('#majorClass').inputValue(),'Neurons');
   assert.equal(await page.locator('#cluster').inputValue(),'gaba');
   await page.locator('button[data-species="mouse"]').click();
   await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('mouse ·')&&document.querySelectorAll('#output canvas').length===2);
   assert.equal(await page.locator('#cluster').inputValue(),'gaba');
   await page.locator('#clearFilters').click();
   await page.locator('#annotationScheme').selectOption('original');
   await page.locator('.species-stops button[data-species]:visible').first().click();
   const selectAll=page.getByRole('checkbox',{name:'Select all',exact:true});
   assert.equal(await selectAll.isChecked(),false);
   await selectAll.check();
   assert.equal(await page.locator('.species-stops button[aria-pressed="true"]').count(),3);
   await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Compare · 145,396 nuclei')&&document.querySelectorAll('#output canvas').length===6,{},{timeout:60000});
   await selectAll.uncheck();
   assert.equal(await page.locator('.species-stops button[aria-pressed="true"]').count(),1);
   await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('mouse · 38,130 nuclei')&&document.querySelectorAll('#output canvas').length===2,{},{timeout:60000});
   for(const tile of await page.locator('.species-stops button[data-species]:visible').all())if(await tile.getAttribute('aria-pressed')!=='true')await tile.click({modifiers:['Control']});
   await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Compare · 145,396 nuclei')&&document.querySelectorAll('#output canvas').length===6,{},{timeout:60000});
   assert.equal(await page.locator('.species-stops button[aria-pressed="true"]').count(),3);
   assert(await selectAll.isChecked());
   assert(await page.locator('#speciesSlider').isHidden());
   const ranges=page.getByRole('slider',{name:'Maximum expression color limit'});
   assert.equal(await ranges.count(),1);
   await ranges.first().focus();await ranges.first().press('Home');
   assert.deepEqual(await ranges.evaluateAll(es=>es.map(e=>e.value)),['1']);
   await page.getByRole('button',{name:'Reset expression range'}).first().click();
   assert.deepEqual(await ranges.evaluateAll(es=>es.map(e=>e.value)),['1000']);
   const order=await page.locator('.compare-tile').evaluateAll(els=>els.map(e=>e.dataset.row+':'+e.dataset.species));
   assert.deepEqual(order,['clusters:mouse','clusters:macaque','clusters:baboon','expression:mouse','expression:macaque','expression:baboon']);
   assert.equal(await page.locator('#output').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(' ').length),3);
   assert(await page.locator('#output').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
   assert.equal(await page.locator('.compare-cluster-key').count(),3);
   assert.equal(await page.locator('.shared-expression-toolbar .gene-legend').count(),1);
   const plotOverlay=await page.locator('.compare-tile[data-row="clusters"]').first().evaluate(e=>{const c=e.querySelector('canvas').getBoundingClientRect(),h=e.querySelector('.plot-header').getBoundingClientRect();return h.top>=c.top&&h.bottom<=c.bottom&&h.left>=c.left&&h.right<=c.right});assert(plotOverlay,'Plot title and PNG controls are inside the canvas bounds');
   assert.equal(await page.locator('.umap-navigation-hint').count(),1);
   assert.match(await page.locator('.umap-navigation-hint').innerText(),/Double-click to reset zoom/);
   assert.equal(await page.locator('.expression-axis-label').innerText(),'Expression');
   assert(await page.locator('.expression-range').evaluate(e=>e.clientWidth>e.clientHeight));
   for(const row of ['clusters','expression']){const tops=await page.locator('.compare-tile[data-row="'+row+'"] canvas').evaluateAll(es=>es.map(e=>e.getBoundingClientRect().top));assert(Math.max(...tops)-Math.min(...tops)<1,'UMAP canvases align within each row');}
   const mapping=await page.evaluate(()=>{const result=compareClusterColors(data);return [...result.mappings].map(([group,m])=>({...m,group,color:result.colors.get(group)}))});
   const mouseColors=new Map(mapping.filter(m=>m.group.startsWith('mouse · ')).map(m=>[m.label,m.color]));
   assert(mapping.some(m=>!m.group.startsWith('mouse · ')&&m.method==='exact'));
   assert(mapping.some(m=>m.method==='marker-label extension'));
   for(const m of mapping.filter(m=>m.mouse))assert.equal(m.color,mouseColors.get(m.family));
   for(const sp of ['macaque','baboon']){
    const shown=await page.locator('.compare-tile[data-row="clusters"][data-species="'+sp+'"] .compare-cluster-key [data-cluster]').evaluateAll(els=>els.map(e=>e.dataset.cluster));
    const expected=mapping.filter(m=>m.group.startsWith(sp+' · ')&&!m.mouse).map(m=>m.label).sort();
    assert.deepEqual(shown.sort(),expected);
    assert(await page.locator('.compare-tile[data-row="clusters"][data-species="'+sp+'"] .shared-cluster-note').count());
   }
   const broad=await page.locator('#majorClass option').allTextContents();
   assert(broad.includes('Neurons'));assert(broad.includes('Astrocytes'));assert(!broad.some(v=>v.includes(' · ')));
   const expectedNeurons=await page.evaluate(()=>data.cells.filter(c=>majorCellClass(c)==='Neurons').length);
   await page.locator('#majorClass').selectOption('Neurons');
   await page.waitForFunction(n=>document.querySelector('#selectionSummary strong')?.textContent.startsWith(n.toLocaleString()+' /'),expectedNeurons);
   await page.locator('#majorClass').selectOption('');
   await page.locator('#cluster').selectOption('mouse · Drd2_Pdzd2');
   await page.waitForFunction(()=>document.querySelectorAll('.compare-tile .empty-plot').length===4&&document.querySelectorAll('.compare-tile canvas').length===2);
   await page.locator('#cluster').selectOption('');
   await page.waitForFunction(()=>document.querySelectorAll('.compare-tile canvas').length===6);
   assert.match(await page.locator('#comparisonInfo').getAttribute('title'),/no joint embedding/);
   assert.equal(await page.locator('#folder').count(),0);
   assert.match(await page.locator('link[rel=icon]').getAttribute('href'),/^data:image\/svg\+xml,/);
   await page.locator('#gene').fill('Drd2');
   await page.getByRole('button',{name:'Dot plot',exact:true}).click();
   await page.waitForFunction(()=>document.querySelectorAll('.comparison-chart-column canvas').length===3);
   assert.deepEqual(await page.locator('.comparison-chart-column').evaluateAll(es=>es.map(e=>e.dataset.species)),['mouse','macaque','baboon']);
   assert.equal(new Set(await page.locator('.comparison-chart-column canvas').evaluateAll(es=>es.map(e=>e.dataset.colorMax))).size,1);
   assert.equal(await page.locator('.plot-data-details').count(),1);
   await page.getByRole('button',{name:'Violin',exact:true}).click();
   await page.waitForFunction(()=>document.querySelectorAll('.comparison-chart-column .compact-violin canvas').length===3);
   assert.equal(new Set(await page.locator('.comparison-chart-column canvas').evaluateAll(es=>es.map(e=>e.dataset.expressionMax))).size,1);
   assert(await page.locator('.comparison-chart-column canvas').evaluateAll(es=>es.every(e=>e.width===304)));
   await page.locator('#cluster').selectOption('mouse · Drd2_Pdzd2');
   await page.waitForFunction(()=>document.querySelectorAll('.comparison-empty').length===2&&document.querySelectorAll('.comparison-chart-column canvas').length===1);
   await page.locator('#cluster').selectOption('');
   await page.waitForFunction(()=>document.querySelectorAll('.comparison-chart-column canvas').length===3);
   await page.getByRole('button',{name:'Data',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('#output tbody tr')?.cells[1].textContent==='Drd2'&&document.querySelectorAll('#output canvas').length===0);
   const combined=await page.locator('#output tbody tr').evaluateAll(rs=>rs.map(r=>Array.from(r.cells,c=>c.textContent)));
   for(const species of Object.keys(expected)){
    const d=JSON.parse(fs.readFileSync(dataRoot+''+species+'/index.json'));
    const j=d.genes.findIndex(g=>g.toLowerCase()==='drd2');assert(j>=0);
    const raw=zlib.gunzipSync(fs.readFileSync(dataRoot+''+species+'/genes/'+j+'.bin.gz'));
    const rows=combined.filter(r=>r[0].startsWith(species+' · '));
    assert.equal(rows.reduce((s,r)=>s+Number(r[2]),0),expected[species]);
    assert.equal(Math.round(rows.reduce((s,r)=>s+Number(r[2])*Number(r[4])/100,0)),raw.length/4);
   }
   await page.getByRole('button',{name:'UMAP',exact:true}).click();
   await page.locator('button[data-species="mouse"]').click();
   await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('mouse · 38,130 nuclei')&&document.querySelectorAll('#output canvas').length===2,{},{timeout:60000});
   console.log(engine.name()+': combined species counts, independent embeddings, Drd2 detection, favicon and dataset tiles passed');
   assert.deepEqual(errors,[]);
   const touch=await browser.newPage({hasTouch:true,viewport:{width:390,height:844}});
   try{
    await touch.goto('http://127.0.0.1:8000/');
    assert(await touch.locator('#selectAllDatasets').isChecked());
    await touch.locator('#selectAllDatasets').uncheck();
    const mouse=touch.locator('button[data-species="mouse"]'),macaque=touch.locator('button[data-species="macaque"]'),baboon=touch.locator('button[data-species="baboon"]');
    const active=()=>touch.locator('.species-stops button[aria-pressed="true"]').evaluateAll(es=>es.map(e=>e.dataset.species));
    await touch.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('mouse · 38,130 nuclei'),{},{timeout:60000});
    await macaque.tap();assert.deepEqual(await active(),['mouse','macaque']);
    await baboon.tap();assert.deepEqual(await active(),['mouse','macaque','baboon']);
    await mouse.tap();assert.deepEqual(await active(),['macaque','baboon']);
    await touch.waitForFunction(()=>data?.parts?.map(p=>p.id).join(',')==='macaque,baboon'&&document.querySelectorAll('.compare-tile canvas').length===4,{},{timeout:60000});
    await macaque.tap();assert.deepEqual(await active(),['baboon']);
    await baboon.tap();assert.deepEqual(await active(),['baboon'],'At least one dataset stays selected');
    await touch.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('baboon · 57,724 nuclei'),{},{timeout:60000});
    console.log(engine.name()+': touch dataset toggles passed');
   }finally{await touch.close()}
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exit(1)});

