'use strict';
const {engines}=require('./browser-engines.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs'),zlib=require('node:zlib');
const root=(process.env.VPVIZ_TEST_DATA||'site/data').replace(/\/$/,'')+'/';
const classes=require('../assets/cell-classes.js');

(async()=>{
 const marker=fs.existsSync(root+'human-version.json')?'human-version.json':'version.json';
 const release=JSON.parse(fs.readFileSync(root+marker)).datasets?.hmba_macaque;
 if(!release?.verified){
  assert(!process.env.VPVIZ_REQUIRE_HMBA_MACAQUE,'Verified HMBA macaque release is required');
  console.log('HMBA macaque not published; skipping optional integration test');return;
 }
 const d=JSON.parse(fs.readFileSync(root+'hmba_macaque/index.json'));
 const qc=JSON.parse(fs.readFileSync(root+'hmba_macaque/qc.json'));
 assert.equal(d.dataset_id,'hmba_macaque');assert.equal(d.species,'macaque');
 assert.equal(d.study,'HMBA');assert.equal(d.cells.length,11057);assert.equal(d.genes.length,16630);
 assert.equal(new Set(d.cells.map(c=>c.id)).size,d.cells.length);
 assert.equal(d.totals.length,d.cells.length);
 assert(d.cells.every(c=>c.region==='VeP'&&c.study==='HMBA'&&c.sex==='male'));
 assert.equal(qc.genes_roundtrip_verified,16630);
 const donors=new Map();for(const c of d.cells)donors.set(c.sample,(donors.get(c.sample)||0)+1);
 assert.deepEqual([...donors].sort(),[['QM23.50.002',4290],['QM23.50.003',6767]]);
 assert(d.cells.every(c=>classes.classify(c,'hmba_macaque').id!=='unresolved'),
  'Every imported published group has a reviewed broad display class');
 const gene=d.genes.find(g=>g.toLowerCase()==='drd2');assert(gene);
 const bytes=zlib.gunzipSync(fs.readFileSync(root+'hmba_macaque/genes/'+d.genes.indexOf(gene)+'.bin.gz'));
 const n=bytes.length/4,counts=new Map();
 for(let j=0;j<n;j++)counts.set(bytes.readUInt16LE(j*2),bytes.readUInt16LE((n+j)*2));
 const expected=new Map();
 d.cells.forEach((c,i)=>{
  const row=expected.get(c.cluster)||{n:0,detected:0,sum:0};
  row.n++;if(counts.has(i)){row.detected++;row.sum+=Math.log1p(counts.get(i)*10000/d.totals[i])}
  expected.set(c.cluster,row);
 });
 for(const engine of engines){
  const browser=await engine.launch();
  try{
   const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:8000/');
   await page.waitForFunction(()=>!document.querySelector('#study-hmba').disabled);
   assert(await page.locator('button[data-species="macaque"]').isVisible());
   assert(await page.locator('button[data-species="hmba_macaque"]').isVisible());
   assert(await page.locator('#datasetStudy').isHidden());
   await page.locator('button[data-species="hmba_macaque"]').click();
   await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('Macaque · HMBA · 11,057 nuclei'),{},{timeout:60000});
   assert.equal(await page.locator('#count-hmba_macaque').textContent(),'11,057');
   assert.match(await page.locator('#count-human').textContent(),/25,455 nuclei/);
   await page.locator('#annotationScheme').selectOption('original');
   await page.locator('#gene').fill(gene);await page.locator('#gene').press('Tab');
   await page.getByRole('button',{name:'Data',exact:true}).click();
   await page.waitForFunction(g=>document.querySelector('#output tbody tr')?.cells[1].textContent===g,gene);
   const rows=await page.locator('#output tbody tr').evaluateAll(rs=>rs.map(r=>Array.from(r.cells,c=>c.textContent)));
   assert.equal(rows.length,expected.size);
   for(const [label,,total,mean,pct] of rows){
    const e=expected.get(label);assert(e,label);assert.equal(Number(total),e.n);
    assert(Math.abs(Number(mean)-e.sum/e.n)<0.000051,label+' mean uses this source’s denominator');
    assert(Math.abs(Number(pct)-100*e.detected/e.n)<0.000051,label+' detection includes zeros');
   }
   for(const [donor,count] of donors){
    await page.locator('#sample').selectOption(donor,{force:true});
    await page.waitForFunction(n=>document.querySelector('#status').textContent.includes(n.toLocaleString()+' nuclei'),count);
    assert.equal(await page.locator('#output tbody tr').evaluateAll(rs=>rs.reduce((n,r)=>n+Number(r.cells[2].textContent),0)),count);
   }
   await page.locator('#clearFilters').click();
   await page.locator('button[data-species="macaque"]').click();
   await page.waitForFunction(()=>document.querySelector('#status').textContent.startsWith('macaque · 49,542 nuclei'));
   await page.getByRole('button',{name:'UMAP',exact:true}).click();
   await page.locator('button[data-species="mouse"]').click();
   for(const id of ['mouse','macaque','hmba_macaque','baboon','human']){const tile=page.locator('button[data-species="'+id+'"]');if(await tile.getAttribute('aria-pressed')!=='true')await tile.click({modifiers:['Control']});}
   await page.waitForFunction(()=>document.querySelectorAll('.compare-tile canvas').length===10,{},{timeout:60000});
   const panels=await page.locator('.compare-tile[data-row="clusters"]').evaluateAll(es=>es.map(e=>({id:e.dataset.species,title:e.querySelector('h3').textContent})));
   assert.match(panels.find(p=>p.id==='macaque').title,/Macaque · Yang\/Fang/);
   assert.match(panels.find(p=>p.id==='hmba_macaque').title,/Macaque · HMBA/);
   const identity=await page.evaluate(()=>({
    unique:new Set(data.cells.map(c=>c.id)).size,total:data.cells.length,
    sources:data.parts.map(p=>({id:p.id,n:p.d.cells.length}))
   }));
   assert.equal(identity.unique,identity.total);assert.equal(identity.total,181908);
   assert.equal(identity.sources.find(p=>p.id==='hmba_macaque').n,11057);
   await page.locator('button[data-species="hmba_macaque"]').click();await page.locator('button[data-species="human"]').click({modifiers:['Control']});
   await page.waitForFunction(()=>document.querySelectorAll('.compare-tile canvas').length===4);
   assert(await page.locator('button[data-species="hmba_macaque"]').isVisible());
   assert(await page.getByRole('button',{name:'Human · Johansen',exact:true}).isVisible());
   assert.deepEqual(errors,[]);
   console.log(engine.name()+': native HMBA macaque identities, donor slicing, exact expression summaries and separate study panels passed');
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exit(1)});
