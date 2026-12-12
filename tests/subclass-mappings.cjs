// Verify that derived annotations cannot silently attach to different nuclei.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const zlib=require('node:zlib');
const crypto=require('node:crypto');
const code=fs.readFileSync(path.join(__dirname,'../assets/subclass-mappings.js'),'utf8');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const dataset=id=>({species:id,sourceDataset:id,sourceManifestSHA256:sha(id),genes:['Gene'],totals:[5,8],
  cells:[{id:'same-barcode-1',cluster:'Original A'},{id:'same-barcode-2',cluster:'Original B'}]});
function sidecar(d){return {schema:1,source_dataset:d.sourceDataset,source_manifest_sha256:d.sourceManifestSHA256,
  barcode_sha256:sha(d.cells.map(c=>c.id).join('\n')+'\n'),n_cells:2,reference:'HMBA_MACAQUE',reference_release:'20261031',mapper_version:'test',method:'Fixture',
  labels:[{levels:{subclass:{id:'sub-a',label:'Subclass A'},cluster:{id:'cl-a',label:'Cluster A'}}},{levels:{subclass:{id:'sub-b',label:'Subclass B'},cluster:{id:'cl-b',label:'Cluster B'}}}],
  assignments:[1,0],support_fields:[['subclass','bootstrap_probability'],['subclass','avg_correlation']],support:[[.85,.4],[1,.8]],
  validation_codes:['pending','supported','unresolved'],validation_status:[1,2],validation_policy:{name:'Fixture policy'},
  reason_codes:['supported','reference_family_disagreement'],reason_descriptions:['Supported by both references','The two reference families differ'],validation_reason:[0,1],
  primary_family_min_bootstrap:[.8,1],secondary_family_min_bootstrap:[.9,.5]};}
function runtime(payloads){
  const requests=[];
  const context={crypto:crypto.webcrypto,TextEncoder,Response,DecompressionStream,AbortSignal,
    fetch:async url=>{requests.push(url);const id=url.split('/').at(-1).split('.')[0];
      return payloads[id]?new Response(zlib.gzipSync(JSON.stringify(payloads[id]))):new Response('Missing',{status:404});}};
  vm.createContext(context);vm.runInContext(code,context);
  return {...context.VPVizSubclassMappings,requests};
}
(async()=>{
  const d=dataset('mouse'),before=JSON.stringify(d),a=sidecar(d),api=runtime({mouse:a});
  const prepared=await api.prepare(d);
  assert.equal(JSON.stringify(d),before,'Original source objects are not mutated');
  assert.notEqual(prepared,d);assert.notEqual(prepared.cells,d.cells);
  assert.equal(prepared.cells[0].harmonized_mapping.levels.cluster.id,'cl-b');
  assert.equal(prepared.cells[0].harmonized_mapping.levels.subclass.bootstrap_probability,.85);
  assert.equal(prepared.cells[1].harmonized_mapping.validation_status,'unresolved');
  assert.equal(prepared.cells[1].harmonized_mapping.validation.reason,'reference_family_disagreement');
  assert.equal(prepared.cells[1].harmonized_mapping.validation.description,'The two reference families differ');
  assert.equal(prepared.cells[0].harmonized_mapping.validation.primary_family_min_bootstrap,.8);
  assert.equal(prepared.cells[1].harmonized_mapping.validation.secondary_family_min_bootstrap,.5);
  assert.equal(await api.prepare(d),prepared,'Cached derived data is reused');assert.equal(api.requests.length,1);
  assert.equal(await api.prepare(prepared),prepared);
  for(const [name,alter,pattern] of [
    ['manifest content',x=>x.source_manifest_sha256=sha('different'),/do not match/],
    ['barcode order',x=>x.barcode_sha256=sha('reversed'),/do not match/],
    ['nucleus count',x=>x.n_cells=3,/do not match/],
    ['source identity',x=>x.source_dataset='macaque',/do not match/],
    ['assignment range',x=>x.assignments[0]=99,/per-nucleus/],
    ['assignment length',x=>x.assignments.pop(),/structure/],
    ['support range',x=>x.support[0][0]=1.01,/support value/],
    ['correlation range',x=>x.support[0][1]=-1.1,/support value/],
    ['support shape',x=>x.support[0].pop(),/per-nucleus/],
    ['support target',x=>x.support_fields[0][0]='invalid',/support field/],
    ['reason range',x=>x.validation_reason[0]=99,/validation reason/],
    ['reason descriptions',x=>x.reason_descriptions.pop(),/descriptions/],
    ['ancestor support range',x=>x.primary_family_min_bootstrap[0]=1.1,/ancestor support/],
    ['ancestor support length',x=>x.secondary_family_min_bootstrap.pop(),/ancestor support/]
  ]){
    const broken=structuredClone(a);alter(broken);
    await assert.rejects(runtime({mouse:broken}).prepare(d),pattern,name+' mismatch must fail closed');
  }
  await assert.rejects(runtime({}).prepare(d),/unavailable/);
  const macaque=dataset('macaque'),ma=sidecar(macaque);ma.assignments=[0,1];
  const compare={species:'harmonized',parts:[{id:'mouse',offset:0,d},{id:'macaque',offset:2,d:macaque}],
    cells:[...d.cells.map(c=>({...c,sourceDataset:'mouse',id:'mouse: '+c.id})),...macaque.cells.map(c=>({...c,sourceDataset:'macaque',id:'macaque: '+c.id}))]};
  const combined=await runtime({mouse:a,macaque:ma}).prepare(compare);
  assert.equal(combined.cells[0].harmonized_mapping.levels.cluster.id,'cl-b');
  assert.equal(combined.cells[2].harmonized_mapping.levels.cluster.id,'cl-a','Identical barcodes in different sources remain separate');
  assert.equal(compare.cells[0].harmonized_mapping,undefined);
  const human={...dataset('human')};assert.equal(await runtime({}).prepare(human),human,'Published reference datasets need no new mapping file');
  console.log('Subclass sidecars: immutable joins, input identity, barcode order, source isolation, validation, failed downloads and cache passed');
})().catch(error=>{console.error(error);process.exitCode=1;});
