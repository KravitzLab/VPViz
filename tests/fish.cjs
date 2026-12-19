'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),crypto=require('node:crypto');
const root=process.env.VPVIZ_FISH_ROOT||'site/fish-data';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const specs=[
 ['tibi_goldfish','goldfish',367,21427,40161,'GAD2',345],
 ['pandey_zebrafish','zebrafish',194,32191,27383,'lhx6',194],
 ['lamanna_lamprey','lamprey',217,16411,13505,'GAD1/2',215]
];
for(const [id,study,n,g,source,gene,positive] of specs){
 const read=f=>fs.readFileSync(root+'/'+id+'/'+f),json=f=>JSON.parse(read(f));
 const d=json('index.json'),q=json('qc.json'),packed=read('expression.bin.gz'),raw=zlib.gunzipSync(packed);
 assert.equal(sha(packed),q.expression_sha256);assert.equal(d.dataset_id,id);assert.equal(d.cells.length,n);assert.equal(d.genes.length,g);assert.equal(q.source_cells,source);
 assert(q.counts_match_source&&q.candidate_only&&d.candidate_only);
 assert.equal(new Set(d.genes.map(x=>x.toUpperCase())).size,g);assert.equal(raw.length,2*n*g);assert.equal(new Set(d.cells.map(c=>c.id)).size,n);
 assert(d.cells.every(c=>c.sample===null&&c.source_sample&&c.celltype==='GABAergic neurons'));
 const counts={};for(const c of d.cells)counts[c.cluster]=(counts[c.cluster]||0)+1;assert.deepEqual(counts,q.clusters);
 if(study==='zebrafish')assert.deepEqual(counts,{'MGE dual / unresolved':74,'MGE dual / comparator marker-positive':120});
 if(study==='lamprey')assert.deepEqual(counts,{'TeInh5 / 65':111,'TeInh5 / 69':106});
 const sums=new Float64Array(n),disc=json('discovery/index.json'),clusterIndex=new Map(disc.clusters.map((c,i)=>[c.label,i]));
 const summaries=disc.clusters.map(c=>JSON.parse(zlib.gunzipSync(read('discovery/'+c.file))));
 assert.deepEqual(disc.genes,d.genes);
 const indices=d.cells.map(c=>clusterIndex.get(c.cluster));assert(indices.every(Number.isInteger));
 for(let i=0;i<g;i++){
  const det=new Float64Array(summaries.length),log=new Float64Array(summaries.length);
  for(let j=0;j<n;j++){const x=raw.readUInt16LE(2*(i*n+j)),k=indices[j];sums[j]+=x;det[k]+=Number(x>0);log[k]+=Math.log1p(x*10000/d.totals[j]);}
  for(let k=0;k<summaries.length;k++){assert.equal(det[k],summaries[k].detected[i]);assert(Math.abs(log[k]-summaries[k].sum_log1p_cp10k[i])<1e-9)}
  const count=det.reduce((a,b)=>a+b,0);if(Object.hasOwn(q.markers,d.genes[i]))assert.equal(count,q.markers[d.genes[i]]);if(d.genes[i]===gene)assert.equal(count,positive);
 }
 assert(d.genes.includes(gene));assert.deepEqual(Array.from(sums),d.totals);
 const u=json('umap/index.json');assert.equal(u.source_manifest_sha256,sha(read('index.json')));assert.equal(u.cell_ids_sha256,sha(JSON.stringify(d.cells.map(c=>c.id))));assert.equal(u.sha256,sha(zlib.gunzipSync(read('umap/pca.f32.gz'))));
 console.log(id+': '+n+' cells, '+g+' features, raw counts, detection, summaries and embedding verified');
}
if(process.env.VPVIZ_DATA_ONLY==='1')process.exit(0);
const {engines}=require('./browser-engines.cjs');
(async()=>{for(const engine of engines){
 const browser=await engine.launch();try{
 for(const [id,study,n,g,source,gene,positive] of specs){
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8000/#view=1&studies='+study+'&datasets='+id+'&tab=UMAP&gene='+encodeURIComponent(gene)+'&annotationScheme=original');
  assert.equal(await page.locator('button[data-species="'+id+'"]').isVisible(),false);
  assert.match(await page.locator('#status').innerText(),/Enable them in Settings/);
  await page.locator('#openSettings').click();await page.locator('#experimentalDatasets').check();await page.locator('#closeSettings').click();
  await page.waitForFunction(id=>data?.sourceDataset===id&&document.querySelectorAll('#output canvas').length===2,id,{timeout:90000});
  assert(await page.locator('#experimentalNotice').isVisible());
  assert.equal(await page.evaluate(()=>data.cells.length),n);
  assert.equal(await page.evaluate(async gene=>Array.from(await values(gene)).filter(x=>x>0).length,gene),positive);
  assert(await page.evaluate(()=>data.cells.every(c=>getAnnotationInfo(c,data).id==='gaba')));
  const rows=await page.evaluate(()=>compositionCounts(data,data.cells.map((_,i)=>i)));assert.equal(rows[0].counts.gaba,n);assert.equal(rows[0].samples.length,0);
  assert.match(await page.locator('[data-species="'+id+'"]').innerText(),/Unverified VP/);
  assert.match(await page.evaluate(()=>buildShareURL()),new RegExp(id));
  assert.deepEqual(errors,[]);await page.close();console.log(engine.name()+': '+id+' gate, expression, typing and sharing verified');
 }
 }finally{await browser.close()}
}})().catch(e=>{console.error(e);process.exit(1)});
