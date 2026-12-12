// Numerical contracts use an explicit fixture taxonomy, independent of the
// scientific crosswalk. Two original populations split and merge differently.
// Real crosswalk and sidecar validation is performed separately on all nuclei.
const {chromium, firefox} = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {siteRoot, servedHTML, mockedPage, settled, dataTab, tableRows, csvRows,
  totalCells, expectedSummary, assertSummary} = require('./harmonization.cjs');

const subclassModule = `window.VPVizCellSubclasses = (() => {
  const catalog = [
    ['a','Family A','gaba'], ['b','Family B','gaba'], ['glut','Glut family','glut'],
    ['chol','Chol family','chol'], ['astro','Astrocytes','astro']
  ].map(([id,label,broad_id],order) => ({id,label,broad_id,order,shortLabel:label,color:'#976dcc'}));
  return {version:'fixture-1',description:'Fixture alignment with published and provisional assignments.',catalog,
    classify(c,source,broad) {
      const i=Number(c.id.split('-').at(-1)), rodent=source.startsWith('ottenheimer_');
      const id=broad.id==='gaba'?(rodent?(i===2?'a':'b'):(i<=1?'a':'b')):broad.id;
      const entry=catalog.find(x=>x.id===id)||catalog[0];
      return {...entry,status:i===3?'Provisional reference transfer':'Published reference',
        basis:'Explicit fixture assignment',detail:'Known fixture boundary'};
    }};
})();`;

async function checkSubclasses(browser, origin, engineName) {
  const {page, errors, unexpected} = await mockedPage(browser, origin, {scheme:'subclass',subclassModule});
  try {
    assert.equal(await page.locator('#annotationScheme').inputValue(), 'subclass');
    const original = await page.evaluate(() => data.cells.map(c => c.cluster));
    let rows = await dataTab(page);
    assert.equal(rows.length,4);
    assertSummary(rows.find(r=>r.group==='Family A'),expectedSummary('mouse',[0,1]),'Finer merge of unequal original populations');
    assertSummary(rows.find(r=>r.group==='Family B'),expectedSummary('mouse',[2,3]),'Finer split inside original population');
    assert(rows.find(r=>r.group==='Family B').alignment_status.includes('Provisional'));
    assert(rows.every(r=>r.annotation_scheme==='subclass-fixture-1'));
    assert.equal(rows.reduce((n,r)=>n+Number(r.n),0),7);

    await page.locator('#cluster').selectOption('a'); await settled(page);
    rows=await dataTab(page);
    assert.equal(rows.length,1);
    assertSummary(rows[0],expectedSummary('mouse',[0,1]),'Fine-family selection');
    await page.getByRole('button',{name:'Find genes',exact:true}).click(); await settled(page);
    await page.locator('#discovery-scope').selectOption('genome');
    await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('splits an original population'));
    assert.equal(await page.locator('#output table').count(),0,'Partial source populations cannot use whole-source discovery summaries');
    await page.locator('#discovery-scope').selectOption('panel'); await settled(page);

    await page.locator('#annotationScheme').selectOption('shared'); await settled(page);
    rows=await dataTab(page);
    assert.equal(rows.length,3);
    await page.locator('#annotationScheme').selectOption('original'); await settled(page);
    rows=await dataTab(page);
    assert.equal(rows.length,4);
    assert.deepEqual(await page.evaluate(()=>data.cells.map(c=>c.cluster)),original,'Source annotations are immutable');
    await page.locator('#annotationScheme').selectOption('subclass'); await settled(page);
    assertSummary((await dataTab(page)).find(r=>r.group==='Family B'),expectedSummary('mouse',[2,3]),'Fine mode restores after other modes');

    await page.getByRole('button',{name:'UMAP',exact:true}).click(); await settled(page);
    const point=await page.locator('#output canvas').first().evaluate(c=>{
      const r=c.getBoundingClientRect();return {x:r.left+(20+660*3/6)*r.width/c.width,y:r.top+480*r.height/c.height};
    });
    await page.mouse.move(point.x,point.y);
    const tooltip=page.locator('.cluster-tooltip:visible').first();
    await tooltip.waitFor();
    assert((await tooltip.innerText()).includes('Provisional reference transfer'));
    assert((await tooltip.innerText()).includes('Original: Drd2_Pdzd2'));
    await page.mouse.move(0,0);

    await page.locator('#study-ottenheimer').waitFor({state:'attached'});
    await page.waitForFunction(()=>!document.querySelector('#study-ottenheimer').disabled);
    await page.locator('#study-ottenheimer').check();
    await page.getByRole('button',{name:'Compare',exact:true}).click(); await settled(page);
    const combined=await page.evaluate(()=>({parts:data.parts.map(p=>({id:p.id,prefix:p.prefix}))}));
    const prefix=id=>combined.parts.find(p=>p.id===id).prefix+' · ';
    rows=await dataTab(page);
    assert.equal(rows.reduce((n,r)=>n+Number(r.n),0),totalCells);
    assertSummary(rows.find(r=>r.group===prefix('mouse')+'Family A'),expectedSummary('mouse',[0,1]),'Yang remains separate');
    assertSummary(rows.find(r=>r.group===prefix('ottenheimer_mouse')+'Family A'),expectedSummary('ottenheimer_mouse',[2]),'Ottenheimer remains separate');

    await page.getByRole('button',{name:'Dot plot',exact:true}).click(); await settled(page);
    const labels=await page.locator('.compact-dot canvas').evaluateAll(nodes=>nodes.map(c=>JSON.parse(c.dataset.groupLabels)));
    assert.equal(labels.length,5);
    labels.forEach(x=>assert.deepEqual(x,labels[0],'Every source uses the same family row order'));
    rows=await tableRows(page);
    const absent=rows.find(r=>r.group===prefix('ottenheimer_mouse')+'Glut family');
    assert(absent); assert.equal(Number(absent.n),0); assert.equal(absent.mean,''); assert.equal(absent.pct,'');
    assert.equal(absent.status,'No assigned nuclei');

    await page.locator('#sharedClassNote summary').click();
    const downloadEvent=page.waitForEvent('download');
    await page.locator('#downloadClassMap').click();
    const download=await downloadEvent;
    assert.equal(download.suggestedFilename(),'VPViz-subclass-alignment.csv');
    const mapping=csvRows(fs.readFileSync(await download.path(),'utf8'));
    assert.equal(mapping.reduce((n,r)=>n+Number(r.nuclei),0),totalCells);
    const split=mapping.filter(r=>r.source_dataset==='mouse'&&r.original_cluster==='Drd2_Pdzd2');
    assert.deepEqual([...new Set(split.map(r=>r.aligned_subclass))].sort(),['Family A','Family B']);
    assert(split.some(r=>r.alignment_status==='Provisional reference transfer'));
    assert(mapping.every(r=>r.mapping_basis&&r.mapping_detail&&r.shared_class&&r.annotation_scheme==='subclass-fixture-1'));

    // Controlled asynchronous transfer: user actions cannot expose a temporary
    // unresolved classification, and an obsolete failure cannot replace Original.
    await page.locator('#annotationScheme').selectOption('shared'); await settled(page);
    await page.evaluate(()=>{
      window.originalFixtureMappings=VPVizSubclassMappings;
      window.VPVizSubclassMappings={...VPVizSubclassMappings,isReady:d=>!!d.subclassAnnotationsReady,
        prepare:d=>new Promise((resolve,reject)=>{
          window.finishFixtureMapping=()=>resolve({...d,subclassAnnotationsReady:true});
          window.failFixtureMapping=()=>reject(Error('Controlled sidecar failure'));
        })};
    });
    await page.locator('#annotationScheme').selectOption('subclass');
    await page.getByRole('button',{name:'Data',exact:true}).click();
    assert.match(await page.locator('#status').innerText(),/Loading subclass/);
    assert.equal(await page.locator('#output table').count(),0,'Pending sidecars produce no fallback table');
    assert(await page.locator('#cluster').isDisabled());
    await page.evaluate(()=>finishFixtureMapping()); await settled(page);
    assert.equal((await dataTab(page)).reduce((n,r)=>n+Number(r.n),0),totalCells);
    await page.locator('#annotationScheme').selectOption('shared'); await settled(page);
    await page.evaluate(()=>{data={...data,subclassAnnotationsReady:false};});
    await page.locator('#annotationScheme').selectOption('subclass');
    await page.locator('#annotationScheme').selectOption('original'); await settled(page);
    await page.evaluate(async()=>{failFixtureMapping();await Promise.resolve();await Promise.resolve();});
    assert.equal(await page.locator('#annotationScheme').inputValue(),'original');
    assert(!/Controlled sidecar failure/.test(await page.locator('#status').innerText()));
    assert.equal((await dataTab(page)).reduce((n,r)=>n+Number(r.n),0),totalCells);
    await page.evaluate(()=>{window.VPVizSubclassMappings=originalFixtureMappings;});
    assert.deepEqual(unexpected,[]);assert.deepEqual(errors,[]);
    console.log(engineName+': subclass split/merge arithmetic, source isolation, uncertainty, hover, discovery guard, missing rows and exports passed');
  } finally {await page.close();}
}

(async()=>{
  const server=http.createServer((req,res)=>{
    const pathname=new URL(req.url,'http://localhost').pathname;
    const target=path.resolve(siteRoot,'.'+(pathname==='/'?'/index.html':decodeURIComponent(pathname)));
    if(!target.startsWith(siteRoot+path.sep)){res.writeHead(403).end();return;}
    if(target===path.join(siteRoot,'index.html')){res.setHeader('Content-Type','text/html');res.end(servedHTML());return;}
    fs.readFile(target,(error,bytes)=>{if(error){res.writeHead(404).end();return;}
      res.setHeader('Content-Type',target.endsWith('.js')?'application/javascript':'application/octet-stream');res.end(bytes);});
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port+'/';
  try{
    const requested=(process.env.VPVIZ_TEST_BROWSERS||'chromium,firefox').split(',');
    for(const engine of [chromium,firefox].filter(e=>requested.includes(e.name()))){
      const browser=await engine.launch();try{await checkSubclasses(browser,origin,engine.name());}finally{await browser.close();}
    }
  }finally{await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
