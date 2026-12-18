'use strict';
const {engines}=require('./browser-engines.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs'),zlib=require('node:zlib');
const root='site/xenium-data/hmba_marmoset_xenium/';
const d=JSON.parse(fs.readFileSync(root+'index.json')),qc=JSON.parse(fs.readFileSync(root+'qc.json'));
assert.equal(d.cells.length,12248);assert.equal(d.genes.length,300);assert.equal(qc.genes_roundtrip_verified,300);
assert.equal(new Set(d.cells.map(c=>c.id)).size,12248);
assert.equal(new Set(d.cells.map(c=>c.sample)).size,1);assert.equal(new Set(d.cells.map(c=>c.section)).size,6);
assert(d.cells.every(c=>c.region==='VeP'&&Number.isFinite(c.spatial_x)&&Number.isFinite(c.spatial_y)));
assert(!d.genes.includes('PENK'));
const totals=new Uint32Array(d.cells.length);
const positive={};
for(let g=0;g<d.genes.length;g++){
 const bytes=zlib.gunzipSync(fs.readFileSync(root+'genes/'+g+'.bin.gz'));assert.equal(bytes.length%4,0);const n=bytes.length/4;let prev=-1;
 positive[d.genes[g]]=n;
 for(let j=0;j<n;j++){const i=bytes.readUInt16LE(j*2),x=bytes.readUInt16LE((j+n)*2);assert(i>prev&&i<totals.length&&x>0);totals[i]+=x;prev=i}
}
assert.deepEqual(Array.from(totals),d.totals);assert.equal(positive.DRD1,1823);assert.equal(positive.DRD2,1881);
(async()=>{
 for(const engine of engines){
  const browser=await engine.launch();
  try{
   const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:8000/#view=1&studies=xenium&datasets=hmba_marmoset_xenium&tab=Spatial&gene=DRD1');
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('12,248 cells'),{},{timeout:90000});
   assert.equal(await page.locator('.spatial-section canvas').count(),6);
   assert(await page.locator('#study-xenium').isChecked());
   const canonical=['mouse','allen_mouse_merfish','zhang_mouse_merfish','ottenheimer_mouse','ottenheimer_rat','hmba_marmoset_xenium','macaque','hmba_macaque','baboon','human'];
   assert.deepEqual(await page.locator('.species-stops button').evaluateAll(es=>es.map(e=>e.dataset.species)),canonical);
   assert.deepEqual(await page.evaluate(()=>sampleComparisonOrder),canonical);
   assert.equal(await page.evaluate(()=>data.genes.length),300);
   await page.getByRole('button',{name:'Data',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('#output tbody tr'));
   await page.locator('#gene').fill('PENK');await page.locator('#gene').press('Tab');
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Gene not found'));
   await page.locator('#gene').fill('DRD1');await page.locator('#gene').press('Tab');
   await page.getByRole('button',{name:'Cross-species',exact:true}).click();
   await page.locator('#panel').selectOption({label:'Feeding-related receptors'});
   const genes=(await page.locator('#panel').inputValue()).split(',');
   await page.waitForFunction(n=>document.querySelectorAll('.cross-panel-gene canvas').length===n,genes.length,{timeout:90000});
   assert.deepEqual(await page.locator('.cross-panel-gene').evaluateAll(es=>es.map(e=>e.dataset.gene)),genes);
   const result=await page.locator('.cross-panel-gene canvas').evaluateAll(cs=>cs.map(c=>({gene:c.dataset.gene,rows:JSON.parse(c.dataset.sampleComparison)})));
   for(const {gene,rows} of result){
    const r=rows[0];assert.equal(r.id,'hmba_marmoset_xenium');
    if(!d.genes.includes(gene.toUpperCase())){assert.equal(r.reason,'Not measured');assert.deepEqual(r.samples,[]);assert.equal(r.mean,undefined)}
    else{assert.equal(r.samples.length,1);assert(Math.abs(r.mean-100*positive[gene.toUpperCase()]/d.cells.length)<1e-9)}
   }
   assert(await page.locator('button[data-species="hmba_marmoset_xenium"] img').evaluate(e=>e.complete&&e.naturalWidth>0&&e.src.endsWith('marmoset.svg')));
   await page.locator('#panel').selectOption('');
   await page.waitForFunction(()=>document.querySelector('.sample-right-panel canvas')&&!document.querySelector('.cross-panel-gene'));
   // Mixed assay selection must show genes measured in sequencing but absent in Xenium.
   const shared=new URL('http://127.0.0.1:8000/');
   shared.hash=new URLSearchParams({view:'1',studies:'yang,xenium',datasets:'mouse,hmba_marmoset_xenium',tab:'Cross-species',panel:genes.join(','),gene:'DRD1'}).toString();
   await page.goto(shared.href);await page.reload();
   await page.waitForFunction(n=>document.querySelectorAll('.cross-panel-gene canvas').length===n,genes.length,{timeout:120000});
   const mixed=await page.locator('.cross-panel-gene canvas').evaluateAll(cs=>cs.map(c=>({gene:c.dataset.gene,rows:JSON.parse(c.dataset.sampleComparison)})));
   assert(mixed.every(x=>x.rows.map(r=>r.id).join(',')==='mouse,hmba_marmoset_xenium'));
   assert(mixed.some(x=>x.rows[0].samples?.length&&x.rows[1].reason==='Not measured'));
   assert(mixed.some(x=>x.rows.every(r=>r.samples?.length)));
   // A deliberately reverse-ordered shared view must display the same canonical order in every plot.
   const order=['mouse','hmba_marmoset_xenium','macaque','baboon'];
   shared.hash=new URLSearchParams({view:'1',studies:'yang,xenium',datasets:[...order].reverse().join(','),tab:'Dot plot',multi:'Drd1',gene:'Drd1'}).toString();
   await page.goto(shared.href);await page.reload();
   await page.waitForFunction(()=>document.querySelectorAll('.comparison-chart-column canvas').length===4,{},{timeout:120000});
   assert.deepEqual(await page.locator('.comparison-chart-column').evaluateAll(es=>es.map(e=>e.dataset.species)),order);
   assert.deepEqual(await page.evaluate(()=>data.parts.map(p=>p.id)),order);
   await page.getByRole('button',{name:'Cross-species',exact:true}).click();
   await page.waitForFunction(()=>{const c=document.querySelector('canvas[data-sample-comparison]');return c&&JSON.parse(c.dataset.sampleComparison).length===4},{},{timeout:90000});
   assert.deepEqual(await page.locator('canvas[data-sample-comparison]').evaluate(c=>JSON.parse(c.dataset.sampleComparison).map(r=>r.id)),order);
   assert.deepEqual(errors,[]);
   console.log(engine.name()+': Xenium exact counts, spatial sections and absent-gene handling passed');
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exit(1)});
