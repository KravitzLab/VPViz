'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),crypto=require('node:crypto');
const root=process.env.VPVIZ_POGONA_ROOT||'site/pogona-data/hain_pogona';
const d=JSON.parse(fs.readFileSync(root+'/index.json')),q=JSON.parse(fs.readFileSync(root+'/qc.json')),packed=fs.readFileSync(root+'/expression.bin.gz'),raw=zlib.gunzipSync(packed);
assert.equal(crypto.createHash('sha256').update(packed).digest('hex'),q.expression_sha256);
assert.equal(d.cells.length,113);assert.equal(new Set(d.cells.map(c=>c.sample)).size,6);assert.equal(d.genes.length,21217);assert.equal(raw.length,4*113*21217);
const sums=new Float64Array(113);
for(let i=0;i<d.genes.length;i++){let n=0;for(let j=0;j<113;j++){const x=raw.readFloatLE(4*(i*113+j));assert(Number.isFinite(x)&&x>=0);sums[j]+=Math.expm1(x);n+=x>0}if(Object.hasOwn(q.markers,d.genes[i]))assert.equal(n,q.markers[d.genes[i]])}
assert(sums.every(x=>Math.abs(x-10000)<0.01));
if(process.env.VPVIZ_DATA_ONLY==='1'){console.log('Pogona bundle verified');process.exit(0)}
const engines=process.env.VPVIZ_LOCAL_CHROMIUM?[require('playwright').chromium]:require('./browser-engines.cjs').engines;
(async()=>{for(const engine of engines){
 const browser=await engine.launch(process.env.VPVIZ_LOCAL_CHROMIUM?{executablePath:process.env.VPVIZ_LOCAL_CHROMIUM,args:['--no-sandbox']}:{});
 try{
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const base='http://127.0.0.1:8000/',url=base+'#view=1&studies=pogona&datasets=hain_pogona&tab=UMAP&gene=GAD1&annotationScheme=original';
  await page.goto(url);
  assert.equal(await page.locator('#experimentalDatasets').isChecked(),false);
  assert.equal(await page.locator('label[for="study-pogona"]').isVisible(),false);
  assert.equal(await page.locator('label[for="study-axolotl"]').isVisible(),false);
  assert.match(await page.locator('#status').innerText(),/Enable them in Settings/);
  await page.locator('#openSettings').click();
  await page.locator('#experimentalDatasets').check();
  await page.locator('#closeSettings').click();
  await page.waitForFunction(()=>document.querySelectorAll('#output canvas').length===2,{},{timeout:90000});
  assert.equal(await page.evaluate(()=>data.cells.length),113);
  assert(await page.locator('#experimentalNotice').isVisible());
  assert.equal(await page.evaluate(async()=>Array.from(await values('GAD1')).filter(x=>x>0).length),95);
  await page.reload();await page.waitForFunction(()=>document.querySelectorAll('#output canvas').length===2,{},{timeout:90000});
  assert(await page.locator('#experimentalDatasets').isChecked());
  await page.locator('#openSettings').click();
  await page.locator('#experimentalDatasets').uncheck();
  await page.locator('#closeSettings').click();
  assert.equal(await page.locator('label[for="study-pogona"]').isVisible(),false);
  assert.equal(await page.evaluate(()=>activeDatasets.has('hain_pogona')),false);
  assert.equal(await page.evaluate(()=>sourceDatasets.includes('wang_axolotl')),false);
  assert.equal(await page.locator('#experimentalNotice').isVisible(),false);
  assert.deepEqual(errors,[]);
  console.log(engine.name()+': default gate, explicit opt-in, expression, persistence and removal verified');
 }finally{await browser.close()}
}})().catch(e=>{console.error(e);process.exit(1)});
