/* Derived per-nucleus reference annotations. Original manifests are immutable. */
(function(root){
 'use strict';
 const sources=new Set(['mouse','macaque','baboon','ottenheimer_rat']);
 const files=new Map(),prepared=new WeakMap();
 const sha256=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 async function load(id){
  if(files.has(id))return files.get(id);
  const request=(async()=>{
   const response=await fetch('annotations/subclasses/'+id+'.json.gz?v=1',{signal:AbortSignal.timeout(35000)});
   if(!response.ok)throw Error('Subclass annotations unavailable (HTTP '+response.status+').');
   return JSON.parse(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).text());
  })();
  files.set(id,request);
  try{return await request}catch(error){files.delete(id);throw error}
 }
 async function source(d,id){
  if(!sources.has(id)||d.subclassAnnotationsReady)return d;
  const a=await load(id);
  const hash=await sha256(new TextEncoder().encode(d.cells.map(c=>c.id).join('\n')+'\n'));
  if(a.schema!==1||a.source_dataset!==id||a.source_manifest_sha256!==d.sourceManifestSHA256||a.barcode_sha256!==hash||a.n_cells!==d.cells.length)
   throw Error('Subclass annotations do not match this dataset. Use original clusters or refresh the page.');
  if(!Array.isArray(a.labels)||!Array.isArray(a.assignments)||!Array.isArray(a.support_fields)||!Array.isArray(a.support)||!Array.isArray(a.validation_codes)||!Array.isArray(a.validation_status)||[a.assignments,a.support,a.validation_status].some(v=>v.length!==d.cells.length))
   throw Error('Invalid subclass annotation structure.');
  if((a.reason_codes||a.validation_reason)&&(!Array.isArray(a.reason_codes)||!Array.isArray(a.validation_reason)||a.validation_reason.length!==d.cells.length||a.reason_codes.some(v=>typeof v!=='string')))
   throw Error('Invalid subclass validation reasons.');
  if(a.reason_descriptions&&(!Array.isArray(a.reason_descriptions)||a.reason_descriptions.length!==a.reason_codes?.length||a.reason_descriptions.some(v=>typeof v!=='string')))
   throw Error('Invalid subclass validation descriptions.');
  const branchFields=['primary_family_min_bootstrap','secondary_family_min_bootstrap'];
  for(const field of branchFields)if(a[field]!==undefined&&(!Array.isArray(a[field])||a[field].length!==d.cells.length||a[field].some(v=>v!==null&&(!Number.isFinite(v)||v<0||v>1))))
   throw Error('Invalid subclass ancestor support.');
  const allowedLevels=new Set(['neighborhood','class','subclass','supertype','group','cluster']);
  const allowedSupport=new Set(['bootstrap_probability','aggregate_probability','avg_correlation']);
  for(const entry of a.labels){
   if(!entry||!entry.levels||typeof entry.levels!=='object')throw Error('Invalid subclass label registry.');
   for(const [level,value] of Object.entries(entry.levels))if(!allowedLevels.has(level)||!value||typeof value.id!=='string'||typeof value.label!=='string')throw Error('Invalid reference annotation.');
  }
  for(const field of a.support_fields)if(!Array.isArray(field)||field.length!==2||!allowedLevels.has(field[0])||!allowedSupport.has(field[1]))throw Error('Invalid subclass support field.');
  const cells=d.cells.map((c,i)=>{
   const index=a.assignments[i],code=a.validation_status[i],support=a.support[i];
   if(!Number.isInteger(index)||index<0||index>=a.labels.length||!Number.isInteger(code)||code<0||code>=a.validation_codes.length||!Array.isArray(support)||support.length!==a.support_fields.length)throw Error('Invalid per-nucleus subclass annotation.');
   const reason=a.validation_reason?.[i];
   if(reason!==undefined&&(!Number.isInteger(reason)||reason<0||reason>=a.reason_codes.length))throw Error('Invalid per-nucleus validation reason.');
   const levels=Object.fromEntries(Object.entries(a.labels[index].levels).map(([k,v])=>[k,{...v}]));
   support.forEach((value,j)=>{
    const [level,field]=a.support_fields[j];
    if(value===null)return;
    if(!levels[level]||!Number.isFinite(value)||(field!=='avg_correlation'&&(value<0||value>1))||(field==='avg_correlation'&&(value<-1||value>1)))throw Error('Invalid subclass support value.');
    levels[level][field]=value;
   });
   return {...c,harmonized_mapping:{reference:a.reference,reference_release:a.reference_release,mapper_version:a.mapper_version,method:a.method,
    levels,status:'reference prediction',validation_status:a.validation_codes[code],validation_policy:a.validation_policy,
    ...(reason!==undefined?{validation:{reason:a.reason_codes[reason],description:a.reason_descriptions?.[reason]||'',
     ...Object.fromEntries(branchFields.filter(field=>a[field]).map(field=>[field,a[field][i]]))}}:{})}};
  });
  return {...d,cells,subclassAnnotationsReady:true};
 }
 async function prepare(d){
  if(d.subclassAnnotationsReady)return d;
  if(prepared.has(d))return prepared.get(d);
  const promise=(async()=>{
   if(d.species!=='harmonized')return source(d,d.sourceDataset);
   const parts=await Promise.all(d.parts.map(async p=>({...p,d:await source(p.d,p.id)})));
   const cells=d.cells.map((c,i)=>{
    const p=parts.find(p=>p.id===c.sourceDataset),mapping=p.d.cells[i-p.offset]?.harmonized_mapping;
    return mapping?{...c,harmonized_mapping:mapping}:c;
   });
   return {...d,parts,cells,subclassAnnotationsReady:true};
  })();
  prepared.set(d,promise);
  try{return await promise}catch(error){prepared.delete(d);throw error}
 }
 const isReady=d=>!!d&&(d.subclassAnnotationsReady||
  (d.species==='harmonized'?d.parts.every(p=>!sources.has(p.id)||p.d.subclassAnnotationsReady):!sources.has(d.sourceDataset)));
 root.VPVizSubclassMappings={prepare,sha256,isReady};
})(typeof window==='undefined'?globalThis:window);
