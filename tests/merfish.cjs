'use strict';
const {engines}=require('./browser-engines.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib');
const root='site/merfish-data/allen_mouse_merfish/';
const d=JSON.parse(fs.readFileSync(root+'index.json')),q=JSON.parse(fs.readFileSync(root+'qc.json')),a=JSON.parse(fs.readFileSync(root+'anatomy.json'));
assert.equal(d.cells.length,16440);assert.equal(d.genes.length,500);assert.equal(q.donors,1);assert.equal(q.absent_raw_matrix_cells,22);assert.equal(q.zero_transcript_cells_excluded,0);
assert.equal(new Set(d.cells.map(c=>c.id)).size,16440);assert.equal(new Set(d.cells.map(c=>c.section)).size,12);
assert(d.cells.every(c=>c.kim_id===835&&Number.isFinite(c.spatial_x)&&Number.isFinite(c.spatial_y)));
assert.equal(a.points.length,29721);assert.equal(a.points.filter(p=>p[3]).length,16462);
assert.equal(a.points.filter(p=>['SI','MA'].includes(p[4])).length,26227);
assert.equal(a.points.filter(p=>p[3]&&['SI','MA'].includes(p[4])).length,12968);
const totals=new Uint32Array(d.cells.length);
for(let g=0;g<d.genes.length;g++){
 const bytes=zlib.gunzipSync(fs.readFileSync(root+'genes/'+g+'.bin.gz')),n=bytes.length/4;assert(Number.isInteger(n));let prev=-1;
 for(let j=0;j<n;j++){const i=bytes.readUInt16LE(j*2),x=bytes.readUInt16LE((j+n)*2);assert(i>prev&&i<totals.length&&x>0);totals[i]+=x;prev=i}
}
assert.deepEqual(Array.from(totals),d.totals);
(async()=>{for(const engine of engines){
 const browser=await engine.launch();
 try{
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8000/#view=1&studies=merfish&datasets=allen_mouse_merfish&tab=Spatial&gene=Drd1');
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('16,440 cells'),{},{timeout:90000});
  assert.equal(await page.locator('.spatial-section canvas').count(),12);
  await page.getByRole('button',{name:'Compare Kim VP and Allen SI/MA'}).click();
  await page.waitForFunction(()=>document.querySelectorAll('.spatial-section canvas').length===28);
  assert((await page.locator('.spatial-dataset').innerText()).includes('12,968'));
  await page.goto('http://127.0.0.1:8000/#view=1&studies=merfish,xenium&datasets=allen_mouse_merfish,hmba_marmoset_xenium&tab=Spatial&gene=Drd1');await page.reload();
  await page.waitForFunction(()=>document.querySelectorAll('.spatial-dataset .spatial-section canvas').length===18,{},{timeout:90000});
  assert.equal(await page.locator('.spatial-dataset').count(),2);
  await page.locator('#gene').fill('NotARealGene');await page.locator('#gene').press('Tab');
  await page.waitForFunction(()=>[...document.querySelectorAll('.spatial-dataset')].every(x=>x.textContent.includes('not measured')));
  assert.deepEqual(errors,[]);console.log(engine.name()+': MERFISH counts, mask comparison and separate spatial datasets verified');
 }finally{await browser.close()}
}})().catch(e=>{console.error(e);process.exit(1)});
