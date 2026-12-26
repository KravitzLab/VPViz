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
   // All verified sources become available, without automatically expanding the initial analysis.
   await page.setViewportSize({width:1600,height:900});
   await page.waitForFunction(()=>sourceDatasets.includes(merfishId),{},{timeout:60000});
   assert.equal(await page.locator('header .study-list').isVisible(),false);
   assert(await page.evaluate(()=>JSON.stringify([...document.querySelectorAll('.dataset-tile')].filter(e=>!e.hidden).map(e=>e.dataset.tile))===JSON.stringify(sourceDatasets)));
   assert.equal(await page.locator('.dataset-tile:has(.experimental-tile):visible').count(),0);
   assert.equal(await page.locator('#experimentalDatasets').count(),0);
   await page.waitForFunction(()=>data?.parts?.length===3&&document.querySelectorAll('#output canvas').length===6,{},{timeout:60000});
   const merfish=page.locator('button[data-species="allen_mouse_merfish"]');
   assert.equal(await merfish.getAttribute('aria-pressed'),'false');
   // The additional sources are discovered asynchronously. Wait for visible tiles
   // before checking rendered icon sizes (hidden descendants have no box).
   for(const id of ['mouse','allen_mouse_merfish','zhang_mouse_merfish']){
    const icon=page.locator('button[data-species="'+id+'"] .species-icon');
    await icon.waitFor({state:'visible',timeout:60000});
    const height=await icon.evaluate(e=>e.getBoundingClientRect().height);
    assert(Math.abs(height-14)<0.1,id+' icon height: '+height);
   }
   assert.deepEqual(await page.evaluate(()=>[...activeDatasets]),['mouse','macaque','baboon']);
   await page.evaluate(()=>{window.__speedBaseline=data;window.__speedSlice=lastSlice});
   const coldStart=Date.now();await merfish.click({modifiers:['Control']});
   await page.waitForFunction(()=>data?.parts?.length===4&&document.querySelectorAll('#output canvas').length===8,{},{timeout:60000});
   const coldMs=Date.now()-coldStart;
   const feedback=await page.evaluate(()=>{
    window.__speedExpanded=data;
    const tile=tileById.get(merfishId).tile;
    window.__speedProgress=[];const observer=new MutationObserver(()=>{if(tile.dataset.studyProgress)window.__speedProgress.push(Number(tile.dataset.studyProgress))});
    observer.observe(tile,{attributes:true,attributeFilter:['data-study-progress']});
    chooseSpecies(merfishId,true);
    return {busy:tile.getAttribute('aria-busy'),progress:Number(tile.dataset.studyProgress)};
   });
   assert.deepEqual(feedback,{busy:'true',progress:5});
   await page.waitForFunction(()=>!document.querySelector('.dataset-tile[aria-busy="true"]')&&data===window.__speedBaseline&&document.querySelectorAll('#output canvas').length===6,{},{timeout:60000});
   const reused=await page.evaluate(()=>({dataset:data===window.__speedBaseline,slice:lastSlice===window.__speedSlice,progress:window.__speedProgress,budget:[...combinedCache.values()].reduce((n,d)=>n+d.cells.length,0)}));
   assert(reused.dataset&&reused.slice);assert(reused.progress.length&&reused.progress.every((p,i,a)=>p>0&&p<100&&(i===0||p>=a[i-1])));assert(reused.budget<=350000);
   const warmStart=Date.now();await merfish.click({modifiers:['Control']});
   await page.waitForFunction(()=>data===window.__speedExpanded&&document.querySelectorAll('#output canvas').length===8,{},{timeout:60000});
   console.log(engine.name()+': same four-dataset view: initial '+coldMs+'ms; cached '+(Date.now()-warmStart)+'ms');
   await page.evaluate(()=>{chooseSpecies(merfishId,true);chooseSpecies('mouse');chooseSpecies(merfishId,true);chooseSpecies('mouse')});
   await page.waitForFunction(()=>!document.querySelector('.dataset-tile[aria-busy="true"]')&&data?.sourceDataset==='mouse'&&document.querySelectorAll('#output canvas').length===2,{},{timeout:60000});
   await page.context().route('https://doi.org/**',route=>route.fulfill({body:'Paper link test'}));
   const paperLink=page.locator('[data-tile="allen_mouse_merfish"] .dataset-paper-link');
   assert.equal(await merfish.locator('a').count(),0);
   assert.equal(await paperLink.getAttribute('href'),'https://doi.org/10.1038/s41586-023-06812-z');
   const opened=page.waitForEvent('popup');await paperLink.click();const paper=await opened;await paper.close();
   assert.equal(await merfish.getAttribute('aria-pressed'),'false');
   await merfish.click({modifiers:['Control']});assert.equal(await merfish.getAttribute('aria-pressed'),'true');
   await merfish.click({modifiers:['Control']});assert.equal(await merfish.getAttribute('aria-pressed'),'false');
   await page.reload();
   await page.locator('#annotationScheme').selectOption('original');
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
   const allState=await page.evaluate(()=>{const all=$('selectAllDatasets');all.checked=true;all.onchange();const selected=[...activeDatasets];const available=[...sourceDatasets];all.checked=false;all.onchange();return {selected,available}});
   assert.deepEqual(allState.selected,allState.available);
   assert.equal(await page.locator('.species-stops button[aria-pressed="true"]').count(),1);
   await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('mouse · 38,130 nuclei')&&document.querySelectorAll('#output canvas').length===2,{},{timeout:60000});
   for(const id of ['macaque','baboon'])await page.locator('button[data-species="'+id+'"]').click({modifiers:['Control']});
   await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Compare · 145,396 nuclei')&&document.querySelectorAll('#output canvas').length===6,{},{timeout:60000});
   assert.equal(await page.locator('.species-stops button[aria-pressed="true"]').count(),3);
   assert(!(await selectAll.isChecked()));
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
   // The scrollable UMAP grid must reserve the full height of each canvas, even
   // when multiple rows exceed the analysis pane's height.
   const viewport=page.viewportSize();
   for(const size of [{width:1280,height:720},{width:1600,height:480}]){
    await page.setViewportSize(size);
    const geometry=await page.locator('#output').evaluate(el=>{
     const rows=new Map();
     for(const tile of el.querySelectorAll('.compare-tile')){
      const box=tile.getBoundingClientRect(),plot=tile.querySelector('canvas').getBoundingClientRect(),row=Number(getComputedStyle(tile).gridRowStart);
      const bounds=rows.get(row)||{top:Infinity,bottom:-Infinity};
      bounds.top=Math.min(bounds.top,box.top);bounds.bottom=Math.max(bounds.bottom,box.bottom,plot.bottom);rows.set(row,bounds);
      if(plot.bottom>box.bottom+1||plot.height<100)return {error:'Canvas exceeds tile or is too short',row,plotHeight:plot.height,boxHeight:box.height};
     }
     const ordered=[...rows.entries()].sort((a,b)=>a[0]-b[0]).map(e=>e[1]);
     return {overlap:ordered.some((r,i)=>i>0&&r.top<ordered[i-1].bottom-1),scrollable:el.scrollHeight>el.clientHeight,rows:ordered.length};
    });
    assert(!geometry.error&&!geometry.overlap&&geometry.rows===2,JSON.stringify(geometry));
    if(size.height===480)assert(geometry.scrollable,'Short viewport must scroll the UMAP grid');
   }
   await page.setViewportSize(viewport);
   console.log(engine.name()+': full-height UMAP rows do not overlap in the pinned scroll pane');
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
   // Range controls start with the same limits, then recolor only their dataset.
   assert.equal(await page.locator('.dot-expression-range').count(),3);
   const dotMouse=page.locator('.comparison-chart-column[data-species="mouse"] .compact-dot');
   const dotMacaque=page.locator('.comparison-chart-column[data-species="macaque"] .compact-dot');
   const base=await dotMouse.locator('canvas').evaluate(c=>({max:Number(c.dataset.colorMax),image:c.toDataURL()}));
   const otherImage=await dotMacaque.locator('canvas').evaluate(c=>c.toDataURL());
   const tableBefore=await page.locator('#output table').textContent();
   assert(base.max>0);
   await dotMouse.locator('.range-max').evaluate(el=>{el.value='300';el.dispatchEvent(new Event('input',{bubbles:true}))});
   await page.waitForFunction(max=>Math.abs(Number(document.querySelector('.comparison-chart-column[data-species="mouse"] canvas').dataset.colorMax)-max*.3)<1e-9,base.max);
   assert.notEqual(await dotMouse.locator('canvas').evaluate(c=>c.toDataURL()),base.image);
   assert.equal(await dotMacaque.locator('canvas').evaluate(c=>c.toDataURL()),otherImage);
   await dotMouse.locator('.range-min').evaluate(el=>{el.value='100';el.dispatchEvent(new Event('input',{bubbles:true}))});
   await page.waitForFunction(max=>Math.abs(Number(document.querySelector('.comparison-chart-column[data-species="mouse"] canvas').dataset.colorMin)-max*.1)<1e-9,base.max);
   assert.equal(await page.locator('#output table').textContent(),tableBefore);
   await dotMouse.getByRole('button',{name:'Reset expression range'}).click();
   await page.waitForFunction(max=>{const c=document.querySelector('.comparison-chart-column[data-species="mouse"] canvas');return Number(c.dataset.colorMax)===max&&Number(c.dataset.colorMin)===0},base.max);
   assert.equal(await dotMouse.locator('canvas').evaluate(c=>c.toDataURL()),base.image);
   // Track drag is independent of native thumb and keyboard manipulation.
   const track=dotMouse.locator('.expression-range');await track.scrollIntoViewIfNeeded();const bar=await track.boundingBox();
   await page.mouse.move(bar.x+bar.width*.75,bar.y+bar.height/2);await page.mouse.down();
   await page.mouse.move(bar.x+bar.width*.40,bar.y+bar.height/2,{steps:5});await page.mouse.up();
   await page.waitForFunction(max=>{const x=Number(document.querySelector('.comparison-chart-column[data-species="mouse"] canvas').dataset.colorMax);return x>max*.3&&x<max*.5},base.max);
   await dotMouse.getByRole('button',{name:'Reset expression range'}).click();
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
   // Cell composition uses shared classes, keeps datasets separate and does not need gene expression.
   const comp=await browser.newPage();
   try{
    const compErrors=[],geneRequests=[];comp.on('pageerror',e=>compErrors.push(e.message));comp.on('request',r=>{if(/\/genes\/\d+\.bin\.gz/.test(r.url()))geneRequests.push(r.url())});
    await comp.goto('http://127.0.0.1:8000/#view=1&studies=yang,merfish&datasets=mouse,allen_mouse_merfish,macaque&tab=Cross-species&cross-display=composition&gene=MissingGene123&annotationScheme=original');
    await comp.waitForFunction(()=>document.querySelectorAll('.composition-row').length===3,{},{timeout:90000});
    const readRows=()=>comp.locator('.composition-bars').evaluate(e=>JSON.parse(e.dataset.compositionRows));
    const rows=await readRows();assert.deepEqual(rows.map(r=>r.id),['mouse','allen_mouse_merfish','macaque']);
    assert.deepEqual(rows.map(r=>r.total),[38130,16440,49542]);
    const reference=await comp.evaluate(()=>data.parts.map(p=>({id:p.id,counts:p.d.cells.reduce((counts,c)=>{const id=VPVizCellClasses.classify(c,p.id).id;counts[id]=(counts[id]||0)+1;return counts},{})})));
    const cells=['gaba','glut','chol','gaba_glut','other_transmitter','immature'];
    for(const r of rows){
     assert.equal(Object.values(r.counts).reduce((a,b)=>a+b,0),r.total);
     assert.equal(r.neurons,cells.reduce((n,k)=>n+r.counts[k],0));
     const expected=reference.find(x=>x.id===r.id).counts;
     for(const [k,v] of Object.entries(r.counts))assert.equal(v,expected[k]||0);
     assert.equal(r.samples.reduce((n,s)=>n+s.total,0)+r.unlabeled,r.total);
    }
    assert.equal(rows[1].samples.length,1);
    const results=()=>comp.locator('.composition-samples canvas').evaluate(e=>JSON.parse(e.dataset.sampleComparison));
    for(const r of await results())assert.deepEqual(r.samples,rows.find(x=>x.id===r.id).samples.map(s=>100*s.neurons/s.total));
    assert.equal(geneRequests.length,0);
    const checkAxis=async locator=>{for(const r of await locator.evaluateAll(es=>es.map(e=>({axis:Number(e.dataset.axisMax),max:Math.max(0,...JSON.parse(e.dataset.sampleComparison).flatMap(r=>r.samples||[]))}))))assert.equal(r.axis,r.max>0?r.max*1.1:1)};
    await checkAxis(comp.locator('.composition-samples canvas'));
    await comp.locator('#compositionDenominator').selectOption('neurons');
    await comp.waitForFunction(()=>document.querySelector('#compositionClass').value==='gaba');
    // Rare neuronal classes are now displayed together; verify each rendered segment
    // against independent counts and the 1% rule, with no non-neuronal cells included.
    const visibleCells=cells.filter(id=>rows.some(r=>r.neurons>0&&100*r.counts[id]>=r.neurons));
    const rareCells=cells.filter(id=>!visibleCells.includes(id)&&rows.some(r=>r.neurons>0&&r.counts[id]>0));
    for(const r of rows){
     const segments=await comp.locator('.composition-row[data-dataset="'+r.id+'"] .composition-segment').evaluateAll(es=>es.map(e=>({id:e.dataset.cellClass,pct:parseFloat(e.style.flexBasis)})));
     const want=[...visibleCells.map(id=>({id,count:r.counts[id]})),{id:'other_rare',count:rareCells.reduce((n,id)=>n+r.counts[id],0)}].filter(x=>x.count>0);
     assert.deepEqual(segments.map(x=>x.id),want.map(x=>x.id));
     for(let i=0;i<want.length;i++)assert(Math.abs(segments[i].pct-100*want[i].count/r.neurons)<0.0001);
     if(r.neurons>0)assert(Math.abs(segments.reduce((n,x)=>n+x.pct,0)-100)<0.0001);
    }
    for(const r of await results())assert.deepEqual(r.samples,rows.find(x=>x.id===r.id).samples.filter(s=>s.neurons>0).map(s=>100*s.counts.gaba/s.neurons));
    const shared=await comp.evaluate(()=>buildShareURL());assert.match(shared,/cross-display=composition/);assert.match(shared,/composition-denominator=neurons/);assert.match(shared,/cross-scope=genome/);
    await comp.locator('#crossGeneMode').click();
    await comp.waitForFunction(()=>!document.querySelector('#geneWarning').hidden);
    await comp.locator('#crossCompositionMode').click();
    await comp.waitForFunction(()=>document.querySelectorAll('.composition-row').length===3);
    await checkAxis(comp.locator('.composition-samples canvas'));
    await comp.locator('#crossGeneMode').click();
    await comp.locator('#panel').selectOption('Drd1,Drd2,Drd3,Drd4,Drd5');
    await comp.waitForFunction(()=>document.querySelectorAll('.cross-panel-gene canvas').length===5,{},{timeout:60000});
    await checkAxis(comp.locator('.cross-panel-gene canvas'));
    await comp.setViewportSize({width:1600,height:480});
    const scrollLayout=await comp.evaluate(()=>{
      const header=document.querySelector('body>header'),tabs=document.querySelector('#tabs'),controls=document.querySelector('#crossModeControls'),sidebar=document.querySelector('.layout>aside'),output=document.querySelector('#output');
      const dock=document.querySelector('#plotControlsDock'),marker=document.querySelector('#panel'),norm=document.querySelector('#cross-plotNormalization');
      const positions=()=>[header,tabs,controls,marker,norm].map(el=>el.getBoundingClientRect().top);
      const center=el=>{const r=el.getBoundingClientRect();return r.top+r.height/2};
      const oneRow=Math.abs(center(controls)-center(marker))<2&&Math.abs(center(marker)-center(norm))<2;
      const outsideOutput=dock.contains(norm)&&dock.contains(marker)&&!output.contains(norm);
      sidebar.scrollTop=0;output.scrollTop=0;
      const initial=positions();
      output.scrollTop=output.scrollHeight;
      const afterMain=positions(),mainScroll=output.scrollTop,sideBefore=sidebar.scrollTop;
      sidebar.scrollTop=sidebar.scrollHeight;
      return {initial,afterMain,afterSide:positions(),mainScroll,sideScroll:sidebar.scrollTop,sideBefore,mainAfter:output.scrollTop,docHeight:document.scrollingElement.scrollHeight,viewHeight:innerHeight,oneRow,outsideOutput};
    });
    assert(scrollLayout.oneRow&&scrollLayout.outsideOutput,'Cross-species mode, marker and normalization should share the fixed desktop toolbar');
    assert.deepEqual(scrollLayout.initial,scrollLayout.afterMain);
    assert.deepEqual(scrollLayout.initial,scrollLayout.afterSide);
    assert(scrollLayout.mainScroll>0,'Analysis results must scroll');
    assert(scrollLayout.sideScroll>0&&scrollLayout.sideBefore===0,'Sidebar must scroll independently');
    assert.equal(scrollLayout.mainAfter,scrollLayout.mainScroll);
    assert(scrollLayout.docHeight<=scrollLayout.viewHeight+1,'Desktop document must not scroll');
    console.log(engine.name()+': pinned dashboard tabs and independent scrolling passed');
    const limits=await comp.evaluate(()=>[[],[0],[0.1,0.2],[100]].map(samples=>{const div=document.createElement('div');drawSampleComparison(div,'Test',[{id:'mouse',samples,...sampleCI(samples)}]);return Number(div.querySelector('canvas').dataset.axisMax)}));
    assert.deepEqual(limits,[1,1,0.2*1.1,100*1.1]);
    assert.deepEqual(compErrors,[]);
    console.log(engine.name()+': shared cell composition counts, sample proportions, denominator, share state and mode switching passed');
   }finally{await comp.close()}
   const touch=await browser.newPage({hasTouch:true,viewport:{width:390,height:844}});
   try{
    await touch.goto('http://127.0.0.1:8000/');
    assert(await touch.evaluate(()=>getComputedStyle(document.body).overflowY!=='hidden'&&getComputedStyle(document.querySelector('.layout')).gridTemplateColumns.split(' ').length===1),'Narrow screens retain single-column document scrolling');
    await touch.waitForFunction(()=>sourceDatasets.includes(merfishId),{},{timeout:60000});
    assert(!(await touch.locator('header .study-list').isVisible()));
    assert(await touch.locator('.species-stops').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Dataset selector must not overflow on touch');
    assert(await touch.locator('body > header').evaluate(el=>el.scrollWidth<=el.clientWidth+1),'Header must not overflow on touch');
    // Clear the existing three-dataset comparison to a single mouse tile.
    await touch.evaluate(()=>chooseSpecies('mouse'));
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
    await touch.getByRole('button',{name:'Cross-species',exact:true}).click();
    await touch.locator('#panel').selectOption({label:'Dopamine receptors'});
    await touch.waitForFunction(()=>document.querySelectorAll('.cross-panel-gene canvas').length===5,{},{timeout:60000});
    const mobileDock=await touch.evaluate(()=>{
     const dock=document.querySelector('#plotControlsDock'),r=dock.getBoundingClientRect();
     window.scrollTo(0,window.scrollY+r.top+100);
     return {top:dock.getBoundingClientRect().top,overflow:dock.scrollWidth>dock.clientWidth+1,sticky:getComputedStyle(dock).position==='sticky',scroll:window.scrollY};
    });
    assert(mobileDock.sticky&&!mobileDock.overflow&&mobileDock.scroll>0&&Math.abs(mobileDock.top)<2,'Narrow cross-species toolbar must fit and stay visible during page scrolling');
    console.log(engine.name()+': touch dataset toggles and sticky cross-species toolbar passed');
   }finally{await touch.close()}
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exit(1)});

