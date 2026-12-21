const {engines}=require('./browser-engines.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs'),zlib=require('node:zlib');
const dataRoot=(process.env.VPVIZ_TEST_DATA||'site/data').replace(/\/$/,'')+'/';
(async()=>{
 for(const engine of engines){
  const browser=await engine.launch({headless:true});
  try{
   const page=await browser.newPage({acceptDownloads:true});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:8000/');
   assert.deepEqual(await page.evaluate(()=>[...activeDatasets]),['mouse','macaque','baboon']);
   const rareComposition=await page.evaluate(()=>{
    const prev=compositionOptions.denominator;
    try{
     const classes=VPVizCellClasses.catalog;
     const rows=[{total:1000,neurons:500,counts:{gaba:487,chol:9,glut:4,astro:490,unresolved:10}},{total:1000,neurons:500,counts:{gaba:488,chol:10,glut:2,astro:499,unresolved:1}},{total:0,neurons:0,counts:{}}];
     compositionOptions.denominator='all';
     // Exactly 1% in one dataset stays visible across all datasets.
     const all=compositionChartClasses(rows,classes);
     const group=all.find(c=>c.id==='other_rare');
     const ids=all.map(c=>c.id),members=group.members.map(c=>c.id);
     const sums=rows.map(r=>all.reduce((sum,c)=>sum+compositionChartCount(r,c),0));
     const preserved=rows[0].counts.glut===4;
     compositionOptions.denominator='neurons';
     const neurons=compositionChartClasses(rows,classes.filter(c=>compositionNeurons.has(c.id)));
     return {ids,members,sums,preserved,neuronIds:neurons.map(c=>c.id),neuronSums:rows.map(r=>neurons.reduce((sum,c)=>sum+compositionChartCount(r,c),0))};
    }finally{compositionOptions.denominator=prev}
   });
   assert.deepEqual(rareComposition.ids,['gaba','chol','astro','unresolved','other_rare']);
   assert.deepEqual(rareComposition.members,['glut']);
   assert.deepEqual(rareComposition.sums,[1000,1000,0]);
   assert(rareComposition.preserved);
   assert.deepEqual(rareComposition.neuronIds,['gaba','chol','other_rare']);
   assert.deepEqual(rareComposition.neuronSums,[500,500,0]);
   await page.locator('button[data-species="mouse"]').click();
   await page.locator('#annotationScheme').selectOption('original');
   await page.waitForFunction(()=>document.querySelectorAll('#output canvas').length===2,{},{timeout:60000});
   assert.match(await page.locator('#status').innerText(),/38,130 nuclei/);
   assert(await page.locator('#status').evaluate(e=>e.getBoundingClientRect().width<=1),'Redundant completed summary is visually hidden');
   // The gene cache must coalesce in-flight requests, retry failures,
   // retain common marker panels and use dataset-local LRU eviction.
   const cacheCheck=await page.evaluate(async()=>{
    const store=new Map(),other=new Map();let loads=0;
    const loader=async()=>{loads++;return new Float64Array([0,1,2])};
    const [a,b]=await Promise.all([cachedGene(store,'same',loader),cachedGene(store,'same',loader)]);
    const shared=a===b&&loads===1;
    await cachedGene(other,'same',loader);const isolated=loads===2;
    let failure=false;try{await cachedGene(store,'retry',()=>{throw Error('test failure')})}catch(e){failure=e.message==='test failure'}
    const recovered=await cachedGene(store,'retry',loader);
    store.clear();for(let i=0;i<50;i++)await cachedGene(store,'g'+i,loader);
    const panelRetained=store.size===50;
    await cachedGene(store,'g0',loader);await cachedGene(store,'g50',loader);
    const lru=store.size===50&&store.has('g0')&&!store.has('g1');
    const bounded=new Map();for(let i=0;i<4;i++)await cachedGene(bounded,'g'+i,()=>({byteLength:32*1024*1024}));
    const byteBound=bounded.size===2&&!bounded.has('g0');
    const testIndex=geneIndex({genes:['Drd2','DRD2','Gad2']});
    const lookup=testIndex.exact.get('DRD2')===1&&testIndex.folded.get('drd2')==='Drd2'&&resolve(' drd2 ')==='Drd2';
    return {shared,isolated,retry:failure&&recovered[2]===2,panelRetained,lru,byteBound,lookup};
   });
   assert.deepEqual(cacheCheck,{shared:true,isolated:true,retry:true,panelRetained:true,lru:true,byteBound:true,lookup:true});
   const sourceCacheCheck=await page.evaluate(async()=>{
    const gene=resolve('Drd2'),idx=geneIndex(data).exact.get(gene);
    const [a,b]=await Promise.all([decodeGene(data,idx),values(gene)]);
    const sameVector=a===b;
    const mixed=new Map();
    for(const [key,mb] of [['large',40],['small',20],['next',12]])await cachedGene(mixed,key,()=>({byteLength:mb*1024*1024}));
    const mixedBound=mixed.size===2&&!mixed.has('large')&&mixed.has('small')&&mixed.has('next');
    const distinctSources=JSON.stringify(['mouse',data.sourceManifestSHA256,idx])!==JSON.stringify(['ottenheimer_mouse',data.sourceManifestSHA256,idx]);
    return {sameVector,mixedBound,distinctSources};
   });
   assert.deepEqual(sourceCacheCheck,{sameVector:true,mixedBound:true,distinctSources:true});

   // Compare the spatial index against the original exhaustive hit test,
   // including letterboxed dimensions, zoom/pan, off-screen points and ties.
   const hitCheck=await page.evaluate(()=>{
    const points=Array.from({length:4000},(_,i)=>({i,bx:(i*97)%661,by:(i*61)%461}));
    points.push({...points[0],i:4000});
    const nearest=scatterHitIndex(points);
    let checked=0;
    for(const [scaleX,scaleY,zoom,dx,dy] of [[1,1,1,0,0],[.31,.42,1,0,0],[.65,.4,2.7,-220,240],[1,1,30,-5000,7000],[.01,.01,1,0,0]]){
     const queries=Array.from({length:160},(_,i)=>[(i*41)%700,(i*37)%500]);
     queries.push([21.25,481.25],[31.25,481.25],[699,499]);
     for(const [a,b] of queries){
      let best=null,dist=100;
      for(const p of points){
       const x=20+p.bx*zoom+dx,y=480-p.by*zoom+dy;
       if(x<0||x>=700||y<0||y>=500)continue;
       const q=((x+1.25-a)*scaleX)**2+((y+1.25-b)*scaleY)**2;
       if(q<=dist){dist=q;best=p}
      }
      if(nearest(a,b,scaleX,scaleY,zoom,dx,dy,700,500)!==best)return {checked,matched:false};
      checked++;
     }
    }
    return {checked,matched:true};
   });
   assert.deepEqual(hitCheck,{checked:815,matched:true});
   const sliceCheck=await page.evaluate(async()=>{
    const first=lastSlice;await render();const reused=first===lastSlice;
    const field=document.getElementById('positive'),previous=field.value;
    field.value=resolve('Drd2');await render();const changed=lastSlice!==first&&lastSlice.ids.every(i=>i>=0)&&lastSlice.ids.length<first.ids.length;
    field.value=previous;await render();const restored=lastSlice.ids.length===first.ids.length&&lastSlice.ids.every((i,j)=>i===first.ids[j]);
    return {reused,changed,restored};
   });
   assert.deepEqual(sliceCheck,{reused:true,changed:true,restored:true});


   assert.equal(await page.locator('button[data-species="mouse"] .dataset-author').innerText(),'Yang');
   assert.equal(await page.locator('button[data-species="macaque"] .dataset-author').innerText(),'Yang');
   assert.equal(await page.locator('button[data-species="hmba_macaque"] .dataset-author').textContent(),'Johansen');
   assert.equal(await page.locator('button[data-species="ottenheimer_mouse"] .dataset-author').textContent(),'Ottenheimer');
   assert.equal(await page.locator('.analysis-toolbar #shareView').count(),1);
   assert(await page.locator('#shareView').evaluate(e=>{const b=e.getBoundingClientRect(),t=document.querySelector('#tabs').getBoundingClientRect();return b.top<t.bottom&&b.bottom>t.top}));
   assert(await page.locator('#genes option').count()<=100,'autocomplete should not create tens of thousands of elements');
   await page.locator('#gene').fill('Drd');
   assert(await page.locator('#genes option[value="Drd2"]').count());
   await page.locator('#gene').fill('Drd2');
   await page.locator('#gene').press('Tab');
   assert.equal(await page.locator('#output h3').first().innerText(),'Cell clusters');
   assert.match(await page.locator('#output h3').first().getAttribute('title'),/Recomputed UMAP/);
   assert.match(await page.locator('#output h3').nth(1).getAttribute('title'),/Range/);
   assert.match(await page.locator('#status').getAttribute('title'),/log1p/);
   assert(!((await page.locator('#status').innerText()).includes('log1p')));
   assert.equal(await page.locator('#dark').isChecked(),true);
   assert.equal(await page.locator('html').evaluate(e=>getComputedStyle(e).colorScheme),'dark');
   assert.equal(await page.locator('.gene-legend .scale').count(),1);
   assert.equal(await page.locator('.shared-expression-toolbar .gene-legend').count(),1);
   assert.equal(await page.locator('.expression-axis-label').innerText(),'Expression');
   assert(!(await page.locator('.shared-expression-toolbar').innerText()).includes('Undetected'));
   assert(await page.locator('.expression-range').evaluate(e=>e.clientWidth>e.clientHeight));
   const bounds=await page.locator('#output canvas').evaluateAll(es=>es.map(e=>({top:e.getBoundingClientRect().top,height:e.getBoundingClientRect().height,left:e.getBoundingClientRect().left})));
   assert(Math.abs(bounds[0].top-bounds[1].top)<1&&Math.abs(bounds[0].height-bounds[1].height)<1,'Single-dataset UMAPs align');
   assert(await page.locator('.shared-expression-toolbar').evaluate((e,b)=>{const r=e.getBoundingClientRect();return r.left>=b[1].left-1&&r.top>b[1].top},bounds),'Color controls are below the expression plot');
   assert(await page.locator('.cell-class-key').evaluate((e,b)=>Math.abs(e.getBoundingClientRect().left-b[0].left)<1,bounds),'Cell legend aligns with left plot');
   const expr=page.locator('#output canvas').nth(1),beforeRange=await expr.evaluate(c=>c.toDataURL());
   const maxRange=page.getByRole('slider',{name:'Maximum expression color limit'});
   await maxRange.focus();await maxRange.press('Home');
   await page.waitForFunction(before=>document.querySelectorAll('#output canvas')[1].toDataURL()!==before,beforeRange);
   assert.equal(await maxRange.inputValue(),'1');
   await page.getByRole('button',{name:'Reset expression range'}).click();
   await page.waitForFunction(before=>document.querySelectorAll('#output canvas')[1].toDataURL()===before,beforeRange);
   assert.equal(await maxRange.inputValue(),'1000');
   assert(await page.locator('#output').evaluate(e=>e.scrollWidth<=e.clientWidth+1),'UMAP should not scroll horizontally');
   await page.locator('#overlayGenes').fill('Gad2,Drd1');
   await page.locator('body').click({position:{x:1,y:1}});
   await page.waitForFunction(()=>document.querySelectorAll('.gene-legend [data-mask]').length===7);
   const d0=JSON.parse(fs.readFileSync(dataRoot+'mouse/index.json'));
   const masks=new Uint8Array(d0.cells.length);
   for(const [j,g] of ['Drd2','Gad2','Drd1'].entries()){
    const buf=zlib.gunzipSync(fs.readFileSync(dataRoot+'mouse/genes/'+d0.genes.indexOf(g)+'.bin.gz'));
    for(let k=0;k<buf.length/4;k++)masks[buf.readUInt16LE(k*2)]|=1<<j;
   }
   const expectMasks=Array(8).fill(0);for(const m of masks)expectMasks[m]++;
   assert.equal(await page.locator('.single-expression-key .gene-legend').count(),1);
   assert(await page.locator('.shared-expression-toolbar').isHidden());
   const actualMasks=await page.locator('.gene-legend [data-mask]').evaluateAll(els=>els.map(e=>Number(e.dataset.count)));
   assert.deepEqual(actualMasks,expectMasks.slice(1));
   await page.locator('#overlayGenes').fill('');
   await page.locator('body').click({position:{x:1,y:1}});
   await page.waitForFunction(()=>!!document.querySelector('.gene-legend .scale'));
   assert(await page.locator('#output').evaluate(e=>e.scrollWidth<=e.clientWidth+1));
   assert(await page.locator('#gene').isVisible());
   assert(await page.locator('#overlayGenes').isVisible());
   assert(!(await page.locator('#second').isVisible()));
   assert(!(await page.locator('#panel').isVisible()));
   assert(await page.locator('#umapGeneControls #gene').isVisible());
   assert(await page.locator('#umapGeneControls #overlayGenes').isVisible());
   assert(!(await page.locator('#multi').isVisible()));
   const plot=page.locator('#output canvas').first();
   const imageBefore=await plot.evaluate(c=>c.toDataURL());
   await plot.hover();
   await page.mouse.wheel(0,-500);
   await page.waitForFunction(before=>document.querySelector('#output canvas').toDataURL()!==before,imageBefore);
   await plot.dblclick();
   await page.waitForFunction(before=>document.querySelector('#output canvas').toDataURL()===before,imageBefore);
   const png=page.waitForEvent('download');
   await page.getByRole('button',{name:'Download plot PNG',exact:true}).first().click();
   const exported=await png;assert.match(exported.suggestedFilename(),/^VPViz_mouse_original-clusters_\d{4}-\d{2}-\d{2}\.png$/);
   const pngBytes=fs.readFileSync(await exported.path());assert(pngBytes.readUInt32BE(20)>500,'PNG includes title and legend beyond source bitmap');
   const genePng=page.waitForEvent('download');await page.getByRole('button',{name:'Download plot PNG',exact:true}).nth(1).click();assert.match((await genePng).suggestedFilename(),/^VPViz_mouse_Drd2-expression_\d{4}-\d{2}-\d{2}\.png$/i);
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
   assert(await page.locator('.compact-dot canvas').evaluate(c=>c.height<550&&c.width<500));
   assert(!(await page.locator('.plot-data-details').evaluate(e=>e.open)));
   assert(await page.locator('#panel').isVisible());
   assert(await page.locator('#multi').isVisible());
   assert(!(await page.locator('#gene').isVisible()));
   assert(!(await page.locator('#overlayGenes').isVisible()));
   await page.getByRole('button',{name:'Co-expression',exact:true}).click();
   assert(await page.locator('#gene').isVisible());
   assert(await page.locator('#second').isVisible());
   assert(!(await page.locator('#panel').isVisible()));
   await page.waitForFunction(()=>document.querySelectorAll('#output tbody tr').length===27 && document.querySelector('#output th:nth-child(3)')?.textContent==='both_positive_pct');
   const sums=await page.locator('#output tbody tr').evaluateAll(rs=>rs.map(r=>Array.from(r.cells).slice(2,6).reduce((s,c)=>s+Number(c.textContent),0)));
   assert(sums.every(s=>Math.abs(s-100)<0.001));
   assert.equal(await page.locator('.coexpression-card').count(),1);
   const toy=await page.evaluate(()=>coDetectionStats({sourceDataset:'toy',cells:[{sample:'a'},{sample:'a'},{sample:'b'},{sample:'b'}]},[0,1,2,3],[1,0,1,1],[1,0,0,0]));
   assert.equal(toy.expected_pct,12.5);assert.equal(toy.observed_pct,25);assert.equal(toy.enrichment,2);assert.equal(toy.second_given_first_pct,100/3);
   assert(await page.locator('.coexpression-null').first().isVisible());
   await page.locator('#second').fill('Gad2, Drd1');
   await page.locator('#second').press('Tab');
   await page.waitForFunction(()=>document.querySelectorAll('.coexpression-card').length===2&&document.querySelectorAll('#output tbody tr').length===54);
   for(const [j,gene] of ['Gad2','Drd1'].entries()){
    const score=page.locator('.coexpression-score').nth(j);
    assert.equal(await score.getAttribute('data-gene'),gene);
    assert.equal(Number(await score.getAttribute('data-both')),masks.filter(m=>(m&1)&&(m&(1<<(j+1)))).length);
    assert.equal(Number(await score.getAttribute('data-total')),38130);
    assert.match(await score.getAttribute('title'),/underestimate true biological co-expression/);
   }
   assert.equal(await page.locator('#run').count(),0);
   assert.equal(await page.locator('#folder').count(),0);
   for(const id of ['cluster','sexSlider','sampleSlider','positive','negative','clearFilters'])assert.equal(await page.locator('#sliceData #'+id).count(),1);
   const download=page.waitForEvent('download');await page.getByRole('button',{name:'Download CSV'}).click();assert.equal((await download).suggestedFilename(),'VPViz-summary.csv');
   assert.equal(await page.locator('#settingsDrawer').isVisible(),false);
   await page.locator('#openSettings').click();
   assert(await page.locator('#settingsDrawer').isVisible());
   assert.equal(await page.locator('#openSettings').getAttribute('aria-expanded'),'true');
   assert.equal(await page.locator('#experimentalDatasets').count(),0);
   await page.locator('#openLicense').click();
   assert(await page.locator('#licenseDialog').isVisible());
   assert.match(await page.locator('#licenseDialog').innerText(),/not a commercial product/);
   assert.match(await page.locator('#licenseDialog').innerText(),/GPLv3/);
   assert.match(await page.locator('#licenseDialog').innerText(),/Data terms not independently verified/);
   assert.equal(await page.locator('#licenseDialog a[href$="/LICENSE"]').count(),1);
   await page.keyboard.press('Escape');
   await page.waitForFunction(()=>!document.querySelector('#licenseDialog').open&&document.activeElement.id==='openLicense');
   assert(await page.locator('#settingsDrawer').isVisible());
   await page.locator('#openLicense').click();
   await page.locator('#closeLicense').click();
   await page.waitForFunction(()=>!document.querySelector('#licenseDialog').open&&document.activeElement.id==='openLicense');
   assert(await page.locator('#usageConsent').isVisible());
   assert(await page.locator('#usageConsent').isDisabled()); // localhost only
   assert.match(await page.locator('#usageDescription').innerText(),/No genes, dataset selections, plots or analysis results/);
   await page.locator('#dark').uncheck();
   assert.equal(await page.locator('html').evaluate(e=>e.style.colorScheme),'light');
   await page.locator('#dark').check();
   assert.equal(await page.locator('html').evaluate(e=>e.style.colorScheme),'dark');
   await page.keyboard.press('Escape');
   await page.waitForFunction(()=>document.querySelector('#openSettings').getAttribute('aria-expanded')==='false');
   assert.equal(await page.locator('#settingsDrawer').isVisible(),false);
   assert(await page.locator('#openSettings').evaluate(e=>document.activeElement===e));
   await page.getByRole('button',{name:'Violin',exact:true}).click();
   assert(await page.locator('#panel').isVisible());
   await page.locator('#panel').selectOption({label:'Dopamine receptors'});
   assert(await page.locator('#violinPanelGene').isVisible());
   await page.locator('#panel').selectOption('');
   await page.waitForFunction(()=>document.querySelector('#output h3')?.textContent.includes('expression distribution'));
   assert(await page.locator('.compact-violin canvas').evaluate(c=>c.height<550&&c.width===540));
   assert.match(await page.locator('.compact-violin .compact-chart-key').innerText(),/Detected nuclei only/);
   const densityTest=await page.evaluate(()=>{const a=detectedDistribution([0,1,2,3,4],new Float64Array([0,0,0,1,2]),2,48),b=detectedDistribution([3,4],new Float64Array([0,0,0,1,2]),2,48),empty=detectedDistribution([0,1,2],new Float64Array([0,0,0,1,2]),2,48);return {a,b,empty}});
   assert.equal(densityTest.a.n,2);assert.deepEqual(densityTest.a.density,densityTest.b.density);
   assert.equal(densityTest.empty.n,0);assert(densityTest.empty.density.every(x=>x===0));
   await page.locator('#sexSlider').focus();
   await page.locator('#sexSlider').press('Home');
   await page.locator('#sexSlider').press('ArrowRight');
   assert.equal(await page.locator('#sexValue').innerText(),'female');
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('17,928 nuclei'));
   await page.locator('#sexSlider').press('Home');
   if(!(await page.locator('.slice-genes').evaluate(e=>e.open)))await page.locator('.slice-genes summary').click();
   await page.locator('#positive').fill('Drd2');
   await page.locator('body').click({position:{x:1,y:1}});
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('4,292 nuclei'));
   await page.locator('#negative').fill('Drd2');
   await page.locator('body').click({position:{x:1,y:1}});
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('No nuclei selected'));
   await page.locator('#clearFilters').click();
   await page.waitForFunction(()=>document.querySelector('#selectionSummary').textContent.includes('38,130 / 38,130'));
   await page.getByRole('button',{name:'Find markers',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('#output').textContent.includes('Select a cell population'));
   await page.locator('#positive').fill('Drd2');
   await page.locator('body').click({position:{x:1,y:1}});
   await page.waitForFunction(()=>document.querySelectorAll('#output tbody tr').length===3);
   const ranked=await page.locator('#output tbody tr').evaluateAll(rs=>rs.map(r=>Array.from(r.cells,c=>c.textContent)));
   assert(ranked.every(r=>r[0]!=='Drd2'&&Number(r[1])===4292&&Number(r[2])===33838));
   assert(ranked.every((r,i)=>i===0||Number(r[5])<=Number(ranked[i-1][5])));
   const gad=ranked.find(r=>r[0]==='Gad2');
   assert.equal(Math.round(Number(gad[1])*Number(gad[3])/100+Number(gad[2])*Number(gad[4])/100),17616);
   await page.locator('#clearFilters').click();
   await page.locator('#cluster').selectOption('Drd2_Pdzd2');
   await page.waitForFunction(()=>document.querySelectorAll('#output tbody tr').length===4);
   await page.locator('#discovery-reference').selectOption('celltype');
   await page.waitForFunction(()=>Array.from(document.querySelectorAll('#output tbody tr')).every(r=>Number(r.cells[2].textContent)===21823)&&document.querySelectorAll('#output tbody tr').length===4);
   await page.locator('#discovery-rank').selectOption('selected_pct');
   await page.waitForFunction(()=>{const a=Array.from(document.querySelectorAll('#output tbody tr'),r=>Number(r.cells[3].textContent));return a.length===4&&a.every((v,i)=>i===0||v<=a[i-1])});
   await page.locator('#discovery-min').fill('100');
   await page.locator('#discovery-min').press('Tab');
   await page.waitForFunction(()=>{const a=Array.from(document.querySelectorAll('#output tbody tr'));return a.length?a.every(r=>Number(r.cells[3].textContent)===100):document.querySelector('#output').textContent.includes('No candidates meet')});
   await page.locator('#discovery-min').fill('0');
   await page.locator('#discovery-min').press('Tab');
   await page.waitForFunction(()=>document.querySelectorAll('#output tbody tr').length===4);
   const hit=await page.locator('#output tbody tr').first().locator('button').innerText();
   await page.locator('#output tbody tr').first().locator('button').click();
   await page.waitForFunction(g=>document.querySelectorAll('#output h3')[1]?.textContent.startsWith(g+' ·'),hit);
   await page.locator('#clearFilters').click();
   await page.locator('#gene').fill('Drd2');
   await page.getByRole('button',{name:'Cross-species',exact:true}).click();
   const d=JSON.parse(fs.readFileSync(dataRoot+'mouse/index.json'));
   const raw=zlib.gunzipSync(fs.readFileSync(dataRoot+'mouse/genes/'+d.genes.indexOf('Drd2')+'.bin.gz'));
   const expression=new Float64Array(d.cells.length);
   for(let k=0;k<raw.length/4;k++){const i=raw.readUInt16LE(2*k),count=raw.readUInt16LE(raw.length/2+2*k);expression[i]=Math.log1p(10000*count/d.totals[i])}
   const expected=new Map();
   d.cells.forEach((c,i)=>{const key=String(c.sample??'').trim();if(!key)return;const r=expected.get(key)||{n:0,detected:0,sum:0};r.n++;r.detected+=Number(expression[i]>0);r.sum+=expression[i];expected.set(key,r)});
   await page.waitForFunction(n=>document.querySelectorAll('#output tbody tr').length===n&&!!document.querySelector('#sample-summary'),expected.size);
   const samples=await page.locator('#output tbody tr').evaluateAll(rs=>rs.map(r=>Array.from(r.cells,c=>c.textContent)));
   const maxDetection=Math.max(...Array.from(expected.values(),r=>100*r.detected/r.n));
   assert.equal(await page.locator('.sample-chart').count(),0);
   await page.locator('canvas[data-sample-comparison]').waitFor({state:'visible',timeout:60000});
   assert.equal(await page.evaluate(()=>sampleCI([10]).low),null);
   assert(Math.abs(await page.evaluate(()=>sampleCI([10,20]).high)-78.53)<0.01);
   const comparison=await page.locator('canvas[data-sample-comparison]').evaluate(c=>({height:c.height,rows:JSON.parse(c.dataset.sampleComparison)}));
   assert.equal(comparison.height,48+comparison.rows.length*46);
   assert.deepEqual(comparison.rows.map(r=>r.id),await page.evaluate(()=>sampleComparisonOrder.filter(id=>activeDatasets.has(id))));
   assert(await page.locator('.evolution-discovery').isVisible());
   // Fresh Explorer settings must match the requested sequencing-only screen.
   for(const [id,value] of Object.entries({scope:'genome',population:'whole',assay:'seq',metric:'detection',normalization:'background',xAxis:'brainMass',trend:'datasets',minSpecies:'4',floor:'0'})){
    assert.equal(await page.locator('#cross-'+id).inputValue(),value,'Explorer default '+id);
   }
   // Species-mean R remains selectable and saved in share links.
   await page.locator('#cross-trend').selectOption('species');
   assert.equal(await page.evaluate(()=>new URLSearchParams(new URL(buildShareURL()).hash.slice(1)).get('cross-trend')),'species');
   await page.locator('#cross-trend').selectOption('datasets');
   await page.locator('#cross-xAxis').selectOption('rank');
   assert.equal(await page.locator('#cross-xAxis').inputValue(),'rank');
   await page.locator('#cross-xAxis').selectOption('brainMass');
   assert.deepEqual(await page.locator('#cross-scope optgroup option').evaluateAll(es=>es.map(e=>[e.textContent,e.value])),await page.locator('#panel option').evaluateAll(es=>es.filter(e=>e.value).map(e=>[e.textContent,'preset:'+e.value])));
   assert(await page.locator('#evolution-run').isDisabled());
   assert(await page.evaluate(()=>sampleComparisonOrder.every(id=>!!sampleComparisonColors[id])&&new Set(Object.values(sampleComparisonColors)).size===sampleComparisonOrder.length));
   assert(await page.getByText('● Samples · ◆ Mean',{exact:true}).isVisible());
   const trend=await page.evaluate(()=>{
    const v=[{species:'mouse',value:10},{species:'mouse',value:12},{species:'rat',value:11},{species:'marmoset',value:21},{species:'human',value:41}];
    const result=VPVizEvolution.combine(v,4);
    return {r:result.r,means:result.points.map(p=>p.y),lowN:VPVizEvolution.combine(v,5),constant:VPVizEvolution.combine(v.map(x=>({...x,value:1})),4)};
   });
   assert.equal(trend.r,1);assert.deepEqual(trend.means,[11,11,21,41]);assert.equal(trend.lowN,null);assert.equal(trend.constant,null);
   const genomeScoring=await page.evaluate(()=>{
    const species=['mouse','rat','marmoset','human'];
    const sources=species.map((sp,i)=>({id:sp,species:sp,lookup:new Map([['up',0],['down',1],['constant',2],['missing',i===2?-1:3]])}));
    const summaries=[10,10,20,40].map(v=>({n:100,det:[v,50-v,5,1],sum:[v,50-v,5,1]}));
    const rows=VPVizEvolution.scoreGenes(sources,summaries,['up','down','constant','missing'],'detection',4,0);
    const selected={source:{cells:[{cluster:'A'},{cluster:'A'},{cluster:'B'}]},selected:[0,1]};
    const complete=VPVizEvolution.fullClusters(selected).picked.get('A');
    selected.id='mouse';selected.selected=[0];let split=false;try{VPVizEvolution.fullClusters(selected)}catch(e){split=/splits original/.test(e.message)}
    const empty={...selected,selected:[]};
    const whole=VPVizEvolution.populationSources([selected,empty],'whole').map(x=>x.selected);
    const slice=VPVizEvolution.populationSources([selected,empty],'slice').map(x=>x.selected);
    const panelKeys=VPVizEvolution.geneKeys('preset:Insr,Glp1r,INSR','',[]);
    return {rows:rows.map(r=>[r.gene,r.r]),complete,split,whole,slice,panelKeys};
   });
   assert.deepEqual(genomeScoring,{rows:[['UP',1],['DOWN',-1]],complete:2,split:true,whole:[[0,1,2],[0,1,2]],slice:[[0]],panelKeys:['insr','glp1r']});
   const normalizationCheck=await page.evaluate(()=>{
    const E=VPVizEvolution,sources=['mouse','rat','marmoset','human'].map(species=>({id:species,species,lookup:new Map([['a',0],['b',1],['missing',-1]])}));
    const summaries=[10,10,20,40].map(v=>({n:100,det:[v,2*v,0],sum:[v,2*v,0],complete:true}));
    const keys=E.commonBackground(sources),factors=E.backgroundFactors(sources,summaries,keys,'detection');
    return {keys,factors,raw:E.scoreGenes(sources,summaries,keys,'detection',4,0).length,adjusted:E.scoreGenes(sources,summaries,keys,'detection',4,0,factors).length,rare:E.rarefiedDetection(2,4,2),zero:E.rarefiedDetection(0,4,2),full:E.rarefiedDetection(1,4,4)};
   });
   assert.deepEqual(normalizationCheck.keys,['a','b']);assert.deepEqual(normalizationCheck.factors,[15,15,30,60]);assert.equal(normalizationCheck.raw,2);assert.equal(normalizationCheck.adjusted,0);assert(Math.abs(normalizationCheck.rare-5/6)<1e-12);assert.equal(normalizationCheck.zero,0);assert.equal(normalizationCheck.full,1);
   assert.equal(await page.locator('#cross-normalization').inputValue(),'background');
   assert.equal(await page.locator('#cross-plotNormalization').inputValue(),'observed');
    assert(await page.locator('#plotControlsDock #cross-plotNormalization').isVisible());
    assert(await page.locator('#crossPlotCompareLabel').isHidden());
    const insulinPanel=await page.locator('#panel option',{hasText:'Insulin signaling'}).getAttribute('value');
    assert(insulinPanel.split(',').includes('Insr')&&insulinPanel.split(',').includes('Irs2')&&insulinPanel.split(',').includes('Akt2')&&insulinPanel.split(',').includes('Foxo1'));
    assert.equal(await page.locator('#discovery-scope option',{hasText:'Insulin signaling'}).getAttribute('value'),'preset:'+insulinPanel);
    assert.equal(await page.locator('#cross-scope option',{hasText:'Insulin signaling'}).getAttribute('value'),'preset:'+insulinPanel);
   const depthCounts=await page.evaluate(()=>{
    const E=VPVizEvolution,s={source:{totals:[1000,10000,40]},selected:[0,1,2]},panel=[10,10,2];
    return {retained:E.depthSelection(s,5,panel).selected,counts:[E.countFromNormalized(Math.log1p(3*10000/1000),1000),E.countFromNormalized(Math.log1p(3*10000/10000),10000)],matched:[E.rarefiedDetection(3,panel[0],5),E.rarefiedDetection(3,panel[1],5)]};
   });
   assert.deepEqual(depthCounts.retained,[0,1]);assert.deepEqual(depthCounts.counts,[3,3]);assert.equal(depthCounts.matched[0],depthCounts.matched[1]);
   assert.deepEqual(await page.locator('#cross-normalization option').evaluateAll(es=>es.map(e=>e.value)),['background','observed','depth','panelDepth']);
   assert.deepEqual(comparison.rows.map(r=>r.id),['mouse']);
   assert(await page.locator('#umapGeneControls #gene').isVisible());
   assert(await page.locator('#umapGeneControls #panel').isVisible());
   await page.locator('#gene').fill('NotARealGene123');await page.locator('#gene').press('Tab');
   assert.match(await page.locator('#geneWarning').innerText(),/NotARealGene123/);
   assert.equal(await page.locator('#gene').getAttribute('aria-invalid'),'true');
   await page.locator('#gene').fill('Drd2');await page.locator('#gene').press('Tab');
   await page.locator('canvas[data-sample-comparison]').waitFor({state:'visible',timeout:60000});
   assert(await page.locator('#geneWarning').isHidden());
   await page.locator('#cross-plotNormalization').selectOption('depth');
    assert(await page.locator('#cross-plotDepth').isVisible());assert(await page.locator('#cross-plotPanelDepth').isHidden());assert(await page.locator('#crossPlotCompare').isVisible());
   await page.waitForFunction(()=>document.querySelector('.cross-panel-gene h3')?.textContent.includes('Transcriptome depth-matched')&&document.querySelectorAll('.cross-panel-gene canvas').length===2,{},{timeout:60000});
   const depthRows=await page.locator('.cross-panel-gene canvas').first().evaluate(c=>JSON.parse(c.dataset.sampleComparison));
   assert(depthRows[0].samples.length>0);assert(depthRows[0].samples.every(x=>x>=0&&x<=100));
   await page.locator('#cross-plotNormalization').selectOption('observed');
    assert(await page.locator('#cross-plotDepth').isHidden());assert(await page.locator('#crossPlotCompare').isHidden());
   await page.waitForFunction(()=>document.querySelector('.sample-right-panel h3')?.textContent==='Drd2 · Across species');
   await page.locator('#panel').selectOption({label:'Dopamine receptors'});
   const panelGenes=await page.locator('#panel').inputValue();
   await page.waitForFunction(n=>document.querySelectorAll('.cross-panel-gene canvas').length===n,panelGenes.split(',').length);
   assert.deepEqual(await page.locator('.cross-panel-gene').evaluateAll(es=>es.map(e=>e.dataset.gene)),panelGenes.split(','));
   assert(await page.locator('#violinPanelGeneControl').isHidden());
   assert(await page.locator('#primaryControl').isHidden());
   await page.locator('#panel').selectOption('');
   await page.locator('#gene').fill('Drd2');await page.locator('#gene').press('Tab');
   await page.waitForFunction(()=>document.querySelector('.sample-right-panel h3')?.textContent.startsWith('Drd2 ·')&&!document.querySelector('.cross-panel-gene'));
   assert(await page.locator('#evolution-run').isDisabled());
   await page.locator('button[data-species="macaque"]').click({modifiers:['Control']});
   await page.waitForFunction(()=>{const c=document.querySelector('canvas[data-sample-comparison]');return c&&JSON.parse(c.dataset.sampleComparison).map(r=>r.id).join(',')==='mouse,macaque'}, {}, {timeout:60000});
   assert(await page.locator('#evolution-run').isDisabled()); // only two species
   await page.locator('#cross-scope').selectOption('custom');
   await page.locator('#cross-custom').fill('Drd1,Drd2,Gad2');
   await page.locator('#cross-scope').selectOption('genome');
   // Co-expression must not pool datasets when both genes are measured in both.
   await page.getByRole('button',{name:'Co-expression',exact:true}).click();
   await page.locator('#second').fill('Drd1');await page.locator('#second').press('Tab');
   await page.waitForFunction(()=>document.querySelectorAll('.coexpression-card').length===2&&[...document.querySelectorAll('.coexpression-score')].every(e=>Number(e.dataset.total)>0&&e.dataset.gene.toLowerCase()==='drd1'));
   const separate=await page.evaluate(async()=>{
    const v=await plotValues(resolvePlot('Drd2')),w=await plotValues(resolvePlot('Drd1'));
    return data.parts.map(p=>{
     const ids=Array.from({length:p.d.cells.length},(_,i)=>p.offset+i),s=coDetectionStats(data,ids,v,w);
     return {id:p.id,n:s.n,both:s.both,expected:s.expected_pct};
    });
   });
   for(const s of separate){
    const card=page.locator('.coexpression-card[data-dataset="'+s.id+'"]'),score=card.locator('.coexpression-score');
    assert.equal(await card.locator('canvas').count(),1);
    assert.equal(Number(await score.getAttribute('data-total')),s.n);
    assert.equal(Number(await score.getAttribute('data-both')),s.both);
    assert.equal(Number(await score.getAttribute('data-expected')),s.expected);
   }
   await page.getByRole('button',{name:'Cross-species',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('canvas[data-sample-comparison]'));
   // Exercise the real histogram/results UI with deterministic synthetic data.
   const annotationRequests=[];
   const annotationRoute=/^https:\/\/mygene\.info\/v3\/query\?/;
   await page.route(annotationRoute,async route=>{
    const symbol=new URL(route.request().url()).searchParams.get('q').slice(7);annotationRequests.push(symbol);
    await route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({hits:[{symbol:'WRONG',name:'Wrong gene'},{symbol,name:symbol+' function',summary:'Synthetic human reference summary for '+symbol,entrezgene:123}]})});
   });
   await page.evaluate(()=>{
    const fake=document.createElement('div');fake.id='evolution-test';document.querySelector('#output').append(fake);
    const increasing=[{id:'mouse',species:'mouse',value:10},{id:'ottenheimer_rat',species:'rat',value:10},{id:'hmba_marmoset_xenium',species:'marmoset',value:20},{id:'human',species:'human',value:40}];
    const decreasing=increasing.map(v=>({...v,value:50-v.value}));
    VPVizEvolution.showResults(fake,[{gene:'UP',...VPVizEvolution.combine(increasing,4)},{gene:'DOWN',...VPVizEvolution.combine(decreasing,4)}],'detection',{cutoff:'0.7',direction:'positive'});
   });
   assert.equal(await page.locator('#evolution-test tbody tr').count(),1);
   assert.equal(await page.locator('#evolution-test tbody tr button').innerText(),'UP');
   const annotation=page.locator('#evolution-test .evolution-gene-detail h3 + .evolution-gene-annotation');
   await annotation.getByText(/UP function.*Synthetic human reference summary for UP/).waitFor();
   assert.equal(await annotation.getByRole('link',{name:'NCBI Gene'}).getAttribute('href'),'https://www.ncbi.nlm.nih.gov/gene/123');
   assert.deepEqual(annotationRequests,['UP']);
   assert.deepEqual(await page.locator('#evolution-test canvas[data-histogram]').evaluate(c=>JSON.parse(c.dataset.histogram).reduce((a,b)=>a+b,0)),2);
   const nullTotal=await page.locator('#evolution-test canvas[data-null-histogram]').evaluate(c=>JSON.parse(c.dataset.nullHistogram).reduce((a,b)=>a+b,0));
   assert(Math.abs(nullTotal-2)<1e-9);
   assert.equal(await page.locator('#evolution-test canvas[data-points]').getAttribute('data-point-level'),'datasets');
   await page.locator('#evolution-test #cross-pointLevel').selectOption('species');
   assert.equal(await page.locator('#evolution-test canvas[data-points]').getAttribute('data-point-level'),'species');
   assert.equal(await page.locator('#evolution-test canvas[data-points]').getAttribute('data-detail-points'),'[]');
   await annotation.getByText(/UP function/).waitFor();assert.deepEqual(annotationRequests,['UP']);
   await page.locator('#evolution-test #cross-direction').selectOption('both');
   assert.equal(await page.locator('#evolution-test tbody tr').count(),2);
   assert.deepEqual(await page.locator('#evolution-test #cross-top option').evaluateAll(es=>es.map(e=>e.value)),['10','20','30','50','100']);
   assert.equal(await page.locator('#evolution-test #cross-top').inputValue(),'10');
   await page.locator('#evolution-test #cross-top').selectOption('20');
   assert.equal(await page.locator('#evolution-test tbody tr').count(),2);
   await page.locator('#evolution-test tbody tr button',{hasText:'DOWN'}).click();
   assert.match(await page.locator('#evolution-test .evolution-gene-detail h3').innerText(),/DOWN/);
   await annotation.getByText(/DOWN function.*Synthetic human reference summary for DOWN/).waitFor();assert.deepEqual(annotationRequests,['UP','DOWN']);
   await page.evaluate(()=>document.querySelector('#evolution-test').remove());await page.unroute(annotationRoute);
   // The pathway library is a locally bundled, losslessly compressed Reactome snapshot.
   assert.equal(await page.evaluate(async()=>{const r=await fetch('pathways/Reactome-v99.gmt.gz');return VPVizPathways.parseGMT(await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text()).length}),2888);
   // Mock only Reactome's GET endpoints; don't rely on network uptime during CI.
   const diagramRoute=/^https:\/\/reactome\.org\/ContentService\/(exporter\/event\/|data\/participants\/)R-HSA-[12](?:\.sbgn)?$/;
   await page.route(diagramRoute,route=>{
    const url=route.request().url(),isDiagram=url.endsWith('.sbgn'),isUp=url.includes('R-HSA-1');
    if(!isUp)return route.fulfill({status:404,headers:{'access-control-allow-origin':'*'},body:'not available'});
    const participants=[{peDbId:11,refEntities:[{schemaClass:'ReferenceGeneProduct',displayName:'UniProt:P1 G0'},{schemaClass:'ReferenceGeneProduct',displayName:'UniProt:P2 MISSING'}]},{peDbId:12,refEntities:[{schemaClass:'ReferenceGeneProduct',displayName:'UniProt:P3 G1'}]}];
    const sbgn='<sbgn xmlns="http://sbgn.org/libsbgn/0.2"><map language="process description"><glyph id="entityVertex_11_1" class="complex"><label text="Complex"/><bbox x="0" y="10" w="100" h="30"/></glyph><glyph id="reactionVertex_99_1" class="process"><bbox x="145" y="20" w="10" h="10"/><port id="reactionVertex_99.1" x="140" y="25"/></glyph><glyph id="entityVertex_12_1" class="macromolecule"><label text="G1"/><bbox x="200" y="10" w="100" h="30"/></glyph><arc class="consumption" source="entityVertex_11_1" target="reactionVertex_99.1"/><arc class="production" source="reactionVertex_99_1" target="entityVertex_12_1"/></map></sbgn>';
    return route.fulfill({status:200,headers:{'access-control-allow-origin':'*'},contentType:isDiagram?'application/xml':'application/json',body:isDiagram?sbgn:JSON.stringify(participants)});
   });
   await page.evaluate(()=>{
    const fake=document.createElement('div');fake.id='pathway-test';document.querySelector('#output').append(fake);
    const rows=Array.from({length:30},(_,i)=>{const species=['mouse','rat','macaque','human'],values=species.map((sp,j)=>({id:sp,species:sp,value:(i<15?j:3-j)+Math.sin(i+j)*.2}));return {gene:'G'+i,...VPVizEvolution.combine(values,4,'brainMass')}});
    const make=(name,id,genes)=>({name,id,genes,source:'Reactome v99'});
    VPVizPathways.render(fake,rows,rows,[],r=>fake.dataset.chosen=r.gene,{species:['mouse','rat','macaque','human'],sourceSets:[make('Up pathway','R-HSA-1',[...rows.slice(0,15).map(r=>r.gene),'MISSING']),make('Down pathway','R-HSA-2',rows.slice(15).map(r=>r.gene))]});
   });
   await page.locator('#pathway-test [data-pathway="R-HSA-1"] button').waitFor();
   await page.locator('#pathway-test #pathway-direction').selectOption('up');
   assert.equal(await page.locator('#pathway-test [data-pathway]').count(),1);
   await page.locator('#pathway-test [data-pathway="R-HSA-1"] button').click();
   assert.match(await page.locator('#pathway-test .evolution-pathway-detail').innerText(),/15 genes measured in every displayed species/);
   const pathwayDialog=page.locator('#pathway-test dialog.pathway-dialog');
   assert(await pathwayDialog.evaluate(d=>d.open));
   await pathwayDialog.locator('svg.pathway-reaction-svg').waitFor();
   assert.match(await pathwayDialog.locator('.pathway-diagram-status').innerText(),/3 \/ 16 genes mapped/);
   assert.equal(await pathwayDialog.locator('svg line').count(),2);
   assert.equal(await pathwayDialog.locator('svg linearGradient stop').count(),4);
   assert.equal(await pathwayDialog.locator('.pathway-gene-tile[data-gene="MISSING"]').evaluate(el=>el.tagName),'SPAN');
   await pathwayDialog.locator('svg [data-symbols="G0,MISSING"]').click();
   const driver=pathwayDialog.locator('.pathway-entity-detail button[data-gene="G0"]');await driver.click();assert.equal(await page.locator('#pathway-test').getAttribute('data-chosen'),'G0');
   assert.equal(await pathwayDialog.evaluate(d=>d.open),false);
   await page.locator('#pathway-test [data-pathway="R-HSA-1"] button').click();await pathwayDialog.locator('svg.pathway-reaction-svg').waitFor();
   await page.keyboard.press('Escape');assert.equal(await pathwayDialog.evaluate(d=>d.open),false);
   await page.locator('#pathway-test #pathway-direction').selectOption('down');
   await page.locator('#pathway-test [data-pathway="R-HSA-2"] button').click();
   await pathwayDialog.getByText(/Reactome reaction diagram unavailable/).waitFor();
   assert.equal(await pathwayDialog.locator('.pathway-gene-tile').count(),15);
   await pathwayDialog.getByRole('button',{name:'Close pathway'}).click();
   await page.unroute(diagramRoute);
   await page.locator('#pathway-test #pathway-search').fill('no such pathway');assert.equal(await page.locator('#pathway-test [data-pathway]').count(),0);
   await page.evaluate(()=>document.querySelector('#pathway-test').remove());
   const shareDiscovery=await page.evaluate(()=>new URL(buildShareURL()).hash);assert.equal(new URLSearchParams(shareDiscovery.slice(1)).get('cross-scope'),'genome');assert.equal(new URLSearchParams(shareDiscovery.slice(1)).get('cross-xAxis'),'brainMass');assert.equal(new URLSearchParams(shareDiscovery.slice(1)).get('cross-trend'),'datasets');
   // Deselect the extra tile and verify the plot and discovery both revert to one dataset.
   await page.locator('button[data-species="macaque"]').click({modifiers:['Control']});
   await page.waitForFunction(()=>{const c=document.querySelector('canvas[data-sample-comparison]');return c&&JSON.parse(c.dataset.sampleComparison).map(r=>r.id).join(',')==='mouse'}, {}, {timeout:60000});
   assert(await page.locator('#evolution-run').isDisabled());
   await page.waitForFunction(n=>document.querySelectorAll('#output tbody tr').length===n,expected.size);
   const mouse=comparison.rows.find(r=>r.id==='mouse');assert.equal(mouse.n,expected.size);
   assert.deepEqual(mouse.samples.slice().sort((a,b)=>a-b),Array.from(expected.values(),r=>100*r.detected/r.n).sort((a,b)=>a-b));
   for(const r of samples){const e=expected.get(r[0]);assert(e);assert.equal(Number(r[3]),e.n);assert.equal(Number(r[4]),e.detected);assert(Math.abs(Number(r[5])-100*e.detected/e.n)<0.000051);assert(Math.abs(Number(r[6])-e.sum/e.n)<0.000051)}
   const first=samples[0][0];
   await page.locator('#sampleSlider').focus();
   await page.locator('#sampleSlider').press('Home');
   await page.locator('#sampleSlider').press('ArrowRight');
   assert.equal(await page.locator('#sampleValue').innerText(),first);
   await page.waitForFunction(key=>document.querySelectorAll('#output tbody tr').length===1&&document.querySelector('#output tbody td')?.textContent===key,first);
   await page.locator('#clearFilters').click();
   await page.waitForFunction(n=>document.querySelectorAll('#output tbody tr').length===n,expected.size);
   await page.locator('#cluster').selectOption('Drd2_Pdzd2');
   await page.getByRole('button',{name:'Find markers',exact:true}).click();
   assert(!(await page.locator('#expressionControls').isVisible()));
   assert(await page.locator('aside #discoveryControls').isVisible());
   assert.equal(await page.locator('#output select').count(),0);
   await page.locator('#discovery-scope').selectOption({label:'Dopamine receptors'});
   const panelExpected=['Drd1','Drd2','Drd3','Drd4','Drd5'].map(g=>d.genes.find(x=>x.toLowerCase()===g.toLowerCase())).filter(Boolean);
   await page.waitForFunction(n=>document.querySelectorAll('#output tbody tr').length===n&&document.querySelector('#discovery-candidates').value.includes('Drd5'),panelExpected.length);
   assert.equal(await page.locator('#tabs .active').innerText(),'Find markers');
   assert.equal(await page.locator('#discovery-scope').inputValue(),'preset:Drd1,Drd2,Drd3,Drd4,Drd5');
   await page.getByRole('button',{name:'Dot plot',exact:true}).click();
   await page.locator('#panel').selectOption({label:'Ion channels'});
   const channelList=(await page.locator('#panel').inputValue()).split(',');
   const channelExpected=channelList.map(g=>d.genes.find(x=>x.toLowerCase()===g.toLowerCase())).filter(Boolean);
   await page.waitForFunction(n=>document.querySelectorAll('#output tbody tr').length===n&&document.querySelector('#output canvas'),channelExpected.length);
   assert.deepEqual((await page.locator('#multi').inputValue()).split(','),channelExpected);
   await page.locator('#multi').fill('Drd2,Gad2');
   await page.locator('#multi').press('Tab');
   await page.waitForFunction(()=>document.querySelectorAll('#output tbody tr').length===2);
   assert.equal(await page.locator('#panel').inputValue(),'');
   await page.getByRole('button',{name:'Find markers',exact:true}).click();
   await page.locator('#discovery-reference').selectOption('remaining');
   await page.locator('#discovery-rank').selectOption('difference_pp');
   await page.locator('#discovery-candidates').fill('Drd2,Gad2');
   await page.locator('#discovery-candidates').press('Tab');
   await page.waitForFunction(()=>document.querySelectorAll('#output tbody tr').length===2);
   const genomeRequests=[];
   const recordGenomeRequest=req=>{if(/\/mouse\/discovery\/\d+\.json\.gz(?:\?|$)/.test(req.url()))genomeRequests.push(req.url())};
   page.on('request',recordGenomeRequest);
   try{
    await page.locator('#discovery-scope').selectOption('genome');
    assert.equal(await page.locator('#discovery-candidates').isVisible(),false);
    await page.waitForFunction(()=>document.querySelector('#genome-results')?.textContent.includes('25,699')||document.querySelector('#status button')?.textContent==='Retry',{},{timeout:90000});
    assert.match(await page.locator('#genome-results').count()?await page.locator('#genome-results').innerText():await page.locator('#status').innerText(),/25,699/,'Genome discovery must produce all genes');
    assert(genomeRequests.length<=1,'Pooled reference should need at most one original cluster download; saw '+genomeRequests.length);
   }catch(err){console.error('Genome discovery status:',await page.locator('#status').innerText(),'cluster requests:',genomeRequests);throw err}
   finally{page.off('request',recordGenomeRequest)}
   assert.equal(await page.locator('#output tbody tr').count(),100);
   const dl=page.waitForEvent('download');await page.getByRole('button',{name:'Download CSV'}).click();
   const genomeCSV=fs.readFileSync(await (await dl).path(),'utf8').split('\n');
   assert.equal(genomeCSV.length,25700);
   const genomeReuse=await page.evaluate(async()=>{
    const first=lastGenomeResult,rank=discoveryOptions.rank;
    discoveryOptions.rank='selected_pct';await render();
    const reused=first===lastGenomeResult;
    discoveryOptions.rank=rank;await render();
    const restored=first===lastGenomeResult;
    return {reused,restored,n:first.rows.length};
   });
   assert.deepEqual(genomeReuse,{reused:true,restored:true,n:25699});

   const drd=genomeCSV.find(r=>r.startsWith('"Drd2",')).split(',').map(x=>x.replaceAll('"',''));
   const a=d.cells.map((c,i)=>c.cluster==='Drd2_Pdzd2'?i:-1).filter(i=>i>=0),b=d.cells.map((c,i)=>c.cluster!=='Drd2_Pdzd2'?i:-1).filter(i=>i>=0);
   const pct=ids=>100*ids.filter(i=>expression[i]>0).length/ids.length,mean=ids=>ids.reduce((s,i)=>s+expression[i],0)/ids.length;
   assert.equal(Number(drd[1]),a.length);assert.equal(Number(drd[2]),b.length);
   assert(Math.abs(Number(drd[3])-pct(a))<1e-9);assert(Math.abs(Number(drd[4])-pct(b))<1e-9);
   assert(Math.abs(Number(drd[6])-mean(a))<1e-9);assert(Math.abs(Number(drd[7])-mean(b))<1e-9);
   await page.locator('#sexSlider').focus();
   await page.locator('#sexSlider').press('Home');
   await page.locator('#sexSlider').press('ArrowRight');
   assert.equal(await page.locator('#sexValue').innerText(),'female');
   await page.waitForFunction(()=>document.querySelector('#output').textContent.includes('requires complete annotated cell populations'));
   assert.equal(await page.locator('#output tbody tr').count(),0);
   await page.locator('#sexSlider').press('Home');
   await page.waitForFunction(()=>!!document.querySelector('#genome-results'));
   await page.locator('#discovery-scope').selectOption('panel');
   await page.waitForFunction(()=>document.querySelectorAll('#output tbody tr').length===2);
   console.log(engine.name()+': genome-wide discovery, independent Drd2 values, full CSV and filter guard passed');
   assert.deepEqual(errors,[]);
   console.log(engine.name()+': mouse UMAP, Drd2 detection, cluster filter, dot plot, co-expression, CSV and dark mode passed');
   await page.getByRole('button',{name:'UMAP',exact:true}).click();
   await page.locator('#overlayGenes').fill('Gad2');await page.locator('#overlayGenes').press('Tab');
   await page.waitForFunction(()=>document.querySelectorAll('.gene-legend [data-mask]').length===3);
   assert(await page.getByRole('button',{name:/Share view/}).isVisible());
   const share=await page.evaluate(()=>buildShareURL()),expectedView=await page.evaluate(()=>Object.fromEntries(shareFields.map(k=>[k,document.getElementById(k).value])));
   const sharedPage=await browser.newPage();try{
    await sharedPage.goto(share);
    await sharedPage.waitForFunction(()=>document.querySelectorAll('.gene-legend [data-mask]').length===3,{},{timeout:60000});
    assert.deepEqual(await sharedPage.evaluate(()=>Object.fromEntries(shareFields.map(k=>[k,document.getElementById(k).value]))),expectedView);
    assert.equal(await sharedPage.locator('#tabs .active').innerText(),'UMAP');
    assert.equal(await sharedPage.locator('[data-species="mouse"]').getAttribute('aria-pressed'),'true');
   }finally{await sharedPage.close()}
   console.log(engine.name()+': shared URL restores UMAP genes and original cluster filters passed');
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exit(1)});

