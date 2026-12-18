'use strict';
const {engines}=require('./browser-engines.cjs'),assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib');
const root='site/zhang-data/zhang_mouse_merfish/';
const d=JSON.parse(fs.readFileSync(root+'index.json')),q=JSON.parse(fs.readFileSync(root+'qc.json')),a=JSON.parse(fs.readFileSync(root+'anatomy.json'));
assert.equal(q.kim_vp,17615);assert.equal(q.allen_si_ma,29035);assert.equal(q.intersection,13489);
assert.deepEqual(q.per_donor.map(x=>x.kim_vp),[8904,3403,5308,0]);
assert.equal(d.cells.length,17615-q.absent_raw_matrix_cells-q.zero_transcript_cells_excluded);
assert.equal(d.cells.length,q.qc_pass_cells);assert.equal(d.genes.length,1122);assert.equal(q.donors,3);
assert.equal(new Set(d.cells.map(c=>c.id)).size,d.cells.length);
assert.equal(new Set(d.cells.map(c=>c.sample)).size,3);
assert.equal(new Set(d.cells.map(c=>c.section)).size,q.sections);
assert(d.cells.every(c=>c.kim_id===835&&Number.isFinite(c.spatial_x)&&Number.isFinite(c.spatial_y)&&c.plane===(c.sample.endsWith('3')?'sagittal':'coronal')));
for(const k of q.per_donor.slice(0,3))assert.equal(d.cells.filter(c=>c.sample===k.donor).length,k.qc_pass_cells);
assert.equal(a.points.filter(p=>p[3]).length,17615);
assert.equal(a.points.filter(p=>['SI','MA'].includes(p[4])).length,29035);
assert.equal(a.points.filter(p=>p[3]&&['SI','MA'].includes(p[4])).length,13489);
const totals=new Uint32Array(d.cells.length);
for(let g=0;g<d.genes.length;g++){
 const bytes=zlib.gunzipSync(fs.readFileSync(root+'genes/'+g+'.bin.gz')),n=bytes.length/4;assert(Number.isInteger(n));let prev=-1;
 for(let j=0;j<n;j++){const i=bytes.readUInt16LE(j*2),x=bytes.readUInt16LE((j+n)*2);assert(i>prev&&i<totals.length&&x>0);totals[i]+=x;prev=i}
}
assert.deepEqual(Array.from(totals),d.totals);
const base='http://127.0.0.1:8000/#view=1&studies=zhang&datasets=zhang_mouse_merfish';
(async()=>{for(const engine of engines){
 const browser=await engine.launch();
 try{
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base+'&tab=Spatial&gene=Lepr');
  await page.waitForFunction(n=>document.querySelectorAll('.spatial-section canvas').length===n,q.sections,{timeout:90000});
  assert.equal(await page.locator('.spatial-donor').count(),3);
  assert.match(await page.locator('.spatial-donor').last().innerText(),/sagittal/);
  await page.getByRole('button',{name:'Compare Kim VP and Allen SI/MA'}).click();
  await page.waitForFunction(()=>document.querySelectorAll('.spatial-dataset')[0]?.textContent.includes('13,489'));
  await page.goto(base+'&tab=UMAP&gene=Drd2&annotationScheme=shared');await page.reload();
  await page.waitForFunction(()=>document.querySelectorAll('#output canvas').length===2,{},{timeout:90000});
  assert.equal(await page.evaluate(()=>data.cells.length),d.cells.length);
  assert.equal(await page.locator('#sample option').count(),4);
  assert(await page.evaluate(()=>data.cells.some(c=>getAnnotationInfo(c,data).id==='gaba')));
  const donorIndex=await page.locator('#sample').evaluate(e=>[...e.options].findIndex(o=>o.value==='Zhuang-ABCA-2'));
  assert(donorIndex>0);
  const slider=page.locator('#sampleSlider');await slider.focus();await slider.press('Home');
  for(let i=0;i<donorIndex;i++)await slider.press('ArrowRight');
  assert.equal(await page.locator('#sample').inputValue(),'Zhuang-ABCA-2');
  await page.waitForFunction(n=>document.querySelector('#status').textContent.includes(n.toLocaleString()+' cells'),q.per_donor[1].qc_pass_cells,{timeout:60000});
  await page.goto('http://127.0.0.1:8000/#view=1&studies=merfish,zhang&datasets=allen_mouse_merfish,zhang_mouse_merfish&tab=Spatial&gene=Lepr');await page.reload();
  await page.waitForFunction(()=>document.querySelectorAll('.spatial-dataset').length===2&&document.querySelectorAll('.spatial-dataset')[0].textContent.includes('not measured')&&document.querySelectorAll('.spatial-donor').length===3,{},{timeout:90000});
  assert.equal(await page.locator('.spatial-donor').count(),3);
  assert.deepEqual(errors,[]);console.log(engine.name()+': Zhang raw counts, Kim mask, donor sections, shared typing, slicing and separate spatial studies verified');
 }finally{await browser.close()}
}})().catch(e=>{console.error(e);process.exit(1)});
