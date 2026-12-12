'use strict';
const $=id=>document.getElementById(id),out=$('output'),status=$('status');let data=null,cache=new Map(),tab='UMAP',epoch=0,loadEpoch=0;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dataBase=document.querySelector('meta[name="vpviz-data-root"]')?.content||'data/';
const humanBase=document.querySelector('meta[name="vpviz-human-root"]')?.content||dataBase;
const ottenheimerBase=document.querySelector('meta[name="vpviz-ottenheimer-root"]')?.content||dataBase;
const datasetSources={
 mouse:{species:'mouse',study:'Yang/Fang',label:'Mouse · Yang/Fang',base:dataBase},
 macaque:{species:'macaque',study:'Yang/Fang',label:'Macaque',base:dataBase},
 baboon:{species:'baboon',study:'Yang/Fang',label:'Baboon',base:dataBase},
 human:{species:'human',study:'HMBA',label:'Human',base:humanBase},
 ottenheimer_mouse:{species:'mouse',study:'Ottenheimer 2025',label:'Mouse · Ottenheimer',base:ottenheimerBase},
 ottenheimer_rat:{species:'rat',study:'Ottenheimer 2025',label:'Rat · Ottenheimer',base:ottenheimerBase}
};
const selectedDataset=()=>$('datasetStudy')?.value||$('species').value;
const dataURL=(id,path)=>{const source=datasetSources[id];if(!source)throw Error('Unknown source dataset');return source.base+id+'/'+path};
const manifestCache=new Map();
async function fetchData(url){const r=await fetch(url,{signal:AbortSignal.timeout(35000)});if(!r.ok)throw Error('Data request failed (HTTP '+r.status+').');return r}
async function manifest(id){
 if(manifestCache.has(id))return manifestCache.get(id);
 const r=await fetchData(dataURL(id,'index.json')),raw=await r.text(),d=JSON.parse(raw),source=datasetSources[id];
 d.sourceManifestSHA256=await VPVizSubclassMappings.sha256(new TextEncoder().encode(raw));
 if(d.species!==source.species||d.encoding!=='u16-gzip'||!Array.isArray(d.cells)||!Array.isArray(d.genes)||!Array.isArray(d.totals)||d.totals.length!==d.cells.length||(id.startsWith('ottenheimer_')&&d.dataset_id!==id))throw Error('Invalid source dataset: '+id);
 d.sourceDataset=id;d.displayLabel=id.startsWith('ottenheimer_')?source.label:d.species;
 manifestCache.set(id,d);return d;
}
function suggestGenes(value=''){if(!data)return;const q=value.trim().toLowerCase();const matches=[];for(const gene of data.genes){if(!q||gene.toLowerCase().startsWith(q)){matches.push(gene);if(matches.length>=100)break}}$('genes').innerHTML=matches.map(g=>'<option value="'+esc(g)+'">').join('')}
function loadFailure(e){status.textContent=(e.name==='TimeoutError'?'Data request timed out.':e.message||'Unable to load dataset.')+' ';const retry=document.createElement('button');retry.textContent='Retry';retry.onclick=()=>load();status.append(retry);if($('selectionSummary'))$('selectionSummary').textContent='Dataset unavailable';}
async function json(path,id=data?.sourceDataset||selectedDataset()){const r=await fetchData(dataURL(id,path));return r.json()}
function resolve(g){return data.genes.find(x=>x===g)||data.genes.find(x=>x.toLowerCase()===g.trim().toLowerCase())}
function applyPanel(){
 const box=$('panelStatus'),selection=$('panel').value;
 if(!selection||!data)return;
 const requested=selection.split(',').filter(Boolean);
 const found=[...new Set(requested.map(resolve).filter(Boolean))],missing=requested.filter(g=>!resolve(g));
 $('multi').value=found.join(',');
 if(box)box.textContent=found.length+' of '+requested.length+' available'+(missing.length?' · Missing: '+missing.join(', '):'');
}
const yangSpecies=['mouse','macaque','baboon'];let sourceSpecies=[...yangSpecies],sourceDatasets=[...yangSpecies];let humanReady=false,ottenheimerReady=[];
async function loadCombined(){
 const requestedDatasets=[...sourceDatasets],multipleStudies=requestedDatasets.some(id=>id.startsWith('ottenheimer_'));
 const parts=await Promise.all(requestedDatasets.map(async id=>{
  const d=await manifest(id),source=datasetSources[id];
  const lookup=new Map();d.genes.forEach((g,i)=>{const key=g.toUpperCase();lookup.set(key,lookup.has(key)?-1:i)});
  const label=multipleStudies&&id==='mouse'?source.label:source.species[0].toUpperCase()+source.species.slice(1);
  return {id,species:source.species,label:id.startsWith('ottenheimer_')?source.label:label,prefix:multipleStudies?source.label:source.species,d,lookup};
 }));
 const genes=parts[0].d.genes.filter(g=>parts.every(p=>(p.lookup.get(g.toUpperCase())??-1)>=0));
 if(!genes.length)throw Error('The selected datasets have no unambiguous shared gene symbols.');
 const cells=[],totals=[];
 for(const p of parts){
  p.offset=cells.length;
  for(let i=0;i<p.d.cells.length;i++){
   const c=p.d.cells[i];
   cells.push({...c,study:c.study||datasetSources[p.id].study,sourceDataset:p.id,sourceSpecies:p.species,sourcePrefix:p.prefix,originalCluster:c.cluster,id:p.id+': '+c.id,cluster:p.prefix+' · '+c.cluster,sample:c.sample==null||String(c.sample).trim()===''?null:p.prefix+' · '+c.sample});
   totals.push(p.d.totals[i]);
  }
 }
 return {species:'harmonized',displayLabel:'Compare',genes,cells,totals,parts,encoding:'combined',units:parts.some(p=>p.species==='human'||p.id.startsWith('ottenheimer_'))?'log1p(CP10K) · study-specific gene denominators; shared symbols are not verified orthology':'log1p(CP10K) · shared symbols, not verified orthology',embedding:'Separate source-study UMAPs'};
}
async function decodeGene(d,idx,id=d.sourceDataset){
 const path='genes/'+idx+'.bin.gz';
 let buf;
 const r=await fetchData(dataURL(id,path));buf=await r.arrayBuffer();
 const bytes=await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 if(bytes.byteLength%4)throw Error('Invalid binary gene file');
 const view=new DataView(bytes),n=bytes.byteLength/4,a=new Float64Array(d.cells.length);let last=-1;
 for(let j=0;j<n;j++){const i=view.getUint16(j*2,true),x=view.getUint16((n+j)*2,true);if(i<=last||i>=a.length||x===0||!(d.totals[i]>0)||x>d.totals[i])throw Error('Invalid gene entry');a[i]=Math.log1p(x*10000/d.totals[i]);last=i}
 return a;
}
// HMBA combines several major classes at the Class level. Keep source
// annotations intact and use the Subclass only to split those mixed classes.
const mixedCellClasses=new Map([
 ['astro epen',new Map([['astrocyte','Astrocytes'],['ependymal','Ependymal / choroid plexus cells']])],
 ['opc oligo',new Map([['opc','Oligodendrocyte precursor cells'],['cop','Oligodendrocyte precursor cells'],['oligodendrocyte','Oligodendrocytes']])],
 ['vascular',new Map([['endo','Endothelial cells'],['pericyte','Other vascular cells'],['smc','Other vascular cells'],['vlmc','Other vascular cells']])]
]);
// Shared broad classes use source annotations, not inferred marker expression.
function majorCellClass(c){
 const label=String(c.celltype||'').trim().toLowerCase().replace(/[_-]/g,' ');
 const subclass=String(c.neuronal_celltype||'').trim().toLowerCase();
 if(mixedCellClasses.has(label)&&(label!=='vascular'||c.study==='HMBA'))
  return mixedCellClasses.get(label).get(subclass)||'Other / unclassified';
 if(/astro/.test(label))return 'Astrocytes';
 if(/microgl|macrophag|immune/.test(label))return 'Microglia / immune';
 if(/oligo.*precursor|\bopc\b/.test(label))return 'Oligodendrocyte precursor cells';
 if(/oligo/.test(label))return 'Oligodendrocytes';
 if(/endo/.test(label))return 'Endothelial cells';
 if(/peri[c ]|vascular|smooth muscle|fibro|vlmc|mural/.test(label))return 'Other vascular cells';
 if(/ependym|choroid/.test(label))return 'Ependymal / choroid plexus cells';
 if(/olfactory.*ensheath/.test(label))return 'Olfactory ensheathing cells';
 if(/neuron|gaba|glut|cholin|dopamin|seroton|monoamin|histamin|glycin|\bmsn\b/.test(label))return 'Neurons';
 return 'Other / unclassified';
}
const sharedAnnotationCache=new WeakMap(),subclassAnnotationCache=new WeakMap();
const useSubclassAlignment=()=>$('annotationScheme').value==='subclass';
const useAlignedAnnotations=()=>$('annotationScheme').value!=='original';
const annotationModule=()=>useSubclassAlignment()?VPVizCellSubclasses:VPVizCellClasses;
const annotationTitle=()=>useSubclassAlignment()?'Aligned subclasses':'Shared cell classes';
const annotationScheme=()=>useAlignedAnnotations()?$('annotationScheme').value+'-'+annotationModule().version:'original';
function getBroadAnnotationInfo(c,d=data){
 let info=sharedAnnotationCache.get(c);
 if(!info){info=VPVizCellClasses.classify(c,c.sourceDataset||d.sourceDataset);sharedAnnotationCache.set(c,info)}
 return info;
}
function getAnnotationInfo(c,d=data){
 if(!useSubclassAlignment())return getBroadAnnotationInfo(c,d);
 let info=subclassAnnotationCache.get(c);
 if(!info){info=VPVizCellSubclasses.classify(c,c.sourceDataset||d.sourceDataset,getBroadAnnotationInfo(c,d));subclassAnnotationCache.set(c,info)}
 return info;
}
function getAnnotationGroup(c,d=data){
 if(!useAlignedAnnotations())return c.cluster;
 const label=getAnnotationInfo(c,d).label;
 return d.species==='harmonized'?(c.sourcePrefix||d.parts.find(p=>p.id===c.sourceDataset).prefix)+' · '+label:label;
}
const annotationSelection=(c,d=data)=>useAlignedAnnotations()?getAnnotationInfo(c,d).id:c.cluster;
function orderedAnnotationGroups(groups){
 if(!useAlignedAnnotations())return groups.sort();
 const order=new Map(annotationModule().catalog.map(c=>[c.label,c.order]));
 return groups.sort((a,b)=>(order.get(a.split(' · ').at(-1))??999)-(order.get(b.split(' · ').at(-1))??999)||a.localeCompare(b));
}
function annotationSummary(row){return useAlignedAnnotations()?{...row,status:row.status||'',...(useSubclassAlignment()?{alignment_status:row.group?[...(alignmentEvidence.get(row.group)||[])].join('; '):''}:{}),annotation_scheme:annotationScheme()}:{...row,annotation_scheme:'original'}}
let alignmentEvidence=new Map();
function populationClass(c,d=data){
 if(!useAlignedAnnotations())return majorCellClass(c);
 const id=getBroadAnnotationInfo(c,d).id;
 if(['gaba','glut','chol','gaba_glut','other_transmitter','immature'].includes(id))return 'Neurons';
 return {astro:'Astrocytes',oligo:'Oligodendrocytes',opc:'Oligodendrocyte precursor cells',immune:'Microglia / immune',vascular:'Vascular cells',ependymal:'Ependymal / choroid plexus cells',oec:'Olfactory ensheathing cells'}[id]||'Other / unclassified';
}
function updatePopulationOptions(d){
 const previous=$('majorClass').value,labels=[...new Set(d.cells.map(c=>populationClass(c,d)))].sort();
 $('majorClass').innerHTML='<option value="">All</option>'+labels.map(g=>'<option>'+esc(g)+'</option>').join('');
 $('majorClass').value=labels.includes(previous)?previous:'';
}
function downloadClassMap(){
 if(!data)return;
 if(useSubclassAlignment()&&!VPVizSubclassMappings.isReady(data)){status.textContent='Loading subclass annotations…';return;}
 const map=new Map();
 for(const c of data.cells){
  const source=c.sourceDataset||data.sourceDataset,info=getAnnotationInfo(c,data),original=c.originalCluster||c.cluster;
  const reference=c.cluster_name||c.original_cluster||original,level=info.evidence_level||'';
  const support=level?info.support?.[level]:null,mapped=info.annotation_origin==='independently regenerated reference transfer'?c.harmonized_mapping:null;
  const evidence=support?.bootstrap_probability;
  const mappedReference=mapped?.levels?.cluster?.label||'',candidate=info.candidate_label||'';
  const referenceModel=mapped?.reference||info.support?.reference||info.annotation_origin||'',reason=info.support?.validation?.reason||'';
  const key=JSON.stringify([source,original,reference,info.id,info.status||'',info.basis,info.detail||'',mappedReference,candidate,level,reason]);
  if(!map.has(key))map.set(key,{row:{source_dataset:source,original_cluster:original,reference_cluster:reference,shared_class:getBroadAnnotationInfo(c,data).label,
   ...(useSubclassAlignment()?{aligned_subclass:info.label,alignment_status:info.status,alignment_reason:reason,candidate_subclass:candidate,reference_cluster_id:c.cluster_label||'',mapped_reference_cluster:mappedReference,mapped_reference_cluster_id:mapped?.levels?.cluster?.id||'',
    reference_model:referenceModel,mapping_reference_release:mapped?.reference_release||(source.startsWith('ottenheimer_')?'20240831':info.reference_release||''),taxonomy_release:info.reference_release||(mapped?.reference==='WMB_MOUSE'?'20231215':mapped?.reference_release||''),mapper_version:mapped?.mapper_version||(source.startsWith('ottenheimer_')?'1.5.5':''),evidence_level:level,mapping_detail:info.detail||'',bootstrap_n:0,bootstrap_mean:'',bootstrap_min:'',bootstrap_max:'',ancestor_bootstrap_n:0,ancestor_bootstrap_min:'',secondary_ancestor_bootstrap_min:''}:{}),
   mapping_basis:info.basis,nuclei:0,annotation_scheme:annotationScheme()},supportN:0,supportSum:0,supportMin:1,supportMax:0,branchN:0,branchMin:1,secondaryN:0,secondaryMin:1});
  const entry=map.get(key);entry.row.nuclei++;
  if(Number.isFinite(evidence)){entry.supportN++;entry.supportSum+=evidence;entry.supportMin=Math.min(entry.supportMin,evidence);entry.supportMax=Math.max(entry.supportMax,evidence)}
  const branch=info.support?.family_branch_min,secondary=info.support?.secondary_family_branch_min;
  if(Number.isFinite(branch)){entry.branchN++;entry.branchMin=Math.min(entry.branchMin,branch)}
  if(Number.isFinite(secondary)){entry.secondaryN++;entry.secondaryMin=Math.min(entry.secondaryMin,secondary)}
 }
 const rows=[...map.values()].map(e=>({...e.row,...(useSubclassAlignment()&&e.supportN?{bootstrap_n:e.supportN,bootstrap_mean:e.supportSum/e.supportN,bootstrap_min:e.supportMin,bootstrap_max:e.supportMax}:{}),...(useSubclassAlignment()&&e.branchN?{ancestor_bootstrap_n:e.branchN,ancestor_bootstrap_min:e.branchMin}:{}),...(useSubclassAlignment()&&e.secondaryN?{secondary_ancestor_bootstrap_min:e.secondaryMin}:{})}));
 const keys=Object.keys(rows[0]),quote=x=>'"'+String(x??'').replace(/"/g,'""')+'"';
 const csv=[keys.map(quote).join(','),...rows.map(r=>keys.map(k=>quote(r[k])).join(','))].join('\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})),a=document.createElement('a');a.href=url;a.download=useSubclassAlignment()?'VPViz-subclass-alignment.csv':'VPViz-cell-class-map.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function updateClusterOptions(d){
 const major=$('majorClass').value,cells=d.cells.filter(c=>!major||populationClass(c,d)===major);
 const label=document.querySelector('label[for="cluster"]');label.textContent=useSubclassAlignment()?'Aligned subclass (optional)':useAlignedAnnotations()?'Cell class (optional)':'Original cluster (optional)';
 $('sharedClassNote').hidden=!useAlignedAnnotations();
 $('sharedClassNote').querySelector('summary').textContent=useSubclassAlignment()?'How subclasses are aligned':'How classes are assigned';
 $('classMappingDescription').textContent=useSubclassAlignment()?VPVizCellSubclasses.description:'Broad groups use the source annotations. Ottenheimer transmitter groups use Allen fine-cluster annotations. Cholinergic groups can include cotransmission; shared names do not establish fine cell-type homology.';
 $('classMappingMethods').href='https://github.com/KravitzLab/VPViz/blob/main/docs/'+(useSubclassAlignment()?'subclass-alignment.md':'shared-cell-classes.md');
 $('cluster').disabled=useSubclassAlignment()&&!VPVizSubclassMappings.isReady(d);
 if($('cluster').disabled){$('cluster').innerHTML='<option value="">Loading subclasses…</option>';return;}
 if(useAlignedAnnotations()){
  const present=new Set(cells.map(c=>getAnnotationInfo(c,d).id));
  $('cluster').innerHTML='<option value="">All</option>'+annotationModule().catalog.filter(c=>present.has(c.id)).map(c=>'<option value="'+esc(c.id)+'">'+esc(c.label)+'</option>').join('');
 }else{
  const labels=[...new Set(cells.map(c=>c.cluster))].sort();
  $('cluster').innerHTML='<option value="">All</option>'+labels.map(g=>'<option>'+esc(g)+'</option>').join('');
 }
}
async function load(){
 const seq=++loadEpoch;++epoch;data=null;cache=new Map();out.innerHTML='';status.textContent='Downloading nucleus annotations…';
 if($('selectionSummary'))$('selectionSummary').textContent='Loading dataset…';
 try{
  let d=$('species').value==='harmonized'?await loadCombined():await manifest(selectedDataset());
  if(seq!==loadEpoch)return;
  if(!Array.isArray(d.cells)||!d.cells.length||!Array.isArray(d.genes)||!d.genes.length||new Set(d.genes).size!==d.genes.length||new Set(d.cells.map(c=>c.id)).size!==d.cells.length||d.cells.some(c=>!Number.isFinite(c.x)||!Number.isFinite(c.y)||typeof c.cluster!=='string'))throw Error('Invalid dataset index');
  data=d;
  // Initialize once. Later sidecar completion must preserve user filter edits.
  syncDatasetNote(d);suggestGenes($('gene').value);$('majorClass').value='';updatePopulationOptions(d);updateClusterOptions(d);
  for(const field of ['sex','sample']){
   const options=[...new Set(d.cells.map(c=>String(c[field]??'')).filter(Boolean))].sort();
   $(field).innerHTML='<option value="">All</option>'+options.map(v=>'<option>'+esc(v)+'</option>').join('');
  }
  $('positive').value='';$('negative').value='';$('overlayGenes').value='';
  if(!resolve($('gene').value))$('gene').value=d.genes[0];
  const comparisonGenes=[...new Set($('second').value.split(',').map(x=>resolve(x.trim())).filter(Boolean))];
  $('second').value=(comparisonGenes.length?comparisonGenes:[d.genes[Math.min(1,d.genes.length-1)]]).join(', ');
  syncFilterSliders();if($('panel').value)applyPanel();
  if(useSubclassAlignment()){
   status.textContent='Loading subclass annotations…';
   try{
    d=await VPVizSubclassMappings.prepare(d);
    if(seq!==loadEpoch)return;
    data=d;
   }catch(error){if(seq!==loadEpoch)return;if(useSubclassAlignment())throw error;}
   const selected=$('cluster').value;
   syncDatasetNote(d);updatePopulationOptions(d);updateClusterOptions(d);
   if([...$('cluster').options].some(o=>o.value===selected))$('cluster').value=selected;
  }
  await render();
 }catch(e){if(seq===loadEpoch)loadFailure(e)}
}
async function binary(path,id=data?.sourceDataset||selectedDataset()){const r=await fetchData(dataURL(id,path));return r.arrayBuffer()}
async function values(g){if(!g)throw Error('Gene not found');const d=data,store=cache;if(store.has(g))return store.get(g);if(d.encoding==='combined'||d.encoding==='u16-gzip'){let a;if(d.encoding==='combined'){a=new Float64Array(d.cells.length);const vectors=await Promise.all(d.parts.map(p=>decodeGene(p.d,p.lookup.get(g.toUpperCase()),p.id)));d.parts.forEach((p,i)=>a.set(vectors[i],p.offset))}else a=await decodeGene(d,d.genes.indexOf(g));if(store.size>=20)store.delete(store.keys().next().value);store.set(g,a);return a}const v=await json('genes/'+d.genes.indexOf(g)+'.json',d.sourceDataset);if(!Array.isArray(v.i)||!Array.isArray(v.v)||v.i.length!==v.v.length||new Set(v.i).size!==v.i.length)throw Error('Invalid gene data');const a=new Float64Array(d.cells.length);v.i.forEach((i,j)=>{if(!Number.isInteger(i)||i<0||i>=a.length||!Number.isFinite(v.v[j]))throw Error('Invalid gene entry');a[i]=v.v[j]});if(store.size>=20)store.delete(store.keys().next().value);store.set(g,a);return a}
function summarize(ids,v){let sum=0,pos=0;for(const i of ids){sum+=v[i];pos+=v[i]>0}return {n:ids.length,mean:sum/ids.length,pct:100*pos/ids.length}}
function canvas(title,details=''){const box=document.createElement('div'),h=document.createElement('h3');h.className='plot-title';h.textContent=title;if(details){h.title=details;h.tabIndex=0;h.setAttribute('aria-description',details);h.classList.add('has-details')}box.append(h);const c=document.createElement('canvas');c.width=700;c.height=500;box.append(c);out.append(box);return c}
function hideClusterTooltips(except=null){out.querySelectorAll('.cluster-tooltip').forEach(t=>{if(t!==except)t.hidden=true})}
document.addEventListener('scroll',()=>hideClusterTooltips(),true);
window.addEventListener('resize',()=>hideClusterTooltips());
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideClusterTooltips()});
function scatter(c,ids,x,y,color){
 const ctx=c.getContext('2d'),d=data,shared=useAlignedAnnotations(),points=ids.map(i=>({i,x:x(i),y:y(i),color:color(i)}));
 let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
 for(const p of points){xmin=Math.min(xmin,p.x);xmax=Math.max(xmax,p.x);ymin=Math.min(ymin,p.y);ymax=Math.max(ymax,p.y)}
 const sx=xmax-xmin||1,sy=ymax-ymin||1;
 let zoom=1,dx=0,dy=0,drag=null,frame=0;
 const px=p=>20+660*(p.x-xmin)/sx*zoom+dx,py=p=>480-460*(p.y-ymin)/sy*zoom+dy;
 function draw(){ctx.clearRect(0,0,c.width,c.height);for(const p of points){const a=px(p),b=py(p);if(a<0||a>c.width||b<0||b>c.height)continue;ctx.fillStyle=p.color;ctx.fillRect(a,b,2.5,2.5)}}
 function redraw(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()})}
 // Compare panels can contain a letterboxed bitmap. Use the displayed bitmap,
 // not the element's border box, for pointer positions and hit distances.
 function bitmapRect(){
  const r=c.getBoundingClientRect(),style=getComputedStyle(c),size=name=>parseFloat(style[name])||0;
  const leftInset=size('borderLeftWidth')+size('paddingLeft'),topInset=size('borderTopWidth')+size('paddingTop');
  let width=r.width-leftInset-size('borderRightWidth')-size('paddingRight'),height=r.height-topInset-size('borderBottomWidth')-size('paddingBottom');
  let left=r.left+leftInset,top=r.top+topInset;
  if(style.objectFit==='contain'){
   const scale=Math.min(width/c.width,height/c.height),w=c.width*scale,h=c.height*scale;
   left+=(width-w)/2;top+=(height-h)/2;width=w;height=h;
  }
  return {left,top,width,height};
 }
 function coords(e,r=bitmapRect()){return [(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height]}
 const tooltip=document.createElement('div');tooltip.className='cluster-tooltip';tooltip.setAttribute('role','tooltip');tooltip.hidden=true;c.parentElement.append(tooltip);
 function hideTooltip(){tooltip.hidden=true}
 function showTooltip(point,e){
  hideClusterTooltips(tooltip);const cell=d.cells[point.i],info=shared?getAnnotationInfo(cell,d):null,label=shared?info.label+'\nOriginal: '+cell.cluster+(useSubclassAlignment()?'\n'+info.status+(info.status==='unresolved'&&info.candidate_label?'\nCandidate: '+info.candidate_label:'')+(info.support?.validation?.reason?'\n'+(info.support.validation.description||info.support.validation.reason.replace(/_/g,' ')):'')+(info.detail?'\n'+info.detail:''):''):cell.cluster;if(tooltip.textContent!==label)tooltip.textContent=label;tooltip.hidden=false;
  const gap=12,pad=8,viewWidth=document.documentElement.clientWidth,viewHeight=document.documentElement.clientHeight;
  tooltip.style.maxWidth=Math.min(360,Math.max(0,viewWidth-2*pad))+'px';
  const w=tooltip.offsetWidth,h=tooltip.offsetHeight;
  let left=e.clientX+gap,top=e.clientY+gap;
  if(left+w>viewWidth-pad)left=e.clientX-w-gap;
  if(top+h>viewHeight-pad)top=e.clientY-h-gap;
  tooltip.style.left=Math.max(pad,Math.min(left,viewWidth-w-pad))+'px';
  tooltip.style.top=Math.max(pad,Math.min(top,viewHeight-h-pad))+'px';
 }
 const tools=document.createElement('div');tools.className='plot-tools';
 const tip=document.createElement('small');tip.textContent='Hover to name clusters · scroll to zoom · drag to pan';tip.setAttribute('aria-live','off');
 const reset=document.createElement('button');reset.textContent='Reset view';reset.onclick=()=>{hideTooltip();zoom=1;dx=dy=0;redraw()};
 const save=document.createElement('button');save.textContent='PNG';save.onclick=()=>{const copy=document.createElement('canvas');copy.width=c.width;copy.height=c.height;const k=copy.getContext('2d');k.fillStyle=$('dark').checked?'#151515':'#ffffff';k.fillRect(0,0,copy.width,copy.height);k.drawImage(c,0,0);const a=document.createElement('a');a.download='VPViz-'+d.species+'-plot.png';a.href=copy.toDataURL('image/png');a.click()};
 tools.append(reset,save,tip);c.after(tools);
 c.style.cursor='grab';c.style.touchAction='none';
 c.addEventListener('wheel',e=>{e.preventDefault();hideTooltip();const [a,b]=coords(e),next=Math.max(1,Math.min(30,zoom*Math.exp(-e.deltaY*.0015))),ratio=next/zoom;dx=a-20-(a-20-dx)*ratio;dy=b-480-(b-480-dy)*ratio;zoom=next;redraw()},{passive:false});
 c.onpointerdown=e=>{if(e.button!==0)return;hideTooltip();drag=coords(e);c.setPointerCapture(e.pointerId);c.style.cursor='grabbing'};
 c.onpointerup=c.onpointercancel=()=>{hideTooltip();drag=null;c.style.cursor='grab'};
 c.onpointerleave=hideTooltip;
 c.onpointermove=e=>{
  const r=bitmapRect(),[a,b]=coords(e,r);
  if(drag){hideTooltip();dx+=a-drag[0];dy+=b-drag[1];drag=[a,b];redraw();return}
  if(a<0||a>c.width||b<0||b>c.height){hideTooltip();return}
  let best=null,dist=100;const scaleX=r.width/c.width,scaleY=r.height/c.height;
  for(const p of points){
   const x=px(p),y=py(p);if(x<0||x>=c.width||y<0||y>=c.height)continue;
   const q=((x+1.25-a)*scaleX)**2+((y+1.25-b)*scaleY)**2;
   if(q<=dist){dist=q;best=p}
  }
  if(best)showTooltip(best,e);else hideTooltip();
 };
 draw();
 return nextColor=>{for(const p of points)p.color=nextColor(p.i);redraw()};
}
function color(v,lo,hi){const q=Math.max(0,Math.min(1,(v-lo)/(hi-lo||1)));return 'hsl('+(250-230*q)+' 75% '+(30+25*q)+'%)'}
function table(rows,displayLimit=rows.length){if(!rows.length)return;rows=rows.map(annotationSummary);const keys=Object.keys(rows[0]);out.insertAdjacentHTML('beforeend','<table><thead><tr>'+keys.map(k=>'<th>'+esc(k)+'</th>').join('')+'</tr></thead><tbody>'+rows.slice(0,displayLimit).map(o=>'<tr>'+keys.map(k=>'<td>'+esc(typeof o[k]==='number'?Number(o[k].toFixed(4)):o[k])+'</td>').join('')+'</tr>').join('')+'</tbody></table>');const b=document.createElement('button');b.textContent='Download CSV';b.onclick=()=>{const q=x=>'"'+String(x).replace(/"/g,'""')+'"',csv=[keys.map(q).join(','),...rows.map(r=>keys.map(k=>q(r[k])).join(','))].join('\n'),url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})),a=document.createElement('a');a.href=url;a.download='VPViz-summary.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};out.append(b)}
const genomeCache=new WeakMap();
async function genomeRows(d,selected,reference,seq){
 const manifest=await json('discovery/index.json',d.sourceDataset);
 if(seq!==epoch)return [];
 if(manifest.version!==1||manifest.species!==d.species||!Array.isArray(manifest.genes)||manifest.genes.length!==d.genes.length||manifest.genes.some((g,i)=>g!==d.genes[i])||!Array.isArray(manifest.clusters))throw Error('Genome-wide summary does not match the dataset');
 const counts=ids=>{const m=new Map();for(const i of ids){const c=d.cells[i].cluster;m.set(c,(m.get(c)||0)+1)}return m};
 const a=counts(selected),b=counts(reference),full=counts(d.cells.map((_,i)=>i));
 if(manifest.clusters.length!==full.size||new Set(manifest.clusters.map(c=>c.label)).size!==full.size||manifest.clusters.some(c=>c.n!==full.get(c.label)||!/^[0-9]+\.json\.gz$/.test(c.file)))throw Error('Invalid genome-wide population manifest');
 for(const m of [a,b])for(const [label,n] of m)if(n!==full.get(label))throw Error('This selection splits an original population. Genome-wide discovery requires complete original populations; use a custom list or gene panel for this selection.');
 const needed=manifest.clusters.filter(c=>a.has(c.label)||b.has(c.label)),n=d.genes.length;
 const da=new Float64Array(n),db=new Float64Array(n),sa=new Float64Array(n),sb=new Float64Array(n);
 let store=genomeCache.get(d);if(!store){store=new Map();genomeCache.set(d,store)}
 async function fetchCluster(c){
  if(store.has(c.label))return store.get(c.label);
  const raw=await binary('discovery/'+c.file,d.sourceDataset);
  const p=JSON.parse(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
  if(!Array.isArray(p.detected)||!Array.isArray(p.sum_log1p_cp10k)||p.detected.length!==n||p.sum_log1p_cp10k.length!==n||p.detected.some(x=>!Number.isInteger(x)||x<0||x>c.n)||p.sum_log1p_cp10k.some(x=>!Number.isFinite(x)||x<0))throw Error('Invalid genome-wide summary: '+c.label);
  store.set(c.label,p);return p;
 }
 for(let k=0;k<needed.length;k+=4){
  if(seq!==epoch)return [];
  const batch=needed.slice(k,k+4),parts=await Promise.all(batch.map(fetchCluster));
  if(seq!==epoch)return [];
  batch.forEach((c,j)=>{const p=parts[j],det=a.has(c.label)?da:db,sum=a.has(c.label)?sa:sb;for(let i=0;i<n;i++){det[i]+=p.detected[i];sum[i]+=p.sum_log1p_cp10k[i]}});
  status.textContent='Loading population summaries · '+Math.min(k+4,needed.length)+' / '+needed.length;
 }
 return d.genes.map((gene,i)=>{
  const ap=100*da[i]/selected.length,bp=100*db[i]/reference.length,am=sa[i]/selected.length,bm=sb[i]/reference.length;
  return {gene,selected_n:selected.length,reference_n:reference.length,selected_pct:ap,reference_pct:bp,difference_pp:ap-bp,selected_mean:am,reference_mean:bm,mean_difference:am-bm};
 });
}
const discoveryOptions={reference:'remaining',rank:'difference_pp',minDetection:0,scope:'panel',candidates:'Drd1,Drd2,Gad2,Slc17a6',panel:''};
function syncDiscoverySidebar(){
 const genome=discoveryOptions.scope==='genome';
 $('discoveryControls').hidden=tab!=='Find genes';
 $('discovery-custom').hidden=genome;
 const note=$('discovery-scope-note');
 note.textContent=genome?'All genes: select a complete cell class or cluster in one species.':'';
}
function initDiscoveryControls(){
 const scope=$('discovery-scope'),list=$('discovery-candidates');
 scope.onchange=()=>{
  const value=scope.value;
  discoveryOptions.scope=value==='genome'?'genome':'panel';
  discoveryOptions.panel=value.startsWith('preset:')?value.slice(7):'';
  if(discoveryOptions.panel){discoveryOptions.candidates=discoveryOptions.panel;list.value=discoveryOptions.candidates}
  syncDiscoverySidebar();render();
 };
 list.onchange=()=>{discoveryOptions.candidates=list.value;discoveryOptions.panel='';scope.value='panel';render()};
 list.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();list.blur()}});
 for(const key of ['reference','rank'])$('discovery-'+key).onchange=e=>{discoveryOptions[key]=e.target.value;render()};
 $('discovery-min').onchange=e=>{discoveryOptions.minDetection=Math.max(0,Math.min(100,Number(e.target.value)||0));e.target.value=discoveryOptions.minDetection;render()};
}
async function findGenes(d,selected,seq){
 out.className='';
 status.textContent=(d.displayLabel||d.species)+' · '+selected.length.toLocaleString()+' nuclei selected';
 const explanation=document.createElement('p');explanation.className='discovery-caption';explanation.textContent='Descriptive gene rankings · selected vs. reference nuclei';explanation.title='Non-overlapping reference using the same sex and sample filters. These are descriptive comparisons, not statistical significance tests.';out.append(explanation);
 const genome=discoveryOptions.scope==='genome';
 if(genome&&d.species==='harmonized'){const p=document.createElement('p');p.textContent='Whole-transcriptome discovery requires one dataset. Choose a species and study, or switch to candidate / panel genes.';out.append(p);return;}
 if(genome&&((!$('cluster').value&&!$('majorClass').value)||['sex','sample','positive','negative'].some(id=>$(id).value.trim()))){
  const p=document.createElement('p');p.textContent='Genome-wide discovery requires complete annotated cell populations. Select a cell population and clear sex, sample and detection filters, or switch to candidate / panel genes.';out.append(p);return;
 }
 const chosen=new Set(selected);
 const refMode=discoveryOptions.reference,rank=discoveryOptions.rank,minPct=discoveryOptions.minDetection;
 const majorKey=c=>(c.sourceDataset?c.sourceDataset+':':'')+(c.celltype||c.cluster),neuronalKey=c=>(c.sourceDataset?c.sourceDataset+':':'')+(c.neuronal_celltype||c.celltype||c.cluster);
 const major=new Set(selected.map(i=>majorKey(d.cells[i])));
 const neuronal=new Set(selected.map(i=>neuronalKey(d.cells[i])));
 const matchesReference=c=>refMode==='remaining'||(refMode==='celltype'?major.has(majorKey(c)):neuronal.has(neuronalKey(c)));
 const sourceKey=c=>c.sourceDataset||d.sourceDataset||c.study||'Yang/Fang';
 const selectedStudies=new Set(selected.map(i=>sourceKey(d.cells[i])));
 const reference=d.cells.map((_,i)=>i).filter(i=>!chosen.has(i)&&selectedStudies.has(sourceKey(d.cells[i]))&&matchesReference(d.cells[i])&&(!$('sex').value||String(d.cells[i].sex)===$('sex').value)&&(!$('sample').value||String(d.cells[i].sample)===$('sample').value));
 if(!reference.length){const p=document.createElement('p');p.textContent='Select a cell population or apply gene detection filters to define a population smaller than the reference.';out.append(p);return}
 let rows=[];
 if(genome){
  const info=document.createElement('p');info.textContent='Comparing all '+d.genes.length.toLocaleString()+' genes using precomputed whole-population summaries. Selected '+selected.length.toLocaleString()+' · reference '+reference.length.toLocaleString()+' nuclei.';out.append(info);
  rows=await genomeRows(d,selected,reference,seq);
 }else{
 const defining=new Set(['positive','negative'].flatMap(id=>$(id).value.split(',').map(x=>x.trim()).filter(Boolean).map(resolve)));
 const symbols=[...new Set(discoveryOptions.candidates.split(',').map(x=>x.trim()).filter(Boolean))];
 if(symbols.length>100)throw Error('Find genes supports up to 100 candidate symbols per run.');
 const missing=symbols.filter(x=>!resolve(x));
 const genes=[...new Set(symbols.map(resolve).filter(Boolean))].filter(g=>!defining.has(g));
 const info=document.createElement('p');
 info.textContent=selected.length.toLocaleString()+' selected · '+reference.length.toLocaleString()+' reference · '+genes.length+' candidate genes'+(d.species==='harmonized'?' · shared symbols; comparisons may confound species':'')+(missing.length?' · Unavailable: '+missing.join(', '):'')+(defining.size?' · Genes used to define the selection are excluded.':'');
 out.append(info);
 if(!genes.length)return;
 for(let j=0;j<genes.length;j+=8){
  const batch=genes.slice(j,j+8),vectors=await Promise.all(batch.map(values));
  if(seq!==epoch)return;
  batch.forEach((gene,k)=>{const a=summarize(selected,vectors[k]),b=summarize(reference,vectors[k]);rows.push({gene,selected_n:a.n,reference_n:b.n,selected_pct:a.pct,reference_pct:b.pct,difference_pp:a.pct-b.pct,selected_mean:a.mean,reference_mean:b.mean,mean_difference:a.mean-b.mean})});
  status.textContent='Finding genes · '+Math.min(j+8,genes.length)+' / '+genes.length;
 }
 }
 if(seq!==epoch)return;
 const shown=rows.filter(r=>r.selected_pct>=minPct);
 shown.sort((a,b)=>b[rank]-a[rank]||b.difference_pp-a.difference_pp||a.gene.localeCompare(b.gene));
 status.textContent=(d.displayLabel||d.species)+' · '+selected.length.toLocaleString()+' nuclei · '+shown.length+' / '+rows.length+' genes compared';status.title=d.units;status.setAttribute('aria-description',d.units);
 if(!shown.length){const p=document.createElement('p');p.textContent='No candidates meet the minimum detection threshold.';out.append(p);return}
 table(shown,genome?100:shown.length);
 if(genome){const note=document.createElement('p');note.id='genome-results';note.textContent='Showing '+Math.min(100,shown.length)+' of '+shown.length.toLocaleString()+' matching genes; CSV includes every matching gene.';out.append(note)}
 const caption=document.createElement('p');caption.textContent='Click a gene to view its expression UMAP in the selected population.';out.append(caption);
 for(const [i,tr] of [...out.querySelectorAll('tbody tr')].entries()){
  const button=document.createElement('button');button.textContent=shown[i].gene;button.title='View '+shown[i].gene+' expression UMAP';
  button.onclick=()=>{$('gene').value=shown[i].gene;[...$('tabs').children].find(b=>b.textContent==='UMAP').click()};
  tr.cells[0].replaceChildren(button);
 }
}
function sampleSummaries(d,ids,g,v){
 const groups=new Map();let unknown=0;
 for(const i of ids){
  const sample=String(d.cells[i].sample??'').trim();
  if(!sample){unknown++;continue}
  if(!groups.has(sample))groups.set(sample,[]);
  groups.get(sample).push(i);
 }
 const rows=[...groups.entries()].sort(([a],[b])=>a.localeCompare(b,undefined,{numeric:true})).map(([sample,indices])=>{
  const s=summarize(indices,v),sex=[...new Set(indices.map(i=>d.cells[i].sex).filter(Boolean))].sort().join('; ');
  return {sample,sex,gene:g,nuclei:s.n,detected:indices.reduce((sum,i)=>sum+Number(v[i]>0),0),detection_pct:s.pct,mean_expression:s.mean};
 });
 const p=document.createElement('p');p.textContent='Each row is one source sample/animal label. Summaries include zero counts and respect all selection filters. Sample labels are not necessarily independent animals. No inferential statistics are calculated. '+(unknown?unknown.toLocaleString()+' nuclei without a sample label are excluded.':'All selected nuclei have a sample label.');out.append(p);
 if(!rows.length)return;
 const n=rows.reduce((s,r)=>s+r.nuclei,0),detected=rows.reduce((s,r)=>s+r.detected,0),avg=rows.reduce((s,r)=>s+r.detection_pct,0)/rows.length;
 const summary=document.createElement('p');summary.id='sample-summary';summary.textContent=rows.length+' sample labels · '+n.toLocaleString()+' nuclei · pooled detection '+(100*detected/n).toFixed(2)+'% · equal-sample mean detection '+avg.toFixed(2)+'%';out.append(summary);
 const c=canvas(g+' · Detection by sample (%)');c.height=Math.max(180,70+rows.length*26);
 const ctx=c.getContext('2d'),left=180,right=675,top=35;ctx.font='12px sans-serif';ctx.fillStyle=getComputedStyle(document.body).color;
 for(let j=0;j<=4;j++){const x=left+(right-left)*j/4;ctx.fillText(String(j*25)+'%',x-10,18)}
 rows.forEach((r,j)=>{const y=top+j*26;ctx.fillStyle=getComputedStyle(document.body).color;ctx.fillText(r.sample,5,y+12,left-12);ctx.fillStyle='#a99af2';ctx.fillRect(left,y,(right-left)*r.detection_pct/100,16)});
 table(rows);
}
const overlayPalette=['#777b8580','#e76f88','#4bc4dc','#d19bf5','#e9bb4c','#f39b58','#6bce98','#f1f1f1'];
function expressionRange(max){
 const state={max:Math.max(0,max),low:0,high:1000,listeners:[],frame:0};
 state.update=(low,high)=>{state.low=low;state.high=high;for(const listener of state.listeners)listener.sync();if(!state.frame)state.frame=requestAnimationFrame(()=>{state.frame=0;for(const listener of state.listeners)listener.paint()})};
 return state;
}
function expressionRangeControl(legend,state,paint){
 const lowLabel=document.createElement('span'),highLabel=document.createElement('span');lowLabel.className=highLabel.className='scale-label';
 const scale=document.createElement('span');scale.className='scale expression-range';scale.title='Drag either handle to change the color range. Values outside the range use the nearest endpoint color. Zero counts remain gray.';
 const gradient=document.createElement('span');gradient.className='range-gradient';gradient.style.background='linear-gradient(to right,'+Array.from({length:17},(_,j)=>color(j/16,0,1)).join(',')+')';scale.append(gradient);
 const inputs=['Minimum','Maximum'].map((name,i)=>{const el=document.createElement('input');el.type='range';el.min='0';el.max='1000';el.step='1';el.className=i?'range-max':'range-min';el.setAttribute('aria-label',name+' expression color limit');el.disabled=state.max===0;scale.append(el);return el});
 const reset=document.createElement('button');reset.type='button';reset.className='range-reset';reset.textContent='↺';reset.title='Reset expression range';reset.setAttribute('aria-label','Reset expression range');reset.onclick=()=>state.update(0,1000);reset.disabled=state.max===0;
 const note=document.createElement('small');note.textContent='log1p(CP10K)';
 const sync=()=>{inputs[0].value=String(state.low);inputs[1].value=String(state.high);const low=state.max*state.low/1000,high=state.max*state.high/1000;lowLabel.textContent=low.toFixed(2);highLabel.textContent=high.toFixed(2);inputs[0].setAttribute('aria-valuetext',low.toFixed(3));inputs[1].setAttribute('aria-valuetext',high.toFixed(3));gradient.style.left=(state.low/10)+'%';gradient.style.right=(100-state.high/10)+'%';legend.dataset.low=String(low);legend.dataset.high=String(high)};
 inputs[0].oninput=()=>state.update(Math.min(Number(inputs[0].value),state.high-1),state.high);
 inputs[1].oninput=()=>state.update(state.low,Math.max(Number(inputs[1].value),state.low+1));
 state.listeners.push({sync,paint});sync();legend.append(lowLabel,scale,highLabel,note,reset);
}
function expressionPlot(c,d,ids,genes,vectors,lo,hi,range=expressionRange(hi)){
 const multiple=genes.length>1,counts=new Uint32Array(1<<genes.length);
 const mask=i=>vectors.reduce((m,v,j)=>m|(v[i]>0?1<<j:0),0);
 const neutral=$('dark').checked?'#777b855c':'#8a8e986b';
 let palette=[];const updatePalette=()=>{palette=Array.from({length:129},(_,j)=>color(j/128,0,1))};updatePalette();
 const expressionColor=x=>{if(x<=0)return neutral;const low=range.max*range.low/1000,high=range.max*range.high/1000;return palette[Math.round(128*Math.max(0,Math.min(1,(x-low)/(high-low||1))))]};
 const sorted=ids.slice().sort((a,b)=>multiple?Number(mask(a)>0)-Number(mask(b)>0):vectors[0][a]-vectors[0][b]);
 const recolor=scatter(c,sorted,i=>d.cells[i].x,i=>d.cells[i].y,i=>multiple?(mask(i)?overlayPalette[mask(i)]:neutral):expressionColor(vectors[0][i]));
 const legend=document.createElement('div');legend.className='gene-legend';legend.setAttribute('aria-label',multiple?'Gene detection legend':'Expression color scale');
 function item(label,tint,count,m){
  const span=document.createElement('span');span.className='legend-category';
  const swatch=document.createElement('i');swatch.className='swatch';swatch.style.background=tint;span.append(swatch,document.createTextNode(label));
  if(count!==undefined){span.dataset.count=String(count);span.dataset.mask=String(m);span.title=count.toLocaleString()+' nuclei ('+(100*count/ids.length).toFixed(1)+'%)';}
  legend.append(span);
 }
 if(multiple){
  for(const i of ids)counts[mask(i)]++;
  for(let m=0;m<counts.length;m++){
   const label=m?genes.filter((_,j)=>m&(1<<j)).join(' + '):'None detected';
   item(label,m?overlayPalette[m]:neutral,counts[m],m);
  }
  const note=document.createElement('small');note.textContent='Detection only · hover legend for counts';legend.append(note);
 }else{
  item('Undetected',neutral);
  expressionRangeControl(legend,range,()=>recolor(i=>expressionColor(vectors[0][i])));
 }
 c.before(legend);
}
// Visual matching only: exact annotation names first, then an unambiguous
// mouse annotation extended by extra marker tokens. Never merge by one marker.
function compareClusterColors(d){
 if(useAlignedAnnotations()){
  const colors=new Map(),mappings=new Map();
  for(const c of d.cells){const info=getAnnotationInfo(c,d),group=getAnnotationGroup(c,d);colors.set(group,info.color);mappings.set(group,{family:info.id,method:useSubclassAlignment()?info.status:'shared annotation',label:info.label,detail:info.detail,mouse:false})}
  return {colors,mappings};
 }
 const norm=s=>s.trim().toLowerCase().replace(/[\\s_-]+/g,'_');
 const labels=[...new Map(d.cells.map(c=>[c.cluster,{group:c.cluster,species:c.sourceDataset,label:c.originalCluster}])).values()];
 const mouse=labels.filter(x=>x.species==='mouse').sort((a,b)=>a.label<b.label?-1:a.label>b.label?1:0);
 const anchors=new Map(mouse.map(x=>[norm(x.label),x.label]));
 const palette=new Map(mouse.map((x,i)=>[x.label,'hsl('+((i*137.508)%360)+' 65% 48%)']));
 const mappings=new Map();
 for(const x of labels){
  const k=norm(x.label);
  let family=['mouse','macaque','baboon'].includes(x.species)?anchors.get(k):undefined,method=family?'exact':'unmatched';
  if(!family&&['macaque','baboon'].includes(x.species)){
   const candidates=mouse.filter(m=>{const a=norm(m.label);return a.split('_').length>=2&&k.startsWith(a+'_')});
   if(candidates.length===1){family=candidates[0].label;method='marker-label extension'}
  }
  if(!family)family=x.species==='human'?'HMBA: '+x.label:x.species.startsWith('ottenheimer_')?'Ottenheimer: '+x.label:x.label;
  mappings.set(x.group,{family,method,label:x.label,mouse:method!=='unmatched'});
 }
 const extras=[...new Set([...mappings.values()].filter(x=>!x.mouse).map(x=>norm(x.family)))].sort();
 const extraPalette=new Map(extras.map((key,i)=>[key,'hsl('+(((mouse.length+i)*137.508)%360)+' 65% 48%)']));
 const colors=new Map([...mappings].map(([group,m])=>[group,m.mouse?palette.get(m.family):extraPalette.get(norm(m.family))]));
 return {colors,mappings};
}
function combinedUMAP(d,ids,g,v,colors,overlayGenes,overlayVectors){
 const matched=compareClusterColors(d);colors=matched.colors;
 out.className='plots compare-plots';out.dataset.columnCount=String(d.parts.length);
 const p=document.createElement('p');p.className='combined-note';p.textContent=useAlignedAnnotations()?annotationTitle()+' · matching colors · separate study UMAPs':d.parts.some(p=>p.species==='human'||p.id.startsWith('ottenheimer_'))?'Study-specific annotations · separate UMAPs and normalization denominators':'Shared cluster colors · primate legends show differences';p.title=useSubclassAlignment()?VPVizCellSubclasses.description:useAlignedAnnotations()?'Broad classes use source annotations and verified Allen reference transmitter labels. They do not establish fine cell-type homology. Hover a nucleus to see its original annotation. UMAPs, expression denominators and study identities remain separate.':'Colors match original annotation names or unambiguous mouse labels extended by extra markers. Similar names do not establish cell-type homology. Primate legends show clusters without a displayed mouse match. Shared gene symbols: orthology not verified; no joint embedding or batch correction.';p.tabIndex=0;p.setAttribute('aria-description',p.title);out.append(p);
 let hi=0;for(const i of ids)hi=Math.max(hi,v[i]);
 const range=expressionRange(hi);
 const populations=d.parts.map(p=>({species:p.id,name:p.label,ids:ids.filter(i=>d.cells[i].sourceDataset===p.id),embedding:p.d.embedding||'Independent recomputed UMAP'}));
 function tile(pop,row,title,detail){
  if(pop.ids.length){const c=canvas(title,detail);c.parentElement.classList.add('compare-tile');c.parentElement.dataset.species=pop.species;c.parentElement.dataset.row=row;return c}
  const box=document.createElement('div');box.className='compare-tile';box.dataset.species=pop.species;box.dataset.row=row;
  const h=document.createElement('h3');h.className='plot-title';h.textContent=title;box.append(h);
  const empty=document.createElement('div');empty.className='empty-plot';empty.textContent='No nuclei selected';box.append(empty);out.append(box);return null;
 }
 for(const pop of populations){
  const c=tile(pop,'clusters',pop.name+(useSubclassAlignment()?' · Subclasses':useAlignedAnnotations()?' · Cell classes':' · Clusters'),pop.embedding);if(!c)continue;
  scatter(c,pop.ids,i=>d.cells[i].x,i=>d.cells[i].y,i=>colors.get(getAnnotationGroup(d.cells[i],d)));
  const key=document.createElement('div');key.className='compare-cluster-key';key.setAttribute('aria-label',pop.name+' cluster legend');
  const displayedMouse=new Set((populations.find(p=>p.species==='mouse')?.ids||[]).map(i=>matched.mappings.get(getAnnotationGroup(d.cells[i],d)).family));
  const omitted=[];
  for(const group of orderedAnnotationGroups([...new Set(pop.ids.map(i=>getAnnotationGroup(d.cells[i],d)))])){
   const m=matched.mappings.get(group);
   if(pop.species!=='mouse'&&m.mouse&&displayedMouse.has(m.family)){omitted.push(m.label+' → '+m.family);continue}
   const item=document.createElement('span'),swatch=document.createElement('i');swatch.className='swatch';swatch.style.background=colors.get(group);
   item.dataset.cluster=m.label;item.dataset.family=m.family;item.dataset.match=m.method;
   item.title=m.method==='marker-label extension'?m.label+' → '+m.family+' (label-based visual match only)':m.label+(useSubclassAlignment()?' — '+m.method+(m.detail?': '+m.detail:''):'');
   item.append(swatch,document.createTextNode(m.label));key.append(item);
  }
  if(omitted.length){const note=document.createElement('span');note.className='shared-cluster-note';note.tabIndex=0;note.textContent=omitted.length+' shared ↗';note.title='Omitted from legend (matching mouse colors): '+omitted.join('; ')+'. Label-based matches, not established homologies.';note.setAttribute('aria-description',note.title);key.append(note)}
  if(!key.children.length)key.textContent='No additional clusters';
  c.parentElement.append(key);
 }
 for(const pop of populations){
  const c=tile(pop,'expression',pop.name+' · '+(overlayGenes.length>1?overlayGenes.join(' + '):g),pop.embedding+' · '+d.units+(overlayGenes.length>1?' · Detected combinations':' · Shared range 0–'+hi.toPrecision(3)));
  if(c)expressionPlot(c,d,pop.ids,overlayGenes,overlayVectors,0,hi,range);
 }
}
function syncFilterSliders(){
 for(const id of ['sex','sample']){
  const select=$(id),range=$(id+'Slider'),label=$(id+'Value');
  range.max=String(Math.max(0,select.options.length-1));range.disabled=select.options.length<=1;
  range.value=String(Math.max(0,select.selectedIndex));
  const name=select.options[select.selectedIndex]?.textContent||'All';
  label.textContent=name;range.setAttribute('aria-valuetext',name);
 }
}
function coexpressionPlots(d,ids,groups,by,g,v,comparisons,vectors){
 const grid=document.createElement('div');grid.className='coexpression-grid';out.append(grid);
 const rows=[];
 const caution='Percentage of all selected nuclei with nonzero deposited counts for both genes. Single-nucleus RNA-seq has limited transcript capture and sampling depth; undetected transcripts do not prove absence. Observed co-detection may underestimate true biological co-expression. Nuclei are not independent biological replicates.';
 for(let j=0;j<comparisons.length;j++){
  const other=comparisons[j],w=vectors[j],card=document.createElement('div');card.className='coexpression-card';grid.append(card);
  const h=document.createElement('h3');h.textContent=g+' × '+other;card.append(h);
  let both=0,xmax=0,ymax=0;
  for(const i of ids){both+=Number(v[i]>0&&w[i]>0);xmax=Math.max(xmax,v[i]);ymax=Math.max(ymax,w[i])}
  const score=document.createElement('div');score.className='coexpression-score';score.tabIndex=0;score.dataset.both=String(both);score.dataset.total=String(ids.length);score.dataset.gene=other;
  score.title=caution+' '+both.toLocaleString()+' / '+ids.length.toLocaleString()+' selected nuclei.';score.setAttribute('aria-description',score.title);
  score.textContent=(100*both/ids.length).toFixed(1)+'%';const label=document.createElement('small');label.textContent='co-detected ⓘ';score.append(label);card.append(score);
  const c=document.createElement('canvas');c.width=700;c.height=500;card.append(c);
  // Plot zeros too, then draw co-detected nuclei last so they remain visible.
  const ordered=ids.slice().sort((a,b)=>Number(v[a]>0&&w[a]>0)-Number(v[b]>0&&w[b]>0));
  scatter(c,ordered,i=>v[i],i=>w[i],i=>v[i]>0&&w[i]>0?'#a99af2b0':'#78849a60');
  const axes=document.createElement('div');axes.className='coexpression-axes';axes.textContent='X: '+g+' (max '+xmax.toFixed(2)+') · Y: '+other+' (max '+ymax.toFixed(2)+')';axes.title=d.units;card.append(axes);
  for(const group of groups){const a=by.get(group);let both=0,first=0,second=0,neither=0;for(const i of a){if(v[i]>0&&w[i]>0)both++;else if(v[i]>0)first++;else if(w[i]>0)second++;else neither++}rows.push({group,n:a.length,both_positive_pct:100*both/a.length,first_only_pct:100*first/a.length,second_only_pct:100*second/a.length,neither_pct:100*neither/a.length,primary_gene:g,comparison_gene:other})}
 }
 table(rows);
}
function compactPlotTable(rows){
 table(rows);
 const t=out.querySelector('table');if(!t)return;
 const details=document.createElement('details');details.className='plot-data-details';
 const heading=document.createElement('summary');heading.textContent='Data table ('+rows.length.toLocaleString()+' rows)';details.append(heading);
 t.before(details);details.append(t);
}
function compactCanvas(title,description,width,height,kind,parent=out){
 const c=canvas(title,description);c.width=width;c.height=height;c.parentElement.classList.add('compact-chart',kind);c.style.width=width+'px';if(parent!==out)parent.append(c.parentElement);return c;
}
function comparisonChartGrid(){
 const grid=document.createElement('div');grid.className='comparison-chart-grid';out.append(grid);return grid;
}
function plotPopulations(groups,by,ids){
 if(data.species!=='harmonized')return [{name:'',groups,ids,parent:out}];
 const grid=comparisonChartGrid();
 grid.dataset.columnCount=String(data.parts.length);
 const sharedLabels=useAlignedAnnotations()?annotationModule().catalog.filter(c=>groups.some(g=>g.endsWith(' · '+c.label))).map(c=>c.label):null;
 return data.parts.map(p=>{
  const parent=document.createElement('div');parent.className='comparison-chart-column';parent.dataset.species=p.id;grid.append(parent);
  return {name:p.label,prefix:p.prefix,groups:sharedLabels?sharedLabels.map(label=>p.prefix+' · '+label):groups.filter(g=>g.startsWith(p.prefix+' · ')),ids:ids?.filter(i=>data.cells[i].sourceDataset===p.id),parent};
 });
}
function plotLabel(group,pop){return pop.name?group.slice(pop.prefix.length+3):group}
function plotTickLabel(group,pop){const label=plotLabel(group,pop);if(useSubclassAlignment()&&pop.name)return annotationModule().catalog.find(c=>c.label===label)?.shortLabel||label;return useAlignedAnnotations()&&pop.name?label.replace(/ neurons$/,''):label}
function emptyComparison(pop,title){
 const h=document.createElement('h3');h.className='plot-title';h.textContent=pop.name+' · '+title;pop.parent.append(h);
 const p=document.createElement('p');p.className='comparison-empty';p.textContent='No nuclei selected';pop.parent.append(p);
}
function dotPlot(groups,by,genes,vs){
 const populations=plotPopulations(groups,by),allGroups=populations.flatMap(p=>p.groups);
 const rows=allGroups.flatMap(group=>genes.map((gene,j)=>annotationSummary(by.has(group)?{group,gene,...summarize(by.get(group),vs[j])}:{group,gene,n:0,mean:'',pct:'',status:'No assigned nuclei'})));
 let max=0;for(const r of rows)max=Math.max(max,r.mean);
 const key=document.createElement('div');key.className='compact-chart-key';key.innerHTML='<span>Detection: <i class="dot-key-small"></i> 25% <i class="dot-key-large"></i> 100%</span><span>Mean expression: 0 <i class="dot-key-scale"></i> '+max.toFixed(2)+'</span>'+(useAlignedAnnotations()?'<span>— No assigned nuclei in selection</span>':'');out.prepend(key);key.dataset.max=String(max);key.querySelector('.dot-key-scale').style.background='linear-gradient(to right,'+Array.from({length:17},(_,i)=>color(i/16,0,1)).join(',')+')';
 for(const pop of populations){
  if(!pop.groups.length){emptyComparison(pop,'Dot plot');continue}
  const compact=!!pop.name,left=compact?116:190,dx=compact?27:36,dy=useAlignedAnnotations()?21:compact?15:17,top=Math.max(44,Math.min(120,Math.ceil(Math.max(...genes.map(g=>g.length))*5.5))),width=left+genes.length*dx+16,height=top+pop.groups.length*dy+10;
  const c=compactCanvas(pop.name?pop.name+' · Dot plot':'Dot plot','Dot area = fraction of selected nuclei detected. Color = mean log1p(CP10K) including zeros; shared across species.',width,height,'compact-dot',pop.parent);c.dataset.colorMax=String(max);
  c.dataset.groupLabels=JSON.stringify(pop.groups.map(group=>plotLabel(group,pop)));
  const ctx=c.getContext('2d');ctx.font=(compact&&!useAlignedAnnotations()?'10':'11')+'px system-ui';ctx.fillStyle=getComputedStyle(document.body).color;
  genes.forEach((g,j)=>{ctx.save();ctx.translate(left+(j+.5)*dx,top-7);ctx.rotate(-Math.PI/3);ctx.textAlign='left';ctx.fillText(g,0,0);ctx.restore()});
  pop.groups.forEach((g,i)=>{ctx.textAlign='left';ctx.fillText(plotTickLabel(g,pop),5,top+(i+.5)*dy+4,left-10);if(!by.has(g)){ctx.textAlign='center';genes.forEach((_,j)=>ctx.fillText('—',left+(j+.5)*dx,top+(i+.5)*dy+4))}});
  const gi=new Map(pop.groups.map((g,i)=>[g,i])),gj=new Map(genes.map((g,i)=>[g,i]));
  for(const r of rows){if(!r.pct||!gi.has(r.group))continue;ctx.fillStyle=color(r.mean,0,max);ctx.beginPath();ctx.arc(left+(gj.get(r.gene)+.5)*dx,top+(gi.get(r.group)+.5)*dy,(compact?6:7)*Math.sqrt(r.pct/100),0,Math.PI*2);ctx.fill()}
 }
 compactPlotTable(rows);
}
function detectedDistribution(indices,v,scale,bins){
 const hist=new Float64Array(bins);let n=0;
 for(const i of indices){if(v[i]<=0)continue;n++;hist[Math.min(bins-1,Math.floor(v[i]/scale*bins))]++}
 // Smooth only the detected values. Boundary bins remain separate from the zero mass.
 const density=Array.from(hist,(_,j)=>((hist[j-2]||0)+4*(hist[j-1]||0)+6*hist[j]+4*(hist[j+1]||0)+(hist[j+2]||0))/16);
 return {n,density};
}
function violinPlot(g,ids,groups,by,v){
 let hi=0;for(const i of ids)hi=Math.max(hi,v[i]);
 const scale=hi||1,bins=48,rows=[];
 const note=document.createElement('div');note.className='compact-chart-key';note.textContent='Detected nuclei only · detection % shown separately · log1p(CP10K)'+(useAlignedAnnotations()?' · — No assigned nuclei in selection':'');out.append(note);
 for(const pop of plotPopulations(groups,by,ids)){
  if(!pop.groups.length){emptyComparison(pop,g+' · Expression');continue}
  const compact=!!pop.name,left=compact?116:190,right=compact?53:80,plotWidth=compact?135:270,width=left+plotWidth+right,top=22,dy=useAlignedAnnotations()?21:compact?15:18,height=top+pop.groups.length*dy+30;
  const c=compactCanvas((pop.name?pop.name+' · ':'')+g+' · expression distribution','Positive-count nuclei only; detection percentage uses all nuclei. Density is independently scaled within each population; horizontal expression scale is shared across species. Zero counts remain included in table means.',width,height,'compact-violin',pop.parent);c.dataset.expressionMax=String(scale);if(!compact)c.before(note);
  c.dataset.groupLabels=JSON.stringify(pop.groups.map(group=>plotLabel(group,pop)));
  const ctx=c.getContext('2d'),fg=getComputedStyle(document.body).color;
  ctx.font=(compact&&!useAlignedAnnotations()?'10':'11')+'px system-ui';ctx.fillStyle=fg;ctx.fillText('Detected',left+plotWidth+5,12);
  ctx.strokeStyle='#8885';ctx.lineWidth=.6;
  for(let j=0;j<=4;j++){const x=left+plotWidth*j/4;ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,height-26);ctx.stroke();ctx.fillStyle=fg;ctx.textAlign=j===0?'left':j===4?'right':'center';ctx.fillText((scale*j/4).toFixed(2),x,height-10)}
  pop.groups.forEach((group,j)=>{
   const a=by.get(group),y=top+(j+.5)*dy;ctx.fillStyle=fg;ctx.textAlign='left';ctx.fillText(plotTickLabel(group,pop),5,y+4,left-10);
   if(!a?.length){rows.push(annotationSummary({group,gene:g,n:0,mean:'',pct:'',status:'No assigned nuclei'}));ctx.fillText('—',left+plotWidth/2,y+4);ctx.fillText('—',left+plotWidth+5,y+4);return}
   const {n,density}=detectedDistribution(a,v,scale,bins);
   rows.push(annotationSummary({group,gene:g,...summarize(a,v)}));ctx.fillText((100*n/a.length).toFixed(1)+'%',left+plotWidth+5,y+4);
   if(!n)return;
   const peak=Math.max(...density)||1,half=dy*.39;ctx.fillStyle='#9c86dc';ctx.beginPath();ctx.moveTo(left,y);
   for(let k=0;k<bins;k++)ctx.lineTo(left+plotWidth*(k+.5)/bins,y-half*density[k]/peak);
   ctx.lineTo(left+plotWidth,y);for(let k=bins-1;k>=0;k--)ctx.lineTo(left+plotWidth*(k+.5)/bins,y+half*density[k]/peak);
   ctx.closePath();ctx.fill();
  });
 }
 compactPlotTable(rows);
}
function syncSidebar(){
 syncDiscoverySidebar();
 const single=['UMAP','Violin','Co-expression','Samples','Data'].includes(tab);
 $('expressionControls').hidden=!single&&tab!=='Dot plot';
 $('primaryControl').hidden=!single;
 $('overlayControl').hidden=tab!=='UMAP';
 $('secondControl').hidden=tab!=='Co-expression';
 $('dotplotControls').hidden=tab!=='Dot plot';
}
async function render(){syncSidebar();const n=['positive','negative'].reduce((s,id)=>s+new Set($(id).value.split(',').map(x=>x.trim()).filter(Boolean)).size,0);if($('detectionCount'))$('detectionCount').textContent=n?'('+n+' conditions)':'';if(n&&document.querySelector('.slice-genes'))document.querySelector('.slice-genes').open=true;if(!data)return;const seq=++epoch;if(useSubclassAlignment()&&!VPVizSubclassMappings.isReady(data)){out.innerHTML='';status.textContent='Loading subclass annotations…';return;}status.removeAttribute('title');status.removeAttribute('aria-description');status.textContent='Loading expression…';try{const d=data;let ids=d.cells.map((_,i)=>i).filter(i=>(!$('majorClass').value||populationClass(d.cells[i],d)===$('majorClass').value)&&(!$('cluster').value||annotationSelection(d.cells[i],d)===$('cluster').value)&&(!$('sex').value||String(d.cells[i].sex)===$('sex').value)&&(!$('sample').value||String(d.cells[i].sample)===$('sample').value));const by=new Map();for(const [field,positive] of [['positive',true],['negative',false]]){for(const symbol of [...new Set($(field).value.split(',').map(x=>x.trim()).filter(Boolean))]){const gene=resolve(symbol);if(!gene)throw Error('Filter gene not found: '+symbol);const vec=await values(gene);if(seq!==epoch)return;ids=ids.filter(i=>(vec[i]>0)===positive)}}alignmentEvidence=new Map();for(const i of ids){const cell=d.cells[i],g=getAnnotationGroup(cell,d);if(!by.has(g))by.set(g,[]);by.get(g).push(i);if(useSubclassAlignment()){if(!alignmentEvidence.has(g))alignmentEvidence.set(g,new Set());alignmentEvidence.get(g).add(getAnnotationInfo(cell,d).status)}}const groups=orderedAnnotationGroups([...by.keys()]);if($('selectionSummary'))$('selectionSummary').innerHTML='<strong>'+ids.length.toLocaleString()+' / '+d.cells.length.toLocaleString()+'</strong> nuclei selected · '+(100*ids.length/d.cells.length).toFixed(1)+'%';if(!ids.length)throw Error('No nuclei selected');if(tab==='Find genes'){out.innerHTML='';await findGenes(d,ids,seq);return}const g=resolve($('gene').value);let v,genes,vs,overlayGenes,overlayVectors,comparisons,comparisonVectors;if(tab==='Dot plot'){genes=[...new Set($('multi').value.split(',').map(x=>x.trim()).filter(Boolean).map(resolve))];if(!genes.length)throw Error('No candidate genes available. Choose a different panel or enter gene symbols.');if(genes.includes(undefined))throw Error('One or more panel genes not found; check gene symbols.');if(genes.length>50)throw Error('Maximum 50 genes');vs=await Promise.all(genes.map(values))}else if(tab==='UMAP'){if(!g)throw Error('Primary gene not found');const extra=$('overlayGenes').value.split(',').map(x=>x.trim()).filter(Boolean).map(x=>{const gene=resolve(x);if(!gene)throw Error('Overlay gene not found: '+x);return gene});overlayGenes=[...new Set([g,...extra])];if(overlayGenes.length>3)throw Error('UMAP supports up to three genes');overlayVectors=await Promise.all(overlayGenes.map(values));v=overlayVectors[0]}else{v=await values(g);if(tab==='Co-expression'){comparisons=[...new Set($('second').value.split(',').map(x=>x.trim()).filter(Boolean).map(x=>{const found=resolve(x);if(!found)throw Error('Comparison gene not found: '+x);return found}))].filter(x=>x!==g);if(!comparisons.length)throw Error('Enter at least one different comparison gene');if(comparisons.length>12)throw Error('Choose up to 12 comparison genes');comparisonVectors=await Promise.all(comparisons.map(values))}}if(seq!==epoch)return;out.innerHTML='';status.textContent=(d.displayLabel||d.species)+' · '+ids.length.toLocaleString()+' nuclei · '+d.genes.length.toLocaleString()+' genes';status.title=d.units;status.setAttribute('aria-description',d.units);if(tab==='UMAP'){out.className='plots';const colors=useAlignedAnnotations()?new Map(d.cells.map(c=>[getAnnotationGroup(c,d),getAnnotationInfo(c,d).color])):new Map([...new Set(d.cells.map(c=>c.cluster))].sort().map((g,i)=>[g,'hsl('+((i*137.508)%360)+' 65% 48%)']));if(d.species==='harmonized'){combinedUMAP(d,ids,g,v,colors,overlayGenes,overlayVectors)}else{scatter(canvas(useAlignedAnnotations()?annotationTitle():'Cell clusters',d.embedding||'Published cell annotations; embedding coordinates as supplied'),ids,i=>d.cells[i].x,i=>d.cells[i].y,i=>colors.get(getAnnotationGroup(d.cells[i],d)));let lo=Infinity,hi=-Infinity;for(const i of ids){lo=Math.min(lo,v[i]);hi=Math.max(hi,v[i])}expressionPlot(canvas(overlayGenes.length>1?overlayGenes.join(' + ')+' · Detection':g+' · Expression',(d.embedding||'Embedding')+' · '+d.units+(overlayGenes.length>1?' · Detected combinations':' · Range 0–'+hi.toPrecision(3))),d,ids,overlayGenes,overlayVectors,0,hi);}out.insertAdjacentHTML('beforeend','<div class="legend">'+groups.map(g=>'<span><i class="swatch" style="background:'+colors.get(g)+'"></i>'+esc(g)+'</span>').join('')+'</div>')}else{out.className='';if(tab==='Dot plot'){dotPlot(groups,by,genes,vs)}else if(tab==='Violin'){violinPlot(g,ids,groups,by,v)}else if(tab==='Co-expression'){coexpressionPlots(d,ids,groups,by,g,v,comparisons,comparisonVectors)}else if(tab==='Samples'){sampleSummaries(d,ids,g,v)}else{table(groups.map(group=>annotationSummary({group,gene:g,...summarize(by.get(group),v)})))}}}catch(e){if(seq===epoch){out.innerHTML='';status.textContent=e.name==='TimeoutError'?'Expression request timed out.':e.message;const retry=document.createElement('button');retry.textContent='Retry';retry.onclick=render;status.append(' ',retry)}}}
for(const name of ['UMAP','Dot plot','Violin','Co-expression','Find genes','Samples','Data']){const b=document.createElement('button');b.textContent=name;b.classList.toggle('active',name===tab);b.onclick=()=>{tab=name;for(const x of $('tabs').children)x.classList.toggle('active',x===b);render()};$('tabs').append(b)}let speciesNames=[...sourceSpecies,'harmonized'];const speciesSlider=$('speciesSlider');
function refreshStudies(){
 const yang=$('study-yang'),hmba=$('study-hmba'),ottenheimer=$('study-ottenheimer');
 hmba.disabled=!humanReady;ottenheimer.disabled=!ottenheimerReady.length;
 if(!humanReady)hmba.checked=false;if(!ottenheimerReady.length)ottenheimer.checked=false;
 yang.disabled=!humanReady&&!ottenheimerReady.length;
 if(!yang.checked&&!hmba.checked&&!ottenheimer.checked)yang.checked=true;
 sourceDatasets=[...(yang.checked?yangSpecies:[]),...(hmba.checked&&humanReady?['human']:[]),...(ottenheimer.checked?ottenheimerReady:[])];
 sourceSpecies=['mouse','rat','macaque','baboon','human'].filter(species=>sourceDatasets.some(id=>datasetSources[id].species===species));
 speciesNames=[...sourceSpecies,...(sourceSpecies.length>1?['harmonized']:[])];
 speciesSlider.max=String(speciesNames.length-1);speciesSlider.disabled=speciesNames.length===1;
 document.querySelector('.species-stops').style.setProperty('--species-columns',speciesNames.length);
 document.querySelectorAll('.species-stops button[data-species]').forEach(button=>button.hidden=!speciesNames.includes(button.dataset.species));
 if(!speciesNames.includes($('species').value))$('species').value=speciesNames[0];
 syncSpeciesPicker();syncDatasetPicker();
}
function syncDatasetPicker(){
 const select=$('datasetStudy'),previous=select.value,species=$('species').value;
 const available=sourceDatasets.filter(id=>datasetSources[id].species===species);
 select.innerHTML=available.map(id=>'<option value="'+esc(id)+'">'+esc(datasetSources[id].study)+'</option>').join('');
 if(available.includes(previous))select.value=previous;
 $('datasetStudyControl').hidden=available.length<2;
}
function syncDatasetNote(d){
 const sources=d.parts?.map(p=>p.id)||[d.sourceDataset],reprocessed=sources.filter(id=>id?.startsWith('ottenheimer_'));
 const note=$('datasetNote');note.replaceChildren();note.hidden=!reprocessed.length;
 if(!reprocessed.length)return;
 note.append('Reprocessed data: regenerated Allen labels; count/mitochondrial QC only. The authors’ final cell set and doublet exclusions are unavailable.');
 if(reprocessed.includes('ottenheimer_rat'))note.append(useSubclassAlignment()?' Aligned rat subclasses use verified orthologs to the mouse reference; original labels used exact-symbol matching.':' Original rat labels use exact-symbol matching to the mouse reference.');
 for(const id of reprocessed){const link=document.createElement('a');link.href=dataURL(id,'provenance.json');link.textContent=datasetSources[id].species+' processing details';link.target='_blank';link.rel='noopener noreferrer';note.append(' ',link)}
}
async function checkHumanAvailability(){
 try{
  const response=await fetchData(humanBase+'version.json'),release=await response.json();
  if(release.human?.verified!==true||release.human?.region!=='VeP'||release.human?.study!=='HMBA')return;
  humanReady=true;$('hmba-status').textContent='';refreshStudies();
 }catch(e){/* The original study stays available if the optional source is unavailable. */}
}
async function checkOttenheimerAvailability(){
 try{
  const response=await fetchData(ottenheimerBase+'version.json'),release=await response.json();
  if(release.schema!==1||release.study!=='Ottenheimer 2025')return;
  ottenheimerReady=['ottenheimer_mouse','ottenheimer_rat'].filter(id=>{const item=release.datasets?.[id];return item?.verified===true&&item.dataset_id===id&&item.species===datasetSources[id].species});
  if(!ottenheimerReady.length)return;
  for(const id of ottenheimerReady){const count=release.datasets[id].nuclei,node=$('count-'+id);if(node&&Number.isSafeInteger(count)&&count>0)node.textContent=count.toLocaleString()+(id==='ottenheimer_rat'?' nuclei':'')}
  $('study-ottenheimer').parentElement.title='Include reprocessed Ottenheimer data';
  $('ottenheimer-status').textContent='Reprocessed';refreshStudies();
 }catch(e){/* An unavailable optional host leaves the existing studies usable. */}
}
function studyChanged(e){
 if(!($('study-yang').checked||$('study-hmba').checked||$('study-ottenheimer').checked))e.target.checked=true;
 refreshStudies();load();
}
function syncSpeciesPicker(){
 const i=speciesNames.indexOf($('species').value);
 speciesSlider.value=String(i<0?0:i);
 const name=speciesNames[Number(speciesSlider.value)];
 speciesSlider.setAttribute('aria-valuetext',name==='harmonized'?'Compare':name[0].toUpperCase()+name.slice(1));
 document.querySelectorAll('.species-stops button[data-species]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.species===name)));
}
function chooseSpecies(name){
 if(!speciesNames.includes(name))return;
 if($('species').value===name){syncSpeciesPicker();return}
 $('species').value=name;$('species').onchange();
}
$('species').onchange=()=>{syncSpeciesPicker();syncDatasetPicker();load()};
$('datasetStudy').onchange=()=>load();
$('annotationScheme').onchange=async()=>{
 hideClusterTooltips();$('cluster').value='';++epoch;
 if(data&&useSubclassAlignment()){
  const previous=data;out.innerHTML='';status.textContent='Loading subclass annotations…';updateClusterOptions(previous);
  try{const prepared=await VPVizSubclassMappings.prepare(previous);if(data!==previous||!useSubclassAlignment())return;data=prepared;}
  catch(e){if(data===previous&&useSubclassAlignment()){status.textContent=e.message;out.innerHTML='';const retry=document.createElement('button');retry.textContent='Retry';retry.onclick=()=>$('annotationScheme').onchange();status.append(' ',retry);}return;}
 }
 if(data){syncDatasetNote(data);updatePopulationOptions(data);updateClusterOptions(data)}render();
};
$('downloadClassMap').onclick=downloadClassMap;
speciesSlider.oninput=()=>{const name=speciesNames[Number(speciesSlider.value)];speciesSlider.setAttribute('aria-valuetext',name==='harmonized'?'Compare':name[0].toUpperCase()+name.slice(1))};
speciesSlider.onchange=()=>chooseSpecies(speciesNames[Number(speciesSlider.value)]);
document.querySelectorAll('.species-stops button[data-species]').forEach(b=>b.onclick=()=>chooseSpecies(b.dataset.species));
syncSpeciesPicker();$('panel').onchange=()=>{if($('panel').value&&data){applyPanel();if(tab==='Dot plot')render()}else if($('panelStatus'))$('panelStatus').textContent=''};$('dark').onchange=()=>{document.documentElement.style.colorScheme=$('dark').checked?'dark':'light';try{localStorage.setItem('vpviz-theme',$('dark').checked?'dark':'light')}catch{}render()};try{if(localStorage.getItem('vpviz-theme')==='light'){$('dark').checked=false;document.documentElement.style.colorScheme='light'}}catch{};for(const id of ['sex','sample']){const slider=$(id+'Slider');slider.oninput=()=>{const option=$(id).options[Number(slider.value)];$(id+'Value').textContent=option?.textContent||'All';slider.setAttribute('aria-valuetext',option?.textContent||'All')};slider.onchange=()=>{$(id).selectedIndex=Number(slider.value);syncFilterSliders();render()}};if($('clearFilters'))$('clearFilters').onclick=()=>{for(const id of ['majorClass','cluster','sex','sample','positive','negative'])$(id).value='';if(data)updateClusterOptions(data);syncFilterSliders();render()};$('majorClass').onchange=()=>{if(data)updateClusterOptions(data);render()};for(const id of ['gene','second','cluster','sex','sample','positive','negative','overlayGenes'])$(id).onchange=()=>{syncFilterSliders();render()};$('multi').onchange=()=>{$('panel').value='';if($('panelStatus'))$('panelStatus').textContent='';render()};for(const id of ['gene','second','overlayGenes','positive','negative','multi']){$(id).addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$(id).blur()}})}if($('gene'))$('gene').addEventListener('input',()=>suggestGenes($('gene').value));initDiscoveryControls();$('study-yang').onchange=studyChanged;$('study-hmba').onchange=studyChanged;$('study-ottenheimer').onchange=studyChanged;refreshStudies();load();checkHumanAvailability();checkOttenheimerAvailability();

