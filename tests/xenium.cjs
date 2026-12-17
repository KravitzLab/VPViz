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
   assert.equal(await page.evaluate(()=>data.genes.length),300);
   await page.getByRole('button',{name:'Data',exact:true}).click();
   await page.waitForFunction(()=>document.querySelector('#output tbody tr'));
   await page.locator('#gene').fill('PENK');await page.locator('#gene').press('Tab');
   await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Gene not found'));
   assert.deepEqual(errors,[]);
   console.log(engine.name()+': Xenium exact counts, spatial sections and absent-gene handling passed');
  }finally{await browser.close()}
 }
})().catch(e=>{console.error(e);process.exit(1)});
