'use strict';
const $=id=>document.getElementById(id),out=$('output'),status=$('status');let data=null,cache=new Map(),tab='UMAP',epoch=0,loadEpoch=0;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dataBase=document.querySelector('meta[name="vpviz-data-root"]')?.content||'data/';
const humanBase=document.querySelector('meta[name="vpviz-human-root"]')?.content||dataBase;
const ottenheimerBase=document.querySelector('meta[name="vpviz-ottenheimer-root"]')?.content||dataBase;
const macaqueMerscopeId='hmba_macaque_merscope',humanMerscopeId='hmba_human_merscope',xeniumId='hmba_marmoset_xenium',merfishId='allen_mouse_merfish',zhangId='zhang_mouse_merfish',axolotlId='wang_axolotl',pogonaId='hain_pogona',chickenId='hecker_chicken';
const goldfishId='tibi_goldfish',zebrafishId='pandey_zebrafish',lampreyId='lamanna_lamprey';
const fishSpecs={
 [goldfishId]:{n:367,genes:21427,source:40161,study:'Tibi 2023',species:'goldfish',author:'Tibi',studyId:'goldfish',note:'367 author GABA-cluster cells selected by NKX2-1/LHX6 and GABA marker detection. Spatial Visium signal was not VP-specific; author mouse-symbol mappings are not verified orthologs.'},
 [zebrafishId]:{n:194,genes:32191,source:27383,study:'Pandey 2023',species:'zebrafish',author:'Pandey',studyId:'zebrafish',note:'194 adult marker-selected GABA/MGE candidates, not an author-defined VP cluster. Septal-like identity remains plausible; native zebrafish paralogs are not collapsed.'},
 [lampreyId]:{n:217,genes:16411,source:13505,study:'Lamanna 2023',species:'lamprey',author:'Lamanna',studyId:'lamprey',note:'217 adult author TeInh5 cells, putative pallidum and subpallial amygdala, not specifically VP. Author gene-family names are retained; no forced mammalian orthology.'}
};
const fishId=id=>Object.hasOwn(fishSpecs,id),fishReady=new Set();
const rawPackedId=id=>id===chickenId||fishId(id);
const experimentalId=id=>id===axolotlId||id===pogonaId||rawPackedId(id);
// Cluster/marker-selected inhibitory candidates are not tissue composition samples.
const inhibitorySelectionId=id=>id===pogonaId||rawPackedId(id);
const compositionSamplingScope=id=>inhibitorySelectionId(id)?'Inhibitory population selected':id===axolotlId?'Spatial region selected (Unverified VP)':'Tissue / anatomical region selected';

// Non-mammalian candidates are archived; no opt-in or legacy setting can enable them.
const confidence=id=>experimentalId(id)?'Candidate pallidal (not validated VP)':'Standard dataset';
const hasExperimental=d=>!!d&&(experimentalId(d.sourceDataset)||d.parts?.some(p=>experimentalId(p.id)));
const spatialId=id=>id===macaqueMerscopeId||id===humanMerscopeId||id===xeniumId||id===merfishId||id===zhangId||id===axolotlId;
const isSpatial=d=>spatialId(d?.sourceDataset),hasSpatial=d=>isSpatial(d)||d?.parts?.some(p=>spatialId(p.id));
const isXenium=d=>d?.sourceDataset===xeniumId, hasXenium=d=>isXenium(d)||d?.parts?.some(p=>p.id===xeniumId);
const profileUnit=d=>isSpatial(d)||d?.sourceDataset===pogonaId||fishId(d?.sourceDataset)?'cells':hasSpatial(d)||d?.parts?.some(p=>p.id===pogonaId||fishId(p.id))?'profiles':'nuclei';
const datasetSources={
 [zhangId]:{species:'mouse',study:'Zhang MERFISH',label:'Mouse · Zhang MERFISH',base:'zhang-data/'},
 [merfishId]:{species:'mouse',study:'Allen MERFISH',label:'Mouse · MERFISH',base:'merfish-data/'},
 [macaqueMerscopeId]:{species:'macaque',study:'HMBA MERSCOPE',label:'Macaque · MERSCOPE',base:'macaque-merscope-data/'},
 [humanMerscopeId]:{species:'human',study:'HMBA MERSCOPE',label:'Human · MERSCOPE',base:'human-merscope-data/'},
 [xeniumId]:{species:'marmoset',study:'HMBA Xenium',label:'Marmoset · Xenium',base:'xenium-data/'},
 mouse:{species:'mouse',study:'Yang/Fang',label:'Mouse · Yang/Fang',base:dataBase},
 macaque:{species:'macaque',study:'Yang/Fang',label:'Macaque',base:dataBase},
 baboon:{species:'baboon',study:'Yang/Fang',label:'Baboon',base:dataBase},
 human:{species:'human',study:'HMBA',label:'Human',base:humanBase},
 hmba_macaque:{species:'macaque',study:'HMBA',label:'Macaque · HMBA',base:humanBase},
 ottenheimer_mouse:{species:'mouse',study:'Ottenheimer 2025',label:'Mouse · Ottenheimer',base:ottenheimerBase},
 ottenheimer_rat:{species:'rat',study:'Ottenheimer 2025',label:'Rat · Ottenheimer',base:ottenheimerBase}
};
const selectedDataset=()=>$('datasetStudy')?.value||$('species').value;
const dataURL=(id,path)=>{const source=datasetSources[id];if(!source)throw Error('Unknown source dataset');return source.base+id+'/'+path};
const umapFeatureBase=document.querySelector('meta[name="vpviz-umap-root"]')?.content;
const umapSelectionSignature=()=>JSON.stringify(['annotationScheme','majorClass','cluster','sex','sample','positive','negative'].map(id=>$(id).value));
const subsetUMAP=VPVizUMAP.create({data:()=>data,signature:umapSelectionSignature,render:()=>render(),label:id=>datasetSources[id].label,featureURL:id=>(spatialId(id)||rawPackedId(id))?dataURL(id,'umap/index.json'):umapFeatureBase?umapFeatureBase+id+'/umap/index.json':dataURL(id,'umap/index.json')});
const manifestCache=new Map(),pendingManifests=new Map(),validatedDatasets=new WeakSet();
function validateDataset(d){
 if(validatedDatasets.has(d))return d;
 if(!Array.isArray(d.cells)||!d.cells.length||!Array.isArray(d.genes)||!d.genes.length||new Set(d.genes).size!==d.genes.length||new Set(d.cells.map(c=>c.id)).size!==d.cells.length||d.cells.some(c=>!Number.isFinite(c.x)||!Number.isFinite(c.y)||typeof c.cluster!=='string'))throw Error('Invalid dataset index');
 validatedDatasets.add(d);return d;
}
async function fetchData(url){const r=await fetch(url,{signal:AbortSignal.timeout(35000)});if(!r.ok)throw Error('Data request failed (HTTP '+r.status+').');return r}
async function manifest(id){
 if(experimentalId(id))throw Error('Archived dataset: anatomically unverified VP.');
 if(manifestCache.has(id))return manifestCache.get(id);
 if(pendingManifests.has(id))return pendingManifests.get(id);
 const pending=fetchManifest(id).finally(()=>pendingManifests.delete(id));
 pendingManifests.set(id,pending);return pending;
}
async function fetchManifest(id){
 const r=await fetchData(dataURL(id,'index.json')),bytes=await r.arrayBuffer(),d=JSON.parse(new TextDecoder().decode(bytes)),source=datasetSources[id];
 d.sourceManifestSHA256=await VPVizUMAP.sha256(bytes);
 if(d.species!==source.species||d.encoding!==(id===pogonaId?'f32-packed-gzip':rawPackedId(id)?'u16-packed-gzip':'u16-gzip')||!Array.isArray(d.cells)||!Array.isArray(d.genes)||(id!==pogonaId&&(!Array.isArray(d.totals)||d.totals.length!==d.cells.length))||((id.startsWith('ottenheimer_')||id==='hmba_macaque')&&d.dataset_id!==id))throw Error('Invalid source dataset: '+id);
 if(id===humanMerscopeId&&(d.dataset_id!==id||d.study!=='HMBA MERSCOPE'||d.assay!=='MERSCOPE'||d.genes.length!==299||d.cells.length!==47047||d.cells.some(c=>c.region!=='VeP'||c.sample!=='H22.30.001'||c.sex!=='female'||!Number.isFinite(c.spatial_x)||!Number.isFinite(c.spatial_y)||!c.section)))throw Error('Invalid human MERSCOPE source');
 if(id===macaqueMerscopeId&&(d.dataset_id!==id||d.study!=='HMBA MERSCOPE'||d.assay!=='MERSCOPE'||d.genes.length!==300||d.cells.length!==11032||d.cells.some(c=>c.region!=='VeP'||c.sample!=='QM23.50.001'||c.sex!=='male'||!Number.isFinite(c.spatial_x)||!Number.isFinite(c.spatial_y)||!c.section)))throw Error('Invalid macaque MERSCOPE source');
 if(id===xeniumId&&(d.dataset_id!==id||d.study!=='HMBA Xenium'||d.assay!=='Xenium'||d.genes.length!==300||d.cells.length!==12248||d.cells.some(c=>c.region!=='VeP'||c.sample!=='CJ23.56.004'||!Number.isFinite(c.spatial_x)||!Number.isFinite(c.spatial_y)||!c.section)))throw Error('Invalid marmoset Xenium source');
 if(id===merfishId&&(d.dataset_id!==id||d.assay!=='MERFISH'||d.genes.length!==500||d.cells.length<1||d.cells.length>16440||d.cells.some(c=>c.kim_id!==835||!Number.isFinite(c.spatial_x)||!Number.isFinite(c.spatial_y)||!c.section)))throw Error('Invalid mouse MERFISH source');
 if(id===zhangId&&(d.dataset_id!==id||d.study!=='Zhang MERFISH'||d.assay!=='MERFISH'||d.genes.length!==1122||d.cells.length>17615||new Set(d.cells.map(c=>c.sample)).size!==3||d.cells.some(c=>c.kim_id!==835||!Number.isFinite(c.spatial_x)||!Number.isFinite(c.spatial_y)||!c.section||!['coronal','sagittal'].includes(c.plane))))throw Error('Invalid Zhang MERFISH source');
 if(id===pogonaId&&(d.dataset_id!==id||d.study!=='Hain 2022'||d.candidate_only!==true||d.genes.length!==21217||d.cells.length!==113||new Set(d.cells.map(c=>c.sample)).size!==6||d.cells.some(c=>c.cluster!=='TEGABA11'||c.region!=='Telencephalon')))throw Error('Invalid Pogona candidate source');
 if(fishId(id)){const f=fishSpecs[id];if(d.dataset_id!==id||d.study!==f.study||d.candidate_only!==true||d.cells.length!==f.n||d.genes.length!==f.genes||d.totals.some(x=>!Number.isSafeInteger(x)||x<=0)||d.cells.some(c=>c.celltype!=='GABAergic neurons'||c.study!==f.study||c.sample!==null||!c.source_sample))throw Error('Invalid fish candidate source');}
 if(id===chickenId&&(d.dataset_id!==id||d.study!=='Hecker 2025'||d.candidate_only!==true||d.cells.length!==119||d.genes.length!==15119||d.totals.some(x=>!Number.isSafeInteger(x)||x<=0)||d.cells.some(c=>!['INH_1','INH_2'].includes(c.cluster)||c.author_celltype!==c.cluster||c.celltype!=='GABAergic neurons'||c.sample!==null)))throw Error('Invalid chicken candidate source');
 if(id===axolotlId&&(d.dataset_id!==id||d.study!=='Wang 2026'||d.assay!=='Stereo-seq'||d.genes.length!==18876||d.cells.length!==667||d.cells.some(c=>c.spatial_cluster!=='4'||c.region!=='Lateral_medial_forebrain_bundle'||c.sample!=='Adult A'||!Number.isFinite(c.spatial_x)||!Number.isFinite(c.spatial_y)||!c.section)||!Array.isArray(d.spatial_context)||d.spatial_context.length!==7566||d.spatial_context.filter(p=>p[2]===true).length!==667))throw Error('Invalid axolotl candidate source');
 if(id==='hmba_macaque'&&(d.study!=='HMBA'||d.cells.some(c=>c.study!=='HMBA'||c.region!=='VeP')))throw Error('Invalid HMBA macaque source annotations');
 d.sourceDataset=id;d.displayLabel=id.startsWith('ottenheimer_')||id==='hmba_macaque'||spatialId(id)||experimentalId(id)?source.label:d.species;
 validateDataset(d);manifestCache.set(id,d);return d;
}
function suggestGenes(value=''){if(!data)return;const q=value.trim().toLowerCase();const matches=[];for(const gene of (tab==='Spatial'?[...new Set(spatialParts(data).flatMap(p=>p.d.genes))]:plotGeneIndex(data).values())){if(!q||gene.toLowerCase().startsWith(q)){matches.push(gene);if(matches.length>=100)break}}$('genes').innerHTML=matches.map(g=>'<option value="'+esc(g)+'">').join('')}
function loadFailure(e){status.removeAttribute('title');status.removeAttribute('aria-description');status.textContent=(e.name==='TimeoutError'?'Data request timed out.':e.message||'Unable to load dataset.')+' ';const retry=document.createElement('button');retry.textContent='Retry';retry.onclick=()=>load();status.append(retry);if($('selectionSummary'))$('selectionSummary').textContent='Dataset unavailable';}
async function json(path,id=data?.sourceDataset||selectedDataset()){const r=await fetchData(dataURL(id,path));return r.json()}
const geneIndexes=new WeakMap();
function geneIndex(d){
 let index=geneIndexes.get(d);
 if(!index){const exact=new Map(),folded=new Map();d.genes.forEach((g,i)=>{if(!exact.has(g))exact.set(g,i);const key=g.toLowerCase();if(!folded.has(key))folded.set(key,g)});index={exact,folded};geneIndexes.set(d,index)}
 return index;
}
function resolve(g){const index=geneIndex(data);return index.exact.has(g)?g:index.folded.get(g.trim().toLowerCase())}
// Plot-only union. Keep the common gene index for slice filters and marker discovery.
const plotGeneIndexes=new WeakMap();
function plotGeneIndex(d){
 if(!d.parts)return geneIndex(d).folded;
 let m=plotGeneIndexes.get(d);if(m)return m;m=new Map(geneIndex(d).folded);
 for(const p of d.parts)for(const [symbol,i] of p.lookup)if(i>=0&&!m.has(symbol.toLowerCase()))m.set(symbol.toLowerCase(),p.d.genes[i]);
 plotGeneIndexes.set(d,m);return m;
}
function resolvePlot(g,d=data){const key=String(g).trim();return geneIndex(d).exact.has(key)?key:plotGeneIndex(d).get(key.toLowerCase())}
function geneMeasured(d,id,g){
 const p=d.parts?.find(p=>p.id===id);
 return p?(p.lookup.get(g.toUpperCase())??-1)>=0:(sourceLookup(d).get(g.toUpperCase())??-1)>=0;
}
function measuredIndices(ids,vectors){return ids.filter(i=>vectors.every(v=>Number.isFinite(v[i])))}
function missingPlotDatasets(d,genes){return (d.parts?.map(p=>p.id)||[d.sourceDataset]).filter(id=>genes.some(g=>!geneMeasured(d,id,g)))}
function applyPanel(){
 const box=$('panelStatus'),selection=$('panel').value;
 if(!selection||!data)return;
 const requested=selection.split(',').filter(Boolean);
 if(tab==='Cross-species'){
  const sources=data.parts?data.parts.map(p=>p.d):[data];
  const covered=requested.filter(g=>sources.some(d=>geneIndex(d).folded.has(g.toLowerCase()))).length;
  box.textContent=requested.length+' genes · '+covered+' measured in at least one dataset' ;
  return;
 }
 const found=[...new Set(requested.map(g=>resolvePlot(g)).filter(Boolean))],missing=requested.filter(g=>!resolvePlot(g));
 const picker=$('violinPanelGene');picker.replaceChildren(...found.map(g=>new Option(g,g)));if(found.includes($('gene').value))picker.value=$('gene').value;else if(tab==='Violin'&&found.length){$('gene').value=found[0];picker.value=found[0]}
 $('multi').value=found.join(',');
 if(box)box.textContent=found.length+' of '+requested.length+' available'+(missing.length?' · Missing: '+missing.join(', '):'');
}
const yangSpecies=['mouse','macaque','baboon'];let sourceSpecies=[...yangSpecies],sourceDatasets=[...yangSpecies];let hmbaReady=[],ottenheimerReady=[],xeniumReady=false,merfishReady=false,zhangReady=false,humanMerscopeReady=false,macaqueMerscopeReady=false;
// Cache only recent prepared combinations; source manifests and gene vectors
// retain their existing independent caches. Bound extra cell copies in memory.
const combinedCache=new Map(),combinedCellBudget=350000,sourceLookups=new WeakMap(),sourceCellByCopy=new WeakMap();
const activeDatasetKey=()=>tileOrder.filter(id=>activeDatasets.has(id)).join(',');
function sourceLookup(d){let map=sourceLookups.get(d);if(!map){map=new Map();d.genes.forEach((g,i)=>{const key=g.toUpperCase();map.set(key,map.has(key)?-1:i)});sourceLookups.set(d,map)}return map}
function rememberCombined(key,d){
 if(d.cells.length>combinedCellBudget)return d;
 combinedCache.delete(key);
 let total=d.cells.length;for(const entry of combinedCache.values())total+=entry.cells.length;
 while(combinedCache.size&&(combinedCache.size>=3||total>combinedCellBudget)){const k=combinedCache.keys().next().value;total-=combinedCache.get(k).cells.length;combinedCache.delete(k)}
 combinedCache.set(key,d);return d;
}
async function loadCombined(onProgress=()=>{},isCurrent=()=>true){
 const requestedDatasets=tileOrder.filter(id=>activeDatasets.has(id)),key=requestedDatasets.join(','),speciesCounts=new Map();
 if(combinedCache.has(key)){const d=combinedCache.get(key);combinedCache.delete(key);combinedCache.set(key,d);await onProgress(65,'Reusing prepared datasets');return d}
 let completed=0;
 for(const id of requestedDatasets){const species=datasetSources[id].species;speciesCounts.set(species,(speciesCounts.get(species)||0)+1)}
 const multipleStudies=[...speciesCounts.values()].some(n=>n>1);
 const parts=await Promise.all(requestedDatasets.map(async id=>{
  const d=await manifest(id),source=datasetSources[id],lookup=sourceLookup(d);
  onProgress(10+32*++completed/requestedDatasets.length,'Loaded '+completed+' of '+requestedDatasets.length+' datasets',false);
  const speciesLabel=source.species[0].toUpperCase()+source.species.slice(1);
  const label=speciesCounts.get(source.species)>1?speciesLabel+' · '+source.study:id.startsWith('ottenheimer_')||spatialId(id)||experimentalId(id)?source.label:speciesLabel;
  return {id,species:source.species,label,prefix:multipleStudies?label:source.species,d,lookup};
 }));
 if(!isCurrent())return null;
 await onProgress(45,'Aligning shared genes');if(!isCurrent())return null;
 const genes=parts[0].d.genes.filter(g=>parts.every(p=>(p.lookup.get(g.toUpperCase())??-1)>=0));
 if(!genes.length)throw Error('The selected datasets have no unambiguous shared gene symbols.');
 const cells=[],totals=[],totalCells=parts.reduce((n,p)=>n+p.d.cells.length,0);
 for(const p of parts){
  if(!isCurrent())return null;
  p.offset=cells.length;
  for(let i=0;i<p.d.cells.length;i++){
   const c=p.d.cells[i];
   const copy={...c,study:c.study||datasetSources[p.id].study,sourceDataset:p.id,sourceSpecies:p.species,sourcePrefix:p.prefix,originalCluster:c.cluster,id:p.id+': '+c.id,cluster:p.prefix+' · '+c.cluster,sample:c.sample==null||String(c.sample).trim()===''?null:p.prefix+' · '+c.sample};
   sourceCellByCopy.set(copy,c);cells.push(copy);
   totals.push(p.d.totals?.[i]??null);
  }
  await onProgress(46+19*cells.length/totalCells,'Combining cell annotations');if(!isCurrent())return null;
 }
 return rememberCombined(key,validateDataset({species:'harmonized',displayLabel:'Compare',genes,cells,totals,parts,encoding:'combined',units:parts.some(p=>experimentalId(p.id))?'Shared measured symbols only · experimental candidate pallidal cells, not validated VP; source normalization and orthology may differ':parts.some(p=>spatialId(p.id))?'Shared measured symbols only · targeted imaging vs sequencing; normalization and detection sensitivity differ':parts.some(p=>datasetSources[p.id].study!=='Yang/Fang')?'log1p(CP10K) · study-specific gene denominators; shared symbols are not verified orthology':'log1p(CP10K) · shared symbols, not verified orthology',embedding:'Separate source-study UMAPs'}));
}
// Cache source vectors independently of the current species combination.
const sourceGeneCache=new Map();
async function decodeGene(d,idx,id=d.sourceDataset){
 if(!Number.isInteger(idx)||idx<0||idx>=d.genes.length)throw Error('Gene not found');
 const key=JSON.stringify([id,d.sourceManifestSHA256,idx]);
 return cachedGene(sourceGeneCache,key,()=>readSourceGene(d,idx,id));
}
const packedExpression=new WeakMap();
async function readSourceGene(d,idx,id){
 if(rawPackedId(id)){
  let promise=packedExpression.get(d);
  if(!promise){promise=(async()=>{const raw=await binary('expression.bin.gz',id);const buf=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();if(buf.byteLength!==2*d.genes.length*d.cells.length)throw Error('Invalid packed count data');const view=new DataView(buf),totals=new Float64Array(d.cells.length);for(let k=0;k<buf.byteLength/2;k++)totals[k%d.cells.length]+=view.getUint16(k*2,true);if(totals.some((x,i)=>x!==d.totals[i]))throw Error('Packed counts disagree with totals');return view})();packedExpression.set(d,promise);promise.catch(()=>packedExpression.delete(d));}
  const view=await promise;return Float64Array.from(d.totals,(total,i)=>Math.log1p(view.getUint16(2*(idx*d.cells.length+i),true)*10000/total));
 }
 if(id===pogonaId){
  let promise=packedExpression.get(d);if(!promise){promise=(async()=>{const raw=await binary('expression.bin.gz',id);const buf=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();if(buf.byteLength!==4*d.genes.length*d.cells.length)throw Error('Invalid Pogona packed data');const a=new Float32Array(buf);if(a.some(x=>!Number.isFinite(x)||x<0))throw Error('Invalid Pogona expression');return a})();packedExpression.set(d,promise);promise.catch(()=>packedExpression.delete(d));}
  const a=await promise;return Float64Array.from(a.subarray(idx*d.cells.length,(idx+1)*d.cells.length));
 }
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
const sharedAnnotationCache=new WeakMap();
const useSharedClasses=()=>$('annotationScheme').value==='shared';
function getAnnotationInfo(c,d=data){
 const original=sourceCellByCopy.get(c)||c;let info=sharedAnnotationCache.get(original);
 if(!info){info=VPVizCellClasses.classify(original,c.sourceDataset||d.sourceDataset);sharedAnnotationCache.set(original,info)}
 return info;
}
function getAnnotationGroup(c,d=data){
 if(!useSharedClasses())return c.cluster;
 const label=getAnnotationInfo(c,d).label;
 return d.species==='harmonized'?(c.sourcePrefix||d.parts.find(p=>p.id===c.sourceDataset).prefix)+' · '+label:label;
}
const annotationSelection=(c,d=data)=>useSharedClasses()?getAnnotationInfo(c,d).id:c.cluster;
function orderedAnnotationGroups(groups){
 if(!useSharedClasses())return groups.sort();
 const order=new Map(VPVizCellClasses.catalog.map(c=>[c.label,c.order]));
 return groups.sort((a,b)=>(order.get(a.split(' · ').at(-1))??999)-(order.get(b.split(' · ').at(-1))??999)||a.localeCompare(b));
}
function annotationSummary(row){if(hasExperimental(data))row={...row,experimental_context:'Includes candidate pallidal cells; not validated VP'};return useSharedClasses()?{...row,status:row.status||'',annotation_scheme:'shared-'+VPVizCellClasses.version}:{...row,annotation_scheme:'original'}}
function populationClass(c,d=data){
 if(!useSharedClasses())return majorCellClass(c);
 const id=getAnnotationInfo(c,d).id;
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
 const map=new Map();
 for(const c of data.cells){
  const source=c.sourceDataset||data.sourceDataset,info=getAnnotationInfo(c,data),original=c.originalCluster||c.cluster;
  const reference=info.sourceLabel||c.cluster_name||c.original_cluster||original,key=JSON.stringify([source,original,reference,info.id]);
  if(!map.has(key))map.set(key,{source_dataset:source,anatomical_confidence:confidence(source),original_cluster:original,reference_cluster:reference,shared_class:info.label,mapping_basis:info.basis,nuclei:0,annotation_scheme:'shared-'+VPVizCellClasses.version});
  map.get(key).nuclei++;
 }
 const rows=[...map.values()],keys=Object.keys(rows[0]),quote=x=>'"'+String(x??'').replace(/"/g,'""')+'"';
 const csv=[keys.map(quote).join(','),...rows.map(r=>keys.map(k=>quote(r[k])).join(','))].join('\n');
 const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})),a=document.createElement('a');a.href=url;a.download='VPViz-cell-class-map.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function updateClusterOptions(d){
 const major=$('majorClass').value,cells=d.cells.filter(c=>!major||populationClass(c,d)===major);
 const label=document.querySelector('label[for="cluster"]');label.textContent=useSharedClasses()?'Cell class (optional)':'Original cluster (optional)';
 if(useSharedClasses()){
  const present=new Set(cells.map(c=>getAnnotationInfo(c,d).id));
  $('cluster').innerHTML='<option value="">All</option>'+VPVizCellClasses.catalog.filter(c=>present.has(c.id)).map(c=>'<option value="'+esc(c.id)+'">'+esc(c.label)+'</option>').join('');
 }else{
  const labels=[...new Set(cells.map(c=>c.cluster))].sort();
  $('cluster').innerHTML='<option value="">All</option>'+labels.map(g=>'<option>'+esc(g)+'</option>').join('');
 }
 $('sharedClassNote').hidden=!useSharedClasses();
}
const localSliceFilters=new Map();
function sliceDatasetKey(d){return d.species==='harmonized'?'compare:'+d.parts.map(p=>p.id).sort().join(','):d.sourceDataset}
function captureSlice(d){
 const state=Object.fromEntries(['majorClass','cluster','sex','sample','positive','negative'].map(id=>[id,$(id).value]));
 if(d){const key=sliceDatasetKey(d),old=localSliceFilters.get(key)||{};localSliceFilters.set(key,{sample:state.sample,cluster:useSharedClasses()?old.cluster:state.cluster});}
 return {...state,shared:useSharedClasses()};
}
let pendingSlice=null,sharedStartup=null;
let crossMode='expression';
const compositionOptions={denominator:'all',cellClass:'neurons'};
const compositionActive=()=>tab==='Cross-species'&&crossMode==='composition';
const compositionNeurons=new Set(['gaba','glut','chol','gaba_glut','other_transmitter','immature']);
const crossViewOptions={scope:'genome',population:'whole',normalization:'background',depth:'1000',panelDepth:'20',plotNormalization:'observed',plotDepth:'1000',plotPanelDepth:'20',plotCompare:'yes',custom:'Insr,Glp1r,Drd2',assay:'seq',metric:'detection',minSpecies:'4',floor:'0',cutoff:'0.7',direction:'positive',top:'10'};
function restoreSlice(d,state){
 const skipped=[],local=localSliceFilters.get(sliceDatasetKey(d))||{};
 function select(id,value,label){const el=$(id);if(value&&Array.from(el.options).some(o=>o.value===value))el.value=value;else{el.value='';if(value)skipped.push(label)}}
 updatePopulationOptions(d);select('majorClass',state.majorClass,'population');updateClusterOptions(d);
 select('cluster',state.shared?state.cluster:local.cluster,'cell class / cluster');
 for(const field of ['sex','sample']){
  const options=[...new Set(d.cells.map(c=>String(c[field]??'')).filter(Boolean))].sort();
  $(field).innerHTML='<option value="">All</option>'+options.map(v=>'<option>'+esc(v)+'</option>').join('');
  select(field,field==='sample'?local.sample:state.sex,field);
 }
 if(state.sample&&!local.sample)skipped.push('sample / animal');
 if(!state.shared&&state.cluster&&!local.cluster)skipped.push('original cluster');
 for(const field of ['positive','negative']){
  const requested=state[field].split(',').map(x=>x.trim()).filter(Boolean),valid=requested.map(resolve).filter(Boolean);
  $(field).value=valid.join(', ');if(valid.length!==requested.length)skipped.push('unavailable '+(field==='positive'?'required':'excluded')+' gene');
 }
 const note=$('sliceTransferNote');note.textContent=skipped.length?'Not carried over: '+[...new Set(skipped)].join(', ')+'. Review your slice.':'';
}
async function load(paintProgress=false){const slice=data?captureSlice(data):(pendingSlice||captureSlice(null));pendingSlice=slice;$('datasetWarning').hidden=true;$('comparisonInfo').hidden=true;subsetUMAP.clear();const seq=++loadEpoch;++epoch;data=null;cache=new Map();lastSlice=null;lastGenomeResult=null;out.innerHTML='';status.removeAttribute('title');status.removeAttribute('aria-description');status.textContent='Downloading nucleus annotations…';if($('selectionSummary'))$('selectionSummary').textContent='Loading dataset…';try{const progress=(pct,stage,paint=true)=>updateStudyProgress(seq,pct,stage,paint);await progress(5,'Preparing dataset selection');if(seq!==loadEpoch)return;const combined=$('species').value==='harmonized';if(!combined)await progress(manifestCache.has(selectedDataset())?65:10,manifestCache.has(selectedDataset())?'Reusing loaded dataset':'Downloading dataset annotations',false);const d=combined?await loadCombined(progress,()=>seq===loadEpoch):await manifest(selectedDataset());if(seq!==loadEpoch)return;await progress(70,'Preparing annotations');if(seq!==loadEpoch)return;validateDataset(d);data=d;lastSlice=datasetSlices.get(d)||null;syncDatasetNote(d);status.textContent='Preparing '+d.cells.length.toLocaleString()+' nuclei…';suggestGenes($('gene').value);if(sharedStartup)localSliceFilters.set(sliceDatasetKey(d),{sample:slice.sample,cluster:slice.cluster});restoreSlice(d,slice);pendingSlice=null;if(!sharedStartup){if(tab!=='UMAP'){$('overlayGenes').value='';if(tab!=='Spatial'&&tab!=='Cross-species'&&!resolvePlot($('gene').value))$('gene').value=d.genes[0];}}else if(!resolvePlot($('gene').value)&&tab!=='UMAP'&&tab!=='Find markers'&&tab!=='Dot plot'&&tab!=='Spatial'&&tab!=='Cross-species'&&!compositionActive()){status.textContent='Shared gene is unavailable in the selected datasets.';sharedStartup=null;return;}const comparisonGenes=[...new Set($('second').value.split(',').map(x=>x.trim()).filter(Boolean).map(x=>resolvePlot(x)||x))];$('second').value=(comparisonGenes.length?comparisonGenes:[d.genes[Math.min(1,d.genes.length-1)]]).join(', ');syncFilterSliders();if($('panel').value)applyPanel();else if(hasSpatial(d)&&!sharedStartup){const requested=$('multi').value.split(',').map(x=>x.trim()).filter(Boolean),valid=requested.map(g=>resolvePlot(g)).filter(Boolean);if(valid.length!==requested.length){$('multi').value=valid.join(',')||d.genes[0];$('panelStatus').textContent='Unavailable in selected datasets: '+requested.filter(g=>!resolvePlot(g)).join(', ')}}sharedStartup=null;await progress(80,'Applying selection');if(seq!==loadEpoch)return;await render(progress)}catch(e){if(seq===loadEpoch)loadFailure(e)}finally{if(seq===loadEpoch)clearStudyProgress()}}
async function binary(path,id=data?.sourceDataset||selectedDataset()){const r=await fetchData(dataURL(id,path));return r.arrayBuffer()}
// Keep completed vectors bounded by both gene count and memory. Concurrent
// callers share pending work, but failures are never retained in the cache.
const pendingGenes=new WeakMap(),geneCacheBytes=64*1024*1024;
async function cachedGene(store,g,loader){
 if(store.has(g)){const a=store.get(g);store.delete(g);store.set(g,a);return a}
 let pending=pendingGenes.get(store);if(!pending){pending=new Map();pendingGenes.set(store,pending)}
 if(pending.has(g))return pending.get(g);
 const job=Promise.resolve().then(loader).then(a=>{
  // Source vectors can have different lengths. Account for their actual bytes,
  // rather than estimating the budget from the incoming vector's length.
  if(a.byteLength<=geneCacheBytes){
   let bytes=a.byteLength;for(const v of store.values())bytes+=v.byteLength;
   while(store.size&&(store.size>=50||bytes>geneCacheBytes)){const oldest=store.keys().next().value;bytes-=store.get(oldest).byteLength;store.delete(oldest)}
   store.set(g,a);
  }
  return a;
 }).finally(()=>pending.delete(g));
 pending.set(g,job);return job;
}
async function values(g){
 if(!g)throw Error('Gene not found');
 const d=data,store=cache;
 // A single source already has its own cache; do not retain a duplicate entry.
 if(d.encoding==='u16-gzip'||d.encoding==='f32-packed-gzip'||d.encoding==='u16-packed-gzip')return decodeGene(d,geneIndex(d).exact.get(g));
 return cachedGene(store,g,async()=>{
  const idx=geneIndex(d).exact.get(g);
  if(idx===undefined)throw Error('Gene not found');
  if(d.encoding==='combined'){
   const a=new Float64Array(d.cells.length),vectors=await Promise.all(d.parts.map(p=>decodeGene(p.d,p.lookup.get(g.toUpperCase()),p.id)));
   d.parts.forEach((p,i)=>a.set(vectors[i],p.offset));return a;
  }
  const v=await json('genes/'+idx+'.json',d.sourceDataset);
  if(!Array.isArray(v.i)||!Array.isArray(v.v)||v.i.length!==v.v.length||new Set(v.i).size!==v.i.length)throw Error('Invalid gene data');
  const a=new Float64Array(d.cells.length);
  v.i.forEach((i,j)=>{if(!Number.isInteger(i)||i<0||i>=a.length||!Number.isFinite(v.v[j]))throw Error('Invalid gene entry');a[i]=v.v[j]});return a;
 });
}
// Missing assays are deliberately NaN, never zero; only plot-specific paths consume these vectors.
async function plotValues(g){
 if(!g)throw Error('Gene not measured in any selected dataset');
 const d=data,shared=resolve(g);
 if(shared)return values(shared);
 if(!d.parts)throw Error('Gene not measured: '+g);
 return cachedGene(cache,'plot:'+g.toUpperCase(),async()=>{
  const a=new Float64Array(d.cells.length);a.fill(NaN);
  await Promise.all(d.parts.map(async p=>{const j=p.lookup.get(g.toUpperCase());if(j>=0)a.set(await decodeGene(p.d,j,p.id),p.offset)}));
  return a;
 });
}
// Both slice indices and decoded vectors are immutable. Weak keys prevent
// summaries from pinning discarded selections or evicted expression vectors.
const summaryCache=new WeakMap();
function summaryCounts(ids,v){
 let byVector=summaryCache.get(ids);if(!byVector){byVector=new WeakMap();summaryCache.set(ids,byVector)}
 let result=byVector.get(v);if(result)return result;
 let sum=0,pos=0;for(const i of ids){const x=v[i];sum+=x;pos+=x>0}
 result={summary:{n:ids.length,mean:sum/ids.length,pct:100*pos/ids.length},detected:pos};byVector.set(v,result);return result;
}
function summarize(ids,v){return summaryCounts(ids,v).summary}
// Start a small, ordered window of independent gene jobs. Results are
// consumed in input order; stale/error paths never leave unhandled rejections.
const geneWindow=sourceCount=>Math.max(2,Math.min(4,Math.floor(16/Math.max(1,sourceCount))));
async function* orderedPrefetch(items,width,work,isCurrent=()=>true){
 const pending=new Map();let next=0;
 function fill(){while(isCurrent()&&next<items.length&&pending.size<width){const i=next++;pending.set(i,Promise.resolve().then(()=>work(items[i],i)).then(value=>({ok:true,value}),error=>({ok:false,error})))}}
 fill();
 for(let i=0;i<items.length&&isCurrent();i++){
  const job=pending.get(i);if(!job)return;
  const result=await job;pending.delete(i);if(!isCurrent())return;
  if(!result.ok)throw result.error;
  fill();yield [items[i],result.value];
 }
}
function canvas(title,details=''){const box=document.createElement('div'),h=document.createElement('h3');h.className='plot-title';h.textContent=title;if(details){h.title=details;h.tabIndex=0;h.setAttribute('aria-description',details);h.classList.add('has-details')}box.append(h);const c=document.createElement('canvas');c.width=700;c.height=500;box.append(c);out.append(box);return c}
function hideClusterTooltips(except=null){out.querySelectorAll('.cluster-tooltip').forEach(t=>{if(t!==except)t.hidden=true})}
document.addEventListener('scroll',()=>hideClusterTooltips(),true);
window.addEventListener('resize',()=>hideClusterTooltips());
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideClusterTooltips()});
// Export the plot bitmap and its actual display metadata, not the surrounding UI.
function exportPlotPNG(c,metadata){
 const dark=$('dark').checked,bg=dark?'#151515':'#ffffff',fg=dark?'#f1f1f1':'#202020';
 const title=metadata.title,subtitle=metadata.subtitle+(hasExperimental(data)?' · Includes experimental candidate pallidal cells (not validated VP)':''),entries=metadata.entries||[],pad=18,width=Math.max(740,c.width+pad*2);
 const copy=document.createElement('canvas'),k=copy.getContext('2d');
 k.font='13px sans-serif';
 const rows=[];let row=[],used=0;
 for(const item of entries){const w=Math.min(width-2*pad,k.measureText(item.label).width+32);if(row.length&&used+w>width-2*pad){rows.push(row);row=[];used=0}row.push({...item,w});used+=w}if(row.length)rows.push(row);
 // Keep long metadata legible, wrapping rather than clipping.
 function wrap(str,max){const lines=[];let line='';for(const word of str.split(/\s+/)){if(line&&k.measureText(line+' '+word).width>max){lines.push(line);line=word}else line+=(line?' ':'')+word}if(line)lines.push(line);return lines}
 k.font='bold 19px sans-serif';const titleLines=wrap(title,width-pad*2);
 k.font='12px sans-serif';const subLines=wrap(subtitle,width-pad*2);
 const header=pad+titleLines.length*24+subLines.length*17+8,legendHeight=rows.length*22+(metadata.range?64:0);
 copy.width=width;copy.height=header+c.height+legendHeight+pad;
 k.fillStyle=bg;k.fillRect(0,0,copy.width,copy.height);k.fillStyle=fg;k.textBaseline='top';
 k.font='bold 19px sans-serif';titleLines.forEach((line,i)=>k.fillText(line,pad,pad+i*24));
 k.font='12px sans-serif';subLines.forEach((line,i)=>k.fillText(line,pad,pad+titleLines.length*24+i*17));
 k.drawImage(c,Math.round((width-c.width)/2),header);
 let yy=header+c.height+8;k.font='13px sans-serif';
 for(const row of rows){let xx=pad;for(const item of row){k.fillStyle=item.color;k.fillRect(xx,yy+3,11,11);k.fillStyle=fg;k.fillText(item.label,xx+17,yy,item.w-22);xx+=item.w}yy+=22}
 if(metadata.range){const {low,high}=metadata.range,gx=pad+100,gw=width-2*pad-100,grad=k.createLinearGradient(gx,0,gx+gw,0);for(let j=0;j<=16;j++)grad.addColorStop(j/16,color(j/16,0,1));k.fillStyle=fg;k.fillText('Expression',pad,yy);k.fillStyle=grad;k.fillRect(gx,yy+2,gw,11);k.fillStyle=fg;k.fillText(low.toFixed(2),gx,yy+18);k.textAlign='right';k.fillText(high.toFixed(2),gx+gw,yy+18);k.textAlign='left';k.font='11px sans-serif';k.fillText(metadata.units||'log1p(CP10K)',gx,yy+35)}
 const now=new Date(),date=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
 const slug=x=>String(x).replace(/[^a-zA-Z0-9._-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,100);
 const link=document.createElement('a');link.download=['VPViz',slug(metadata.source),slug(metadata.kind),date].join('_')+'.png';link.href=copy.toDataURL('image/png');link.click();
}
// Index unzoomed bitmap coordinates once per plot. Inverse-transform the
// hover radius to search only nearby buckets, preserving draw-order ties.
function scatterHitIndex(points){
 const step=16,grid=new Map(),key=(x,y)=>x+','+y;
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
 points.forEach((p,order)=>{
  const x=Math.floor(p.bx/step),y=Math.floor(p.by/step),k=key(x,y);
  if(!grid.has(k))grid.set(k,[]);
  grid.get(k).push({p,order});
  minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
 });
 return function nearest(a,b,scaleX,scaleY,zoom,dx,dy,width,height){
  if(!(scaleX>0&&scaleY>0&&zoom>0))return null;
  const cx=(a-1.25-20-dx)/zoom,cy=(480+dy+1.25-b)/zoom;
  const rx=10/(scaleX*zoom)+1e-9,ry=10/(scaleY*zoom)+1e-9;
  const x0=Math.max(minX,Math.floor((cx-rx)/step)),x1=Math.min(maxX,Math.floor((cx+rx)/step));
  const y0=Math.max(minY,Math.floor((cy-ry)/step)),y1=Math.min(maxY,Math.floor((cy+ry)/step));
  let best=null,dist=100,last=-1;
  for(let gx=x0;gx<=x1;gx++)for(let gy=y0;gy<=y1;gy++){
   const bucket=grid.get(key(gx,gy));if(!bucket)continue;
   for(const {p,order} of bucket){
    const x=20+p.bx*zoom+dx,y=480-p.by*zoom+dy;
    if(x<0||x>=width||y<0||y>=height)continue;
    const q=((x+1.25-a)*scaleX)**2+((y+1.25-b)*scaleY)**2;
    if(q<dist||(q===dist&&order>last)){dist=q;best=p;last=order}
   }
  }
  return best;
 };
}
function scatter(c,ids,x,y,color){
 const ctx=c.getContext('2d'),d=data,shared=useSharedClasses(),points=ids.map(i=>({i,x:x(i),y:y(i),color:color(i)}));
 let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
 for(const p of points){xmin=Math.min(xmin,p.x);xmax=Math.max(xmax,p.x);ymin=Math.min(ymin,p.y);ymax=Math.max(ymax,p.y)}
 const sx=xmax-xmin||1,sy=ymax-ymin||1;
 let zoom=1,dx=0,dy=0,drag=null,frame=0;
 for(const p of points){p.bx=660*(p.x-xmin)/sx;p.by=460*(p.y-ymin)/sy}
 let nearest=null;
 const px=p=>20+p.bx*zoom+dx,py=p=>480-p.by*zoom+dy;
 function draw(){ctx.clearRect(0,0,c.width,c.height);let lastColor;for(const p of points){const a=px(p),b=py(p);if(a<0||a>c.width||b<0||b>c.height)continue;if(p.color!==lastColor){ctx.fillStyle=p.color;lastColor=p.color}ctx.fillRect(a,b,2.5,2.5)}}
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
  hideClusterTooltips(tooltip);const cell=d.cells[point.i],info=shared?getAnnotationInfo(cell,d):null,label=shared?info.label+'\nOriginal: '+cell.cluster:cell.cluster;if(tooltip.textContent!==label)tooltip.textContent=label;tooltip.hidden=false;
  const gap=12,pad=8,viewWidth=document.documentElement.clientWidth,viewHeight=document.documentElement.clientHeight;
  tooltip.style.maxWidth=Math.min(360,Math.max(0,viewWidth-2*pad))+'px';
  const w=tooltip.offsetWidth,h=tooltip.offsetHeight;
  let left=e.clientX+gap,top=e.clientY+gap;
  if(left+w>viewWidth-pad)left=e.clientX-w-gap;
  if(top+h>viewHeight-pad)top=e.clientY-h-gap;
  tooltip.style.left=Math.max(pad,Math.min(left,viewWidth-w-pad))+'px';
  tooltip.style.top=Math.max(pad,Math.min(top,viewHeight-h-pad))+'px';
 }
 const tools=document.createElement('div');tools.className='plot-tools plot-header-tools';
 const reset=()=>{hideTooltip();zoom=1;dx=dy=0;redraw()};
 c.addEventListener('dblclick',reset);c.tabIndex=0;c.setAttribute('aria-label','UMAP plot. Scroll to zoom, drag to pan, double-click or press Home to reset.');c.addEventListener('keydown',e=>{if(e.key==='Home'){e.preventDefault();reset()}});
 const save=document.createElement('button');save.textContent='PNG';save.onclick=()=>{
  draw();const source=d.cells[ids[0]]?.sourceDataset||d.sourceDataset||d.species,sourceLabel=datasetSources[source]?.label||source,heading=c.parentElement.querySelector('.plot-title, h3');
  const supplied=c.vpvizExport?.(),title=heading?.textContent||supplied?.kind||'Plot';
  const entries=new Map();if(!supplied){for(const p of points){const label=shared?getAnnotationInfo(d.cells[p.i],d).label:d.cells[p.i].originalCluster||d.cells[p.i].cluster;entries.set(label,p.color)}}
  const filters=['majorClass','cluster','sex','sample','positive','negative'].map(key=>{const el=$(key);return el?.value?key+': '+(el.selectedOptions?.[0]?.textContent||el.value):''}).filter(Boolean);
  exportPlotPNG(c,{source,kind:supplied?.kind||(shared?'shared-cell-classes':'original-clusters'),title:sourceLabel+' | '+title,subtitle:ids.length.toLocaleString()+' nuclei | '+(zoom!==1||dx!==0||dy!==0?'Current zoom/pan | ':'')+(filters.join(' | ')||'All selected nuclei'),entries:supplied?.entries||[...entries].map(([label,color])=>({label,color})),range:supplied?.range,units:supplied?.units});
 };
 save.title='Download PNG';save.setAttribute('aria-label','Download plot PNG');tools.append(save);const heading=c.parentElement.querySelector('.plot-title');if(heading){const header=document.createElement('div');header.className='plot-header';heading.before(header);header.append(heading,tools)}else{c.before(tools)}
 c.style.cursor='grab';c.style.touchAction='none';
 c.addEventListener('wheel',e=>{e.preventDefault();hideTooltip();const [a,b]=coords(e),next=Math.max(1,Math.min(30,zoom*Math.exp(-e.deltaY*.0015))),ratio=next/zoom;dx=a-20-(a-20-dx)*ratio;dy=b-480-(b-480-dy)*ratio;zoom=next;redraw()},{passive:false});
 c.onpointerdown=e=>{if(e.button!==0)return;hideTooltip();drag=coords(e);c.setPointerCapture(e.pointerId);c.style.cursor='grabbing'};
 c.onpointerup=c.onpointercancel=()=>{hideTooltip();drag=null;c.style.cursor='grab'};
 c.onpointerleave=hideTooltip;
 c.onpointermove=e=>{
  const r=bitmapRect(),[a,b]=coords(e,r);
  if(drag){hideTooltip();dx+=a-drag[0];dy+=b-drag[1];drag=[a,b];redraw();return}
  if(a<0||a>c.width||b<0||b>c.height){hideTooltip();return}
  if(!nearest)nearest=scatterHitIndex(points);
  const best=nearest(a,b,r.width/c.width,r.height/c.height,zoom,dx,dy,c.width,c.height);
  if(best)showTooltip(best,e);else hideTooltip();
 };
 draw();
 return nextColor=>{for(const p of points)p.color=nextColor(p.i);redraw()};
}
function color(v,lo,hi){const q=Math.max(0,Math.min(1,(v-lo)/(hi-lo||1)));return 'hsl('+(250-230*q)+' 75% '+(30+25*q)+'%)'}
function table(rows,displayLimit=rows.length){if(!rows.length)return;rows=rows.map(annotationSummary);const keys=Object.keys(rows[0]);out.insertAdjacentHTML('beforeend','<table><thead><tr>'+keys.map(k=>'<th>'+esc(k)+'</th>').join('')+'</tr></thead><tbody>'+rows.slice(0,displayLimit).map(o=>'<tr>'+keys.map(k=>'<td>'+esc(typeof o[k]==='number'?Number(o[k].toFixed(4)):o[k])+'</td>').join('')+'</tr>').join('')+'</tbody></table>');const b=document.createElement('button');b.textContent='Download CSV';b.onclick=()=>{const q=x=>'"'+String(x).replace(/"/g,'""')+'"',csv=[keys.map(q).join(','),...rows.map(r=>keys.map(k=>q(r[k])).join(','))].join('\n'),url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})),a=document.createElement('a');a.href=url;a.download=hasExperimental(data)?'VPViz-summary-experimental.csv':'VPViz-summary.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};out.append(b)}
const genomeCache=new WeakMap();
let lastGenomeResult=null;
const equalIndices=(a,b)=>a===b||(a.length===b.length&&a.every((x,i)=>x===b[i]));
async function genomeRows(d,selected,reference,seq){
 if(lastGenomeResult?.d===d&&equalIndices(lastGenomeResult.selected,selected)&&equalIndices(lastGenomeResult.reference,reference))return lastGenomeResult.rows;
 const manifestResponse=await fetchData(dataURL(d.sourceDataset,'discovery/index.json')),manifestBytes=await manifestResponse.arrayBuffer(),manifest=JSON.parse(new TextDecoder().decode(manifestBytes));
 if(seq!==epoch)return [];
 if(manifest.version!==1||manifest.species!==d.species||!Array.isArray(manifest.genes)||manifest.genes.length!==d.genes.length||manifest.genes.some((g,i)=>g!==d.genes[i])||!Array.isArray(manifest.clusters))throw Error('Genome-wide summary does not match the dataset');
 const counts=ids=>{const m=new Map();for(const i of ids){const c=d.cells[i].cluster;m.set(c,(m.get(c)||0)+1)}return m};
 const a=counts(selected),b=counts(reference),full=counts(d.cells.map((_,i)=>i));
 if(manifest.clusters.length!==full.size||new Set(manifest.clusters.map(c=>c.label)).size!==full.size||manifest.clusters.some(c=>c.n!==full.get(c.label)||!/^[0-9]+\.json\.gz$/.test(c.file)))throw Error('Invalid genome-wide population manifest');
 for(const m of [a,b])for(const [label,n] of m)if(n!==full.get(label))throw Error('This selection splits an original population. Genome-wide discovery requires complete original populations; use a custom list or gene panel for this selection.');
 // For an exhaustive partition, subtract the smaller complete-cluster side from
 // the validated pooled totals. The result is the same as summing every
 // original cluster, with far fewer network requests for small selections.
 let pooled=null,subtractReference=false;
 if(selected.length+reference.length===d.cells.length&&a.size+b.size>2){
  status.textContent='Loading verified whole-dataset summary…';
  try{
   pooled=await VPVizEvolution.pooledSummary({id:d.sourceDataset,source:d});
   if(pooled.discoverySHA!==await VPVizUMAP.sha256(manifestBytes))pooled=null;
  }catch(_){pooled=null;/* Older deployments can use the original cluster summaries. */}
  if(seq!==epoch)return [];
  subtractReference=a.size>b.size;
 }
 const needed=manifest.clusters.filter(c=>pooled?(subtractReference?b.has(c.label):a.has(c.label)):(a.has(c.label)||b.has(c.label))),n=d.genes.length;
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
 if(pooled){
  const smallDet=subtractReference?db:da,smallSum=subtractReference?sb:sa,otherDet=subtractReference?da:db,otherSum=subtractReference?sa:sb,otherN=subtractReference?selected.length:reference.length;
  for(let i=0;i<n;i++){
   const det=pooled.det[i]-smallDet[i],sum=pooled.sum[i]-smallSum[i];
   if(!Number.isInteger(det)||det<0||det>otherN||sum < -1e-8)throw Error('Pooled summary does not match original populations');
   otherDet[i]=det;otherSum[i]=Math.max(0,sum);
  }
 }
 const rows=d.genes.map((gene,i)=>{
  const ap=100*da[i]/selected.length,bp=100*db[i]/reference.length,am=sa[i]/selected.length,bm=sb[i]/reference.length;
  return {gene,selected_n:selected.length,reference_n:reference.length,selected_pct:ap,reference_pct:bp,difference_pp:ap-bp,selected_mean:am,reference_mean:bm,mean_difference:am-bm};
 });
 if(seq===epoch)lastGenomeResult={d,selected:selected.slice(),reference:reference.slice(),rows};
 return rows;
}
const discoveryOptions={reference:'remaining',rank:'difference_pp',minDetection:0,scope:'panel',candidates:'Drd1,Drd2,Gad2,Slc17a6',panel:''};
function syncDiscoverySidebar(){
 const genome=discoveryOptions.scope==='genome';
 $('discoveryControls').hidden=tab!=='Find markers';
 $('discovery-custom').hidden=genome;
 const note=$('discovery-scope-note');
 $('discovery-scope').options[0].textContent=hasSpatial(data)?'All measured genes':'All genes';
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
 status.removeAttribute('title');status.removeAttribute('aria-description');out.className='';
 status.textContent=(d.displayLabel||d.species)+' · '+selected.length.toLocaleString()+' '+profileUnit(d)+' selected';
 const explanation=document.createElement('p');explanation.className='discovery-caption';explanation.textContent='Descriptive gene rankings · selected vs. reference nuclei';explanation.title='Non-overlapping reference using the same sex and sample filters. These are descriptive comparisons, not statistical significance tests.';out.append(explanation);
 const genome=discoveryOptions.scope==='genome';
 if(genome&&d.species==='harmonized'){const p=document.createElement('p');p.textContent='All-gene discovery requires one dataset. Choose a species and study, or switch to candidate / panel genes.';out.append(p);return;}
 if(genome&&((!$('cluster').value&&!$('majorClass').value)||['sex','sample','positive','negative'].some(id=>$(id).value.trim()))){
  const p=document.createElement('p');p.textContent='All-gene discovery requires complete annotated cell populations. Select a cell population and clear sex, sample and detection filters, or switch to candidate / panel genes.';out.append(p);return;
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
 status.textContent=(d.displayLabel||d.species)+' · '+selected.length.toLocaleString()+' '+profileUnit(d)+' · '+shown.length+' / '+rows.length+' genes compared';status.title=d.units;status.setAttribute('aria-description',d.units);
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
let groupSamplesByExperiment=true;
function sampleCI(values){
 const n=values.length,mean=n?values.reduce((a,b)=>a+b,0)/n:null;
 if(n<2)return {n,mean,low:null,high:null};
 const critical=[0,12.706,4.303,3.182,2.776,2.571,2.447,2.365,2.306,2.262,2.228,2.201,2.179,2.160,2.145,2.131,2.120,2.110,2.101,2.093,2.086,2.080,2.074,2.069,2.064,2.060,2.056,2.052,2.048,2.045,2.042];
 const df=n-1,z=1.959964,q=critical[df]||z+(z**3+z)/(4*df)+(5*z**5+16*z**3+3*z)/(96*df**2);
 const half=q*Math.sqrt(values.reduce((s,x)=>s+(x-mean)**2,0)/(n-1)/n);
 return {n,mean,low:mean-half,high:mean+half};
}
// Approximate phylogenetic display order: rodents, New World monkeys, Old World monkeys, humans. Keep studies of the same species together.
const sampleComparisonOrder=['mouse',merfishId,zhangId,'ottenheimer_mouse','ottenheimer_rat',xeniumId,'macaque','hmba_macaque',macaqueMerscopeId,'baboon','human',humanMerscopeId];
const sampleComparisonColors={[zhangId]:'#57a9d9',[merfishId]:'#8fc4f2',mouse:'#b39df3',ottenheimer_mouse:'#8e7cf0',ottenheimer_rat:'#5e8df5',macaque:'#46c0b8',hmba_macaque:'#67d4a8',[macaqueMerscopeId]:'#83c5ba',baboon:'#f0a35c',human:'#f07bb5',[humanMerscopeId]:'#db9dca',[xeniumId]:'#e4bb55'};
const datasetAuthors={mouse:'Yang',[merfishId]:'Allen',[zhangId]:'Zhang',ottenheimer_mouse:'Ottenheimer',ottenheimer_rat:'Ottenheimer',macaque:'Yang',hmba_macaque:'Johansen',[macaqueMerscopeId]:'Allen / HMBA',baboon:'Yang',human:'Johansen',[humanMerscopeId]:'Allen / HMBA',[xeniumId]:'Dan / Turner'};
const datasetSpeciesLabel=id=>{const sp=datasetSources[id].species;return id===pogonaId?'Bearded dragon':sp[0].toUpperCase()+sp.slice(1)};
const sampleComparisonLabels=Object.fromEntries(Object.keys(datasetAuthors).map(id=>[id,datasetSpeciesLabel(id)+' · '+datasetAuthors[id]+(experimentalId(id)?' · candidate pallidal (Unverified VP)':'')]));
// Only the loaded, selected tiles participate, never every dataset in an enabled study.
// A slice is replaced, never mutated, on a filter change. Partition it once
// for all per-source plots; avoid scanning the whole slice for every study.
const sourcePartitionCache=new WeakMap();
function selectedBySource(d,ids){
 const cached=sourcePartitionCache.get(ids);if(cached?.d===d)return cached.by;
 const by=new Map(d.parts?.map(p=>[p.id,[]])||[[d.sourceDataset,[]]]);
 if(d.parts){for(const i of ids){const group=by.get(d.cells[i].sourceDataset);if(group)group.push(i)}}else by.set(d.sourceDataset,ids);
 sourcePartitionCache.set(ids,{d,by});return by;
}
function detectionMasks(d,ids,vectors){
 const masks=new Uint8Array(d.cells.length);
 for(const i of ids){let m=0;for(let j=0;j<vectors.length;j++)if(vectors[j][i]>0)m|=1<<j;masks[i]=m}
 return masks;
}
function crossSelectedDatasets(d){
 const loaded=new Set(d.parts?d.parts.map(p=>p.id):[d.sourceDataset]);
 return sampleComparisonOrder.filter(id=>loaded.has(id)&&activeDatasets.has(id)&&sourceDatasets.includes(id));
}
async function sampleComparison(panel,d,ids,g,v,seq){
 const note=document.createElement('p');note.textContent='Loading experiments…';panel.append(note);
 const available=new Set(crossSelectedDatasets(d));
 const partitions=selectedBySource(d,ids),results=await Promise.all(sampleComparisonOrder.filter(id=>available.has(id)).map(async id=>{
  try{
   const part=d.parts?.find(p=>p.id===id),current=d.sourceDataset===id;
   let source,indices,vector;
   if(part||current){source=part?part.d:d;indices=part?(partitions.get(id)||[]).map(i=>i-part.offset):ids;vector=part?v.subarray(part.offset,part.offset+source.cells.length):v;}
   else return {id,reason:'Dataset not selected'};
   if(!geneMeasured(d,id,g))return {id,reason:'Not measured',samples:[]};
   const groups=new Map();for(const i of indices){const label=String(source.cells[i].sample??'').trim();if(!label)continue;const key=id==='ottenheimer_rat'?'Pooled rat sample':label;const row=groups.get(key)||{n:0,detected:0};row.n++;row.detected+=Number(vector[i]>0);groups.set(key,row)}
   const samples=[...groups.values()].map(r=>100*r.detected/r.n),ci=sampleCI(samples);
   return {id,samples,...ci,reason:samples.length?'':'No labeled nuclei'};
  }catch(e){return {id,reason:e.message||'Unavailable'}}
 }));
 if(seq!==epoch||!panel.isConnected)return;
 panel.replaceChildren();drawSampleComparison(panel,g,results);
}
function drawSampleComparison(panel,g,results,composition=false,units='%',subtitle=''){
 const heading=document.createElement('h3');heading.textContent=g+' · Across species'+(subtitle?' · '+subtitle:'');panel.append(heading);
 const detail=document.createElement('small');detail.textContent='● Samples · ◆ Mean';detail.title=composition?'Small circles: labeled samples with nonzero denominators; diamond: equal-weight sample mean. Pooled rat libraries count as one observation. No inferential statistics.':'Small circles: individual sample labels. Large diamond: equal-weight sample mean. Each dataset has a consistent color. No error bars: small sample counts and potentially pooled or non-independent samples. Rat technical libraries are combined into one pooled observation. Gene symbols are not verified orthology.';detail.tabIndex=0;panel.append(detail);
 const c=document.createElement('canvas');c.width=900;c.height=48+results.length*46;c.dataset.sampleComparison=JSON.stringify(results);if(composition){c.dataset.compositionClass=g;c.setAttribute('role','img');c.setAttribute('aria-label',g+' · sample proportions by dataset')}else c.dataset.gene=g;panel.append(c);
 const ctx=c.getContext('2d'),fg=getComputedStyle(document.body).color,left=135,right=850,maximum=Math.max(0,...results.flatMap(r=>r.samples||[])),limit=maximum>0?maximum*1.1:1,x=v=>left+(right-left)*v/limit;
 c.dataset.axisMax=String(limit);detail.title+=' · Axis: largest observed sample + 10% headroom (1% if all zero or unavailable).';
 if(results.some(r=>experimentalId(r.id)))detail.title+=' · Unverified VP: experimental pallidal candidates without confirmed VP anatomy.';
 c.setAttribute('role','img');c.setAttribute('aria-label',g+' · '+(composition?'sample proportions':'sample detection')+' by dataset: '+results.map(r=>sampleComparisonLabels[r.id]).join('; '));
 ctx.font='13px sans-serif';ctx.fillStyle=fg;ctx.textAlign='center';for(let j=0;j<=4;j++)ctx.fillText(Number((limit*j/4).toPrecision(3))+units,x(limit*j/4),18);
 for(const [j,r] of results.entries()){
  const y=42+j*46,rowColor=sampleComparisonColors[r.id]||'#a99af2';ctx.fillStyle=rowColor;ctx.textAlign='left';ctx.font='13px sans-serif';ctx.fillText(datasetSpeciesLabel(r.id),5,y-1,125);ctx.globalAlpha=.8;ctx.font='10px sans-serif';ctx.fillText(datasetAuthors[r.id],5,y+12,125);if(experimentalId(r.id)){ctx.globalAlpha=.68;ctx.fillStyle=fg;ctx.font='9px sans-serif';ctx.fillText('Unverified VP',5,y+24,125)}ctx.globalAlpha=1;ctx.font='13px sans-serif';ctx.fillStyle=fg;
  if(!r.samples?.length){ctx.fillText(r.reason||'Unavailable',left,y+4,right-left);continue}
  ctx.fillStyle=rowColor;for(const [k,p] of r.samples.entries()){ctx.globalAlpha=.8;ctx.beginPath();ctx.arc(x(p),y+(k-(r.samples.length-1)/2)*Math.min(5,20/Math.max(1,r.samples.length-1)),4,0,2*Math.PI);ctx.fill()}ctx.globalAlpha=1;const mx=x(r.mean),size=8;ctx.beginPath();ctx.moveTo(mx,y-size);ctx.lineTo(mx+size,y);ctx.lineTo(mx,y+size);ctx.lineTo(mx-size,y);ctx.closePath();ctx.fillStyle=rowColor;ctx.fill();ctx.strokeStyle=fg;ctx.lineWidth=1;ctx.stroke();ctx.fillStyle=fg;ctx.fillText('n='+r.n,right+4,y+4);
 }
}
// A panel displays each requested gene independently; a missing assay feature is
// never converted to a zero. Slice indices refer to the same selected cells as
// the single-gene comparison, and rat technical libraries stay pooled.

// Cell composition always uses shared annotations, even if the original-cluster view is active.
function compositionCounts(d,ids){
 const classes=VPVizCellClasses.catalog,empty=()=>({total:0,neurons:0,counts:Object.fromEntries(classes.map(c=>[c.id,0]))});
 const rows=crossSelectedDatasets(d).map(id=>({id,samplingScope:compositionSamplingScope(id),compositionComparable:!inhibitorySelectionId(id),...empty(),samples:new Map(),unlabeled:0,part:d.parts?.find(p=>p.id===id)})),by=new Map(rows.map(r=>[r.id,r]));
 const add=(r,id)=>{r.total++;r.counts[id]++;if(compositionNeurons.has(id))r.neurons++};
 for(const i of ids){
  const c=d.cells[i],r=by.get(c.sourceDataset||d.sourceDataset);if(!r)continue;
  const id=getAnnotationInfo(c,d).id;add(r,id);
  const original=r.part?r.part.d.cells[i-r.part.offset]:c;
  const label=String(original.sample??'').trim();if(!label){r.unlabeled++;continue}
  const sample=r.id==='ottenheimer_rat'?'Pooled rat sample':label;
  if(!r.samples.has(sample))r.samples.set(sample,empty());add(r.samples.get(sample),id);
 }
 return rows.map(({part,samples,...r})=>({...r,samples:[...samples].sort(([a],[b])=>a.localeCompare(b,undefined,{numeric:true})).map(([sample,v])=>({sample,...v}))}));
}
function compositionDenominator(r){return compositionOptions.denominator==='neurons'?r.neurons:r.total}
function compositionNumerator(r,id){return id==='neurons'?r.neurons:r.counts[id]||0}
// Display-only grouping: keep a class distinct if it reaches 1% in ANY displayed dataset.
// Unresolved is a separate annotation state, not a rare identified cell type.
function compositionChartClasses(rows,classes){
 const present=classes.filter(c=>rows.some(r=>compositionDenominator(r)>0&&r.counts[c.id]>0));
 const rare=present.filter(c=>c.id!=='unresolved'&&!rows.some(r=>compositionDenominator(r)>0&&100*r.counts[c.id]>=compositionDenominator(r)));
 const rareIds=new Set(rare.map(c=>c.id)),visible=present.filter(c=>!rareIds.has(c.id));
 if(rare.length)visible.push({id:'other_rare',label:'Other (<1% each)',color:'#687787',members:rare});
 return visible;
}
function compositionChartCount(r,c){return c.members?c.members.reduce((n,m)=>n+(r.counts[m.id]||0),0):r.counts[c.id]||0}
function renderComposition(d,ids){
 const allRows=compositionCounts(d,ids),rows=allRows.filter(r=>r.compositionComparable),excluded=allRows.filter(r=>!r.compositionComparable),neuronOnly=compositionOptions.denominator==='neurons',classes=VPVizCellClasses.catalog.filter(c=>!neuronOnly||compositionNeurons.has(c.id));
 const choices=[...(!neuronOnly?[{id:'neurons',label:'All neurons'}]:[]),...classes];
 if(!choices.some(c=>c.id===compositionOptions.cellClass))compositionOptions.cellClass='gaba';
 const select=$('compositionClass');select.replaceChildren(...choices.map(c=>new Option(c.label,c.id)));select.value=compositionOptions.cellClass;$('compositionDenominator').value=compositionOptions.denominator;
 const note=document.createElement('p');note.className='composition-note';note.textContent='Shared cell classes · '+(neuronOnly?'classified neurons only':'all selected profiles (including unresolved)')+' · respects the current slice. Proportions describe captured profiles, not unbiased tissue abundance.';if(rows.some(r=>r.id===axolotlId))note.textContent+=' Axolotl is spatially region-selected without transmitter filtering, but VP anatomy is unverified; CMPN is grouped as other transmitter neurons.';out.append(note);
 if(excluded.length){
  const section=document.createElement('section');section.className='composition-excluded';section.setAttribute('aria-label','Inhibitory-selected candidates excluded from composition');
  const heading=document.createElement('h3');heading.textContent='Excluded from tissue composition';section.append(heading);
  const reason=document.createElement('p');reason.className='composition-note';reason.textContent='These datasets were preselected for inhibitory cell identity. Their GABA percentage cannot estimate VP tissue composition. They remain available for gene and cluster analysis.';section.append(reason);
  for(const r of excluded){const row=document.createElement('div');row.className='composition-excluded-row';row.dataset.dataset=r.id;const label=document.createElement('strong');label.textContent=datasetSpeciesLabel(r.id)+' · '+datasetAuthors[r.id];const count=document.createElement('span');count.textContent=r.total.toLocaleString()+' selected profiles · GABA-enriched selection · Unverified VP';row.append(label,count);section.append(row)}
  out.append(section);
 }
 const bars=document.createElement('div');bars.className='composition-bars';bars.dataset.compositionRows=JSON.stringify(rows);out.append(bars);
 const title=document.createElement('h3');title.textContent='Region-selected cell composition';bars.append(title);
 const chartClasses=compositionChartClasses(rows,classes),legend=document.createElement('div');legend.className='composition-legend';
 for(const c of chartClasses){const span=document.createElement('span');span.dataset.cellClass=c.id;const sw=document.createElement('i');sw.style.background=c.color;span.append(sw,c.label);if(c.members)span.title='Below 1% in every displayed dataset: '+c.members.map(m=>m.label).join(', ');legend.append(span)}bars.append(legend);
 if(chartClasses.some(c=>c.members)){const hint=document.createElement('p');hint.className='composition-note';hint.textContent='Other combines classes below 1% in every displayed dataset. Unresolved is separate; individual classes remain available below and in CSV.';bars.append(hint);}
 for(const r of rows){
  const n=compositionDenominator(r),line=document.createElement('div');line.className='composition-row';line.dataset.dataset=r.id;
  const label=document.createElement('div');label.className='composition-label';const strong=document.createElement('strong');strong.textContent=sampleComparisonLabels[r.id];const small=document.createElement('small');small.textContent=n.toLocaleString()+' '+(neuronOnly?'neurons':'profiles');label.append(strong,small);line.append(label);
  const bar=document.createElement('div');bar.className='composition-bar';bar.setAttribute('role','img');bar.setAttribute('aria-label',sampleComparisonLabels[r.id]+': '+(n?chartClasses.filter(c=>compositionChartCount(r,c)).map(c=>c.label+' '+(100*compositionChartCount(r,c)/n).toFixed(1)+'%').join(', '):'No profiles in denominator'));
  if(n)for(const c of chartClasses){const count=compositionChartCount(r,c);if(!count)continue;const pct=100*count/n,seg=document.createElement('span');seg.className='composition-segment';seg.dataset.cellClass=c.id;seg.style.background=c.color;seg.style.flexBasis=pct+'%';seg.title=c.label+': '+count.toLocaleString()+' / '+n.toLocaleString()+' ('+pct.toFixed(2)+'%)';if(c.members)seg.title+='\n'+c.members.filter(m=>r.counts[m.id]).map(m=>m.label+': '+r.counts[m.id].toLocaleString()+' ('+(100*r.counts[m.id]/n).toFixed(2)+'%)').join('\n');if(pct>=12)seg.textContent=pct.toFixed(0)+'%';bar.append(seg)}
  else bar.textContent='No profiles in denominator';
  line.append(bar);bars.append(line);
 }
 if(!rows.length){const empty=document.createElement('p');empty.className='composition-note';empty.textContent='No region-selected dataset in the current selection.';bars.append(empty)}
 if(rows.length){const axis=document.createElement('div');axis.className='composition-axis';axis.innerHTML='<span></span><div><span>0%</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span></div>';bars.append(axis);}
 const panel=document.createElement('div');panel.className='composition-samples sample-right-panel';if(rows.length)out.append(panel);
 const selected=choices.find(c=>c.id===compositionOptions.cellClass),results=rows.map(r=>{const samples=r.samples.filter(s=>compositionDenominator(s)>0).map(s=>100*compositionNumerator(s,selected.id)/compositionDenominator(s));return {id:r.id,samples,...sampleCI(samples),reason:samples.length?'':'No labeled samples with denominator'}});
 if(rows.length)drawSampleComparison(panel,selected.label,results,true);
 const caution=document.createElement('p');caution.className='composition-note';caution.textContent='Dots = sample labels; diamond = equal-weight mean. Rat libraries are pooled; single-donor datasets have n=1. Unlabeled profiles contribute to pooled bars only. Sampling, assay and tissue boundaries can bias proportions.';panel.append(caution);
 const details=document.createElement('details');details.className='sample-data-details';const summary=document.createElement('summary');summary.textContent='Cell counts & sample data (excluded candidates: counts only)';details.append(summary);out.append(details);
 const exportRows=[];
 for(const r of allRows)for(const x of [{...r,sample:'',level:'dataset'},...r.samples.map(s=>({...s,level:'sample'}))])for(const c of choices){
  const n=compositionDenominator(x),count=compositionNumerator(x,c.id);exportRows.push({dataset:sampleComparisonLabels[r.id],dataset_id:r.id,anatomical_confidence:confidence(r.id),sampling_scope:r.samplingScope,included_in_composition_chart:r.compositionComparable,level:x.level,sample:x.sample,cell_class:c.label,cell_class_id:c.id,denominator:compositionOptions.denominator,selected_profiles:x.total,denominator_n:n,class_n:count,percent:r.compositionComparable&&n?100*count/n:'',annotation_scheme:'shared-'+VPVizCellClasses.version});
 }
 const selectedRows=exportRows.filter(r=>r.cell_class_id===selected.id),keys=Object.keys(exportRows[0]||{});
 const tbl=document.createElement('table');tbl.innerHTML='<thead><tr><th>Dataset</th><th>Sampling</th><th>Sample</th><th>Count</th><th>Denominator</th><th>%</th></tr></thead><tbody>'+selectedRows.map(r=>'<tr><td>'+esc(r.dataset)+'</td><td>'+esc(r.sampling_scope)+'</td><td>'+esc(r.level==='dataset'?'Pooled':r.sample)+'</td><td>'+r.class_n+'</td><td>'+r.denominator_n+'</td><td>'+(r.percent===''?(r.included_in_composition_chart?'N/A':'Excluded'):r.percent.toFixed(2))+'</td></tr>').join('')+'</tbody>';details.append(tbl);
 const download=document.createElement('button');download.textContent='Download composition CSV';download.onclick=()=>{const q=x=>'"'+String(x??'').replace(/"/g,'""')+'"',csv=[keys.map(q).join(','),...exportRows.map(r=>keys.map(k=>q(r[k])).join(','))].join('\n'),url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})),a=document.createElement('a');a.href=url;a.download='VPViz-cell-composition.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};details.append(download);
}
const foldedSourceLookups=new WeakMap(),sourceSampleCache=new WeakMap();
function foldedSourceLookup(source){
 let lookup=foldedSourceLookups.get(source);if(!lookup){lookup=new Map();source.genes.forEach((g,i)=>{const key=g.toLowerCase();lookup.set(key,lookup.has(key)?-1:i)});foldedSourceLookups.set(source,lookup)}return lookup;
}
function selectedSourceSamples(d,ids,id){
 let cached=sourceSampleCache.get(ids);if(cached?.d!==d){cached={d,by:new Map()};sourceSampleCache.set(ids,cached)}
 if(cached.by.has(id))return cached.by.get(id);
 const part=d.parts?.find(p=>p.id===id),source=part?part.d:d,groups=new Map(),lookup=foldedSourceLookup(source);
 const indices=part?(selectedBySource(d,ids).get(id)||[]).map(i=>i-part.offset):ids;
 for(const i of indices){const label=String(source.cells[i].sample??'').trim();if(!label)continue;const sample=id==='ottenheimer_rat'?'Pooled rat sample':label;if(!groups.has(sample))groups.set(sample,[]);groups.get(sample).push(i)}
 const result={id,source,groups,lookup,selected:indices,species:datasetSources[id].species};cached.by.set(id,result);return result;
}
// Individual sample plots preserve the current slice; their normalization
// controls are separate from the explorer's optional whole-dataset analysis.
function crossPlotControls(){
 const box=document.createElement('div');box.className='cross-discovery-controls';
 const label=document.createElement('label');label.textContent='Gene plot normalization';
 const mode=document.createElement('select');mode.id='cross-plotNormalization';mode.append(...[['Observed detection','observed'],['Background-adjusted','background'],['Transcriptome depth matching','depth'],['Shared-panel depth matching','panelDepth']].map(([n,v])=>new Option(n,v)));mode.value=crossViewOptions.plotNormalization;
 if(!mode.value)mode.value='observed';label.append(mode);box.append(label);
 const norm=mode.value,depthMode=['depth','panelDepth'].includes(norm);
 if(depthMode){const l=document.createElement('label');l.textContent=norm==='panelDepth'?'Shared-panel molecules/profile':'Molecules/profile';const el=document.createElement('input');const k=norm==='panelDepth'?'plotPanelDepth':'plotDepth';el.id='cross-'+k;el.type='number';el.min=norm==='panelDepth'?'1':'100';el.max='10000';el.step=norm==='panelDepth'?'1':'100';el.value=crossViewOptions[k];el.onchange=()=>{crossViewOptions[k]=String(Math.max(Number(el.min),Math.min(10000,Math.round(Number(el.value)||Number(el.min)))));render()};l.append(el);box.append(l)}
 if(norm!=='observed'){const l=document.createElement('label');const check=document.createElement('input');check.type='checkbox';check.checked=crossViewOptions.plotCompare==='yes';check.onchange=()=>{crossViewOptions.plotCompare=check.checked?'yes':'no';render()};l.append(check,document.createTextNode(' Compare with observed'));box.append(l)}
 mode.onchange=()=>{crossViewOptions.plotNormalization=mode.value;render()};out.prepend(box);return norm;
}
async function normalizedCrossPlots(d,ids,seq,requested,norm){
 out.className='sample-output';const panel=document.createElement('div');panel.className='sample-right-panel';out.append(panel);crossSpeciesDiscovery(panel,d,ids,seq);
 const progress=document.createElement('p');panel.append(progress);
 const E=VPVizEvolution,current=()=>seq===epoch&&panel.isConnected,all=crossSelectedDatasets(d).map(id=>selectedSourceSamples(d,ids,id));
 const sources=all.filter(s=>norm!=='depth'||!spatialId(s.id)),reference=E.commonBackground(sources),depthMode=norm==='depth'||norm==='panelDepth',target=norm==='panelDepth'?Math.max(1,Math.min(10000,Math.round(Number(crossViewOptions.plotPanelDepth)||20))):Math.max(100,Math.min(10000,Math.round(Number(crossViewOptions.plotDepth)||1000)));
 const note=document.createElement('p');note.textContent=norm==='background'?'Fold of common-gene mean detection within each dataset (current slice).':(norm==='panelDepth'?'Shared panel: '+reference.length.toLocaleString()+' measured symbols · ':'Sequencing only · ')+target.toLocaleString()+' molecules/profile. Profiles below depth are excluded; observed comparisons use the same retained profiles.';panel.insertBefore(note,progress);
 if(!sources.length){progress.textContent='No eligible datasets.';return}
 if(norm==='panelDepth'&&(!reference.length||reference.length>1000)){progress.textContent='Shared-panel matching needs 1–1,000 common measured symbols. Include a targeted dataset or use transcriptome depth matching.';return}
 if(norm==='background'&&reference.length<30){progress.textContent='At least 30 shared measured symbols required. Select additional measured coverage or use observed expression.';return}
 const prep=new Map(),rows=[];
 // Prepare only eligible, labeled slice profiles, never substitute an
 // unmeasured gene with zero or move a sample into another denominator.
 for(const s of sources){
  if(!current())return;
  if(!s.selected.length){prep.set(s.id,{reason:'No selected profiles'});continue}
  try{
   let totals=s.source.totals,factor=1;
   if(norm==='panelDepth')totals=await E.sharedPanelTotals(s,reference,(a,b)=>{if(current())progress.textContent='Shared panel · '+sampleComparisonLabels[s.id]+' · '+a+' / '+b+' genes'},current);
   if(norm==='background'){
    let p;
    if(s.selected.length===s.source.cells.length){try{p=await E.pooledSummary(s)}catch(_){p=null}}
    if(!p)p=await E.genomeSummary(s,(a,b)=>{if(current())progress.textContent='Background · '+sampleComparisonLabels[s.id]+' · '+a+' / '+b+' clusters'},current);
    factor=E.backgroundFactors([s],[p],reference,'detection')[0];
   }
   if(!current())return;prep.set(s.id,{totals,factor});
  }catch(err){if(!current())return;prep.set(s.id,{reason:err.message||'Normalization unavailable'})}
 }
 const failed=sources.filter(s=>prep.get(s.id)?.reason&&s.selected.length);
 if(failed.length){progress.textContent='Normalization unavailable for '+failed.map(s=>sampleComparisonLabels[s.id]+': '+prep.get(s.id).reason).join('; ')+'. Choose Observed detection, or adjust the slice/datasets.';return}
 for(const gene of requested){
  if(!current())return;
  progress.textContent='Calculating '+gene+'…';
  const key=gene.toLowerCase(),results=await Promise.all(all.map(async s=>{
   const p=prep.get(s.id),idx=s.lookup.get(key),unavailable=reason=>({id:s.id,reason,samples:[],observed:[]});
   if(!p)return unavailable('Sequencing only');
   if(p.reason)return unavailable(p.reason);
   if(!(idx>=0))return unavailable('Not measured');
   if(norm==='panelDepth'&&!reference.includes(key))return unavailable('Outside common panel');
   if(!s.groups.size)return unavailable('No labeled selected profiles');
   try{
    const v=await decodeGene(s.source,idx,s.id),samples=[],observed=[],sampleRows=[];
    for(const [sample,indices] of s.groups){
     let n=0,raw=0,adjusted=0;
     for(const i of indices){
      if(depthMode&&!(p.totals[i]>=target))continue;
      n++;raw+=Number(v[i]>0);
      if(depthMode)adjusted+=E.rarefiedDetection(E.countFromNormalized(v[i],s.source.totals[i]),p.totals[i],target);
     }
     if(!n){sampleRows.push({dataset:sampleComparisonLabels[s.id],sample,gene,selected_profiles:indices.length,retained_profiles:0,normalization:norm,target_molecules:depthMode?target:'',observed_pct:'',normalized_value:''});continue}
     const rawPct=100*raw/n,value=depthMode?100*adjusted/n:rawPct/p.factor;
     samples.push(value);observed.push(rawPct);sampleRows.push({dataset:sampleComparisonLabels[s.id],sample,gene,selected_profiles:indices.length,retained_profiles:n,normalization:norm,target_molecules:depthMode?target:'',observed_pct:rawPct,normalized_value:value});
    }
    return {id:s.id,samples,observed,...sampleCI(samples),reason:samples.length?'':'No profiles meet depth',sampleRows};
   }catch(err){return unavailable(err.message||'Unavailable')}
  }));
  if(!current())return;
  for(const r of results){if(r.sampleRows){rows.push(...r.sampleRows);delete r.sampleRows}}
  const card=document.createElement('section');card.className='cross-panel-gene';card.dataset.gene=gene;panel.insertBefore(card,progress);
  const units=norm==='background'?'×':'%',subtitle=norm==='background'?'Background-adjusted':norm==='panelDepth'?'Shared-panel depth-matched':'Transcriptome depth-matched';
  drawSampleComparison(card,gene,results,false,units,subtitle);
  if(crossViewOptions.plotCompare==='yes')drawSampleComparison(card,gene,results.map(r=>({...r,samples:r.observed||[],...sampleCI(r.observed||[])})),false,'%','Observed (same profiles)');
  const retained=rows.filter(r=>r.gene===gene).reduce((n,r)=>n+r.retained_profiles,0),original=rows.filter(r=>r.gene===gene).reduce((n,r)=>n+r.selected_profiles,0);
  const p=document.createElement('small');p.textContent=retained.toLocaleString()+' / '+original.toLocaleString()+' labeled profiles retained';card.append(p);
 }
 progress.remove();if(rows.length){const details=document.createElement('details');details.className='sample-data-details';const caption=document.createElement('summary');caption.textContent='Sample data · normalized and observed';details.append(caption);out.append(details);const before=new Set(out.children);table(rows);for(const child of [...out.children])if(!before.has(child))details.append(child)}
}
async function crossPanelSummaries(d,ids,seq){
 out.className='sample-output';
 const requested=[...new Map($('panel').value.split(',').map(g=>g.trim()).filter(Boolean).map(g=>[g.toLowerCase(),g])).values()];
 const norm=crossPlotControls();if(norm!=='observed')return normalizedCrossPlots(d,ids,seq,requested,norm);
 const sources=crossSelectedDatasets(d).map(id=>selectedSourceSamples(d,ids,id));
 const panel=document.createElement('div');panel.className='sample-right-panel';out.append(panel);
 const note=document.createElement('p');note.textContent='Detection (%) · each gene scales to its largest sample + 10%. Not measured ≠ zero.';panel.append(note);
 const progress=document.createElement('p');panel.append(progress);
 crossSpeciesDiscovery(panel,d,ids,seq);
 const rows=[];
 const current=()=>seq===epoch&&panel.isConnected;
 const readGene=g=>Promise.all(sources.map(async({id,source,groups,lookup})=>{
   const idx=lookup.get(g.toLowerCase());
   const unavailable=reason=>({id,reason,samples:[]});
   if(idx===undefined||idx<0)return unavailable(idx<0?'Ambiguous gene symbol':'Not measured');
   if(!groups.size)return unavailable('No labeled selected cells');
   try{
    const v=await decodeGene(source,idx,id),samples=[],sampleRows=[];
    for(const [sample,indices] of groups){
     const {summary:stats,detected}=summaryCounts(indices,v);
     samples.push(stats.pct);sampleRows.push({dataset:sampleComparisonLabels[id],sample,gene:g,profiles:stats.n,detected,detection_pct:stats.pct,mean_expression:stats.mean});
    }
    return {id,samples,...sampleCI(samples),sampleRows};
   }catch(e){return unavailable(e.message||'Data unavailable')}
 }));
 progress.textContent='Loading marker panel…';
 for await(const [g,results] of orderedPrefetch(requested,geneWindow(sources.length),readGene,current)){
  if(!current())return;
  for(const r of results){if(r.sampleRows){rows.push(...r.sampleRows);delete r.sampleRows}}
  const section=document.createElement('section');section.className='cross-panel-gene';section.dataset.gene=g;panel.insertBefore(section,progress);
  drawSampleComparison(section,g,results);
 }
 if(!current())return;
 progress.remove();
 if(rows.length){const details=document.createElement('details');details.className='sample-data-details';const caption=document.createElement('summary');caption.textContent='Sample data · marker panel (measured genes only)';details.append(caption);out.append(details);const before=new Set(out.children);table(rows);for(const child of [...out.children])if(!before.has(child))details.append(child)}
}
function crossSpeciesDiscovery(panel,d,ids,seq){VPVizEvolution.render(panel,d,ids,seq,crossViewOptions)}
async function sampleSummaries(d,ids,g,v){
 const norm=crossPlotControls();if(norm!=='observed')return normalizedCrossPlots(d,ids,epoch,[g],norm);
 const groups=new Map();let unknown=0;
 for(const i of ids){
  if(!Number.isFinite(v[i]))continue;
  const sample=String(d.cells[i].sample??'').trim();
  if(!sample){unknown++;continue}
  if(!groups.has(sample))groups.set(sample,[]);
  groups.get(sample).push(i);
 }
 const rows=[...groups.entries()].sort(([a],[b])=>a.localeCompare(b,undefined,{numeric:true})).map(([sample,indices])=>{
  const {summary:s,detected}=summaryCounts(indices,v),sex=[...new Set(indices.map(i=>d.cells[i].sex).filter(Boolean))].sort().join('; ');
  return {sample,sex,gene:g,nuclei:s.n,detected,detection_pct:s.pct,mean_expression:s.mean};
 });
 out.className='sample-output';
 const details='Each row is one source sample/animal label. Summaries include zero counts and respect all selection filters. Sample labels are not necessarily independent animals. No inferential statistics are calculated.';
 if(unknown||!rows.length){const p=document.createElement('p');p.className='sample-warning';p.textContent=unknown.toLocaleString()+' nuclei without a sample label are excluded.';out.append(p);}
 if(!rows.length){const panel=document.createElement('div');panel.className='sample-right-panel';out.querySelector('#cross-plotNormalization').closest('.cross-discovery-controls').after(panel);crossSpeciesDiscovery(panel,d,ids,epoch);await sampleComparison(panel,d,ids,g,v,epoch);return}
 const n=rows.reduce((s,r)=>s+r.nuclei,0),detected=rows.reduce((s,r)=>s+r.detected,0),avg=rows.reduce((s,r)=>s+r.detection_pct,0)/rows.length;
 const summary=document.createElement('p');summary.id='sample-summary';summary.textContent=rows.length+' samples · '+n.toLocaleString()+' nuclei · pooled '+(100*detected/n).toFixed(2)+'% · sample mean '+avg.toFixed(2)+'%';summary.title=details;summary.tabIndex=0;summary.setAttribute('aria-description',details);out.append(summary);
 const panel=document.createElement('div');panel.className='sample-right-panel';out.querySelector('#cross-plotNormalization').closest('.cross-discovery-controls').after(panel);const comparison=sampleComparison(panel,d,ids,g,v,epoch);crossSpeciesDiscovery(panel,d,ids,epoch);
 const detailsPanel=document.createElement('details');detailsPanel.className='sample-data-details';const caption=document.createElement('summary');caption.textContent='Sample data · '+(d.displayLabel||d.species);detailsPanel.append(caption);out.append(detailsPanel);const before=new Set(out.children);table(rows);for(const child of [...out.children])if(!before.has(child))detailsPanel.append(child);await comparison;
}
const overlayPalette=['#777b8580','#e76f88','#4bc4dc','#d19bf5','#e9bb4c','#f39b58','#6bce98','#f1f1f1'];
function expressionRange(max){
 const state={max:Math.max(0,max),low:0,high:1000,listeners:[],frame:0};
 state.update=(low,high)=>{if(state.low===low&&state.high===high)return;state.low=low;state.high=high;for(const listener of state.listeners)listener.sync();if(!state.frame)state.frame=requestAnimationFrame(()=>{state.frame=0;for(const listener of state.listeners)listener.paint()})};
 return state;
}
function expressionRangeControl(legend,state,paint,{dot=false}={}){
 const lowLabel=document.createElement('span'),highLabel=document.createElement('span');lowLabel.className=highLabel.className='scale-label';
 legend.classList.add('horizontal-expression-legend');
 const scale=document.createElement('span');scale.className='scale expression-range';scale.title='Drag either handle to change the color range. Values outside the range use the nearest endpoint color. '+(dot?'Dot size and detection are unchanged.':'Zero counts remain gray.');
 const gradient=document.createElement('span');gradient.className='range-gradient';gradient.style.background='linear-gradient(to right,'+Array.from({length:17},(_,j)=>color(j/16,0,1)).join(',')+')';scale.append(gradient);
 const inputs=['Minimum','Maximum'].map((name,i)=>{const el=document.createElement('input');el.type='range';el.min='0';el.max='1000';el.step='1';el.className=i?'range-max':'range-min';el.setAttribute('aria-label',name+' expression color limit');el.disabled=state.max===0;scale.append(el);return el});
 const reset=document.createElement('button');reset.type='button';reset.className='range-reset';reset.textContent='↺';reset.title='Reset expression range';reset.setAttribute('aria-label','Reset expression range');reset.onclick=()=>state.update(0,1000);reset.disabled=state.max===0;
 const note=document.createElement('small');note.className='expression-axis-label';note.textContent=dot?'Mean expression':'Expression';note.title=dot?'Mean expression including zeros; source-normalized units. Color limits do not affect detection, data or CSV.':'log1p(CP10K): log-normalized counts per 10,000. Zero counts are gray.';
 const sync=()=>{inputs[0].value=String(state.low);inputs[1].value=String(state.high);const low=state.max*state.low/1000,high=state.max*state.high/1000;lowLabel.textContent=low.toFixed(2);highLabel.textContent=high.toFixed(2);inputs[0].setAttribute('aria-valuetext',low.toFixed(3));inputs[1].setAttribute('aria-valuetext',high.toFixed(3));gradient.style.left=(state.low/10)+'%';gradient.style.right=(100-state.high/10)+'%';legend.dataset.low=String(low);legend.dataset.high=String(high)};
 inputs[0].oninput=()=>state.update(Math.min(Number(inputs[0].value),state.high-1),state.high);
 inputs[1].oninput=()=>state.update(state.low,Math.max(Number(inputs[1].value),state.low+1));
 if(dot){
  // The native thumbs support keyboard/touch; clicking the track moves the
  // nearest endpoint and dragging the track continues to move that endpoint.
  let drag=null;
  const position=e=>{const r=scale.getBoundingClientRect();return Math.round(1000*Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)))};
  const move=e=>{const x=position(e);if(drag?.end===0)state.update(Math.min(x,state.high-1),state.high);else if(drag?.end===1)state.update(state.low,Math.max(x,state.low+1))};
  scale.addEventListener('pointerdown',e=>{if(e.target.tagName==='INPUT'||!state.max||e.button!==0)return;const x=position(e);drag={id:e.pointerId,end:Math.abs(x-state.low)<=Math.abs(x-state.high)?0:1};scale.setPointerCapture(e.pointerId);move(e);e.preventDefault()});
  scale.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId)move(e)});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])scale.addEventListener(type,e=>{if(drag?.id===e.pointerId)drag=null});
 }
 state.listeners.push({sync,paint});sync();legend.append(note,lowLabel,scale,highLabel,reset);
}
function expressionPlot(c,d,ids,genes,vectors,lo,hi,range=expressionRange(hi),sharedLegend=null){
 const multiple=genes.length>1,counts=new Uint32Array(1<<genes.length);
 // Compute each detection mask once, not on every sort comparison.
 const masks=multiple?(sharedLegend?.masks||detectionMasks(d,sharedLegend?.ids||ids,vectors)):null;
 const mask=i=>masks[i];
 const neutral=$('dark').checked?'#777b855c':'#8a8e986b';
 let palette=[];const updatePalette=()=>{palette=Array.from({length:129},(_,j)=>color(j/128,0,1))};updatePalette();
 const expressionColor=x=>{if(x<=0)return neutral;const low=range.max*range.low/1000,high=range.max*range.high/1000;return palette[Math.round(128*Math.max(0,Math.min(1,(x-low)/(high-low||1))))]};
 const sorted=ids.slice().sort((a,b)=>multiple?Number(mask(a)>0)-Number(mask(b)>0):vectors[0][a]-vectors[0][b]);
 const recolor=scatter(c,sorted,i=>subsetUMAP.x(d,i),i=>subsetUMAP.y(d,i),i=>multiple?(mask(i)?overlayPalette[mask(i)]:neutral):expressionColor(vectors[0][i]));
 c.vpvizExport=()=>multiple?{kind:genes.join('+')+'-detection',entries:Array.from({length:(1<<genes.length)-1},(_,i)=>i+1).map(m=>({label:genes.filter((_,j)=>m&(1<<j)).join(' + '),color:overlayPalette[m]}))}:{kind:genes[0]+'-expression',entries:[],range:{low:range.max*range.low/1000,high:range.max*range.high/1000},units:d.units};
 const paint=()=>recolor(i=>expressionColor(vectors[0][i]));
 if(sharedLegend?.rendered&&!multiple){range.listeners.push({sync:()=>{},paint});return;}
 if(sharedLegend?.rendered)return;
 const legend=document.createElement('div');legend.className='gene-legend';legend.setAttribute('aria-label',multiple?'Gene detection legend':'Expression color scale');
 function item(label,tint,count,m){
  const span=document.createElement('span');span.className='legend-category';
  const swatch=document.createElement('i');swatch.className='swatch';swatch.style.background=tint;span.append(swatch,document.createTextNode(label));
  if(count!==undefined){span.dataset.count=String(count);span.dataset.mask=String(m);span.title=count.toLocaleString()+' nuclei ('+(100*count/(sharedLegend?.ids.length||ids.length)).toFixed(1)+'%)';}
  legend.append(span);
 }
 if(multiple){
  for(const i of (sharedLegend?.ids||ids))counts[mask(i)]++;
  for(let m=1;m<counts.length;m++){
   const label=m?genes.filter((_,j)=>m&(1<<j)).join(' + '):'None detected';
   item(label,m?overlayPalette[m]:neutral,counts[m],m);
  }

 }else{
  expressionRangeControl(legend,range,()=>recolor(i=>expressionColor(vectors[0][i])));
 }
 if(sharedLegend){(multiple&&sharedLegend.detectionHost?sharedLegend.detectionHost:sharedLegend.host).append(legend);sharedLegend.rendered=true;if(multiple&&sharedLegend.detectionHost)sharedLegend.host.hidden=true;}else c.before(legend);
}
// Visual matching only: exact annotation names first, then an unambiguous
// mouse annotation extended by extra marker tokens. Never merge by one marker.
const comparisonColorCache=new WeakMap();
const singleColorCache=new WeakMap();
function singleClusterColors(d){
 let byScheme=singleColorCache.get(d);if(!byScheme){byScheme=new Map();singleColorCache.set(d,byScheme)}
 const shared=useSharedClasses();if(!byScheme.has(shared)){
  const colors=shared?new Map(d.cells.map(c=>[getAnnotationGroup(c,d),getAnnotationInfo(c,d).color])):new Map([...new Set(d.cells.map(c=>c.cluster))].sort().map((g,i)=>[g,'hsl('+((i*137.508)%360)+' 65% 48%)']));
  byScheme.set(shared,colors);
 }
 return byScheme.get(shared);
}
function compareClusterColors(d){
 let byScheme=comparisonColorCache.get(d);if(!byScheme){byScheme=new Map();comparisonColorCache.set(d,byScheme)}
 const scheme=useSharedClasses();if(!byScheme.has(scheme))byScheme.set(scheme,computeComparisonColors(d));
 return byScheme.get(scheme);
}
function computeComparisonColors(d){
 if(useSharedClasses()){
  const colors=new Map(),mappings=new Map();
  for(const c of d.cells){const info=getAnnotationInfo(c,d),group=getAnnotationGroup(c,d);colors.set(group,info.color);mappings.set(group,{family:info.id,method:'shared annotation',label:info.label,mouse:false})}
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
  if(!family)family=datasetSources[x.species]?.study==='HMBA'?'HMBA: '+x.label:x.species.startsWith('ottenheimer_')?'Ottenheimer: '+x.label:x.label;
  mappings.set(x.group,{family,method,label:x.label,mouse:method!=='unmatched'});
 }
 const extras=[...new Set([...mappings.values()].filter(x=>!x.mouse).map(x=>norm(x.family)))].sort();
 const extraPalette=new Map(extras.map((key,i)=>[key,'hsl('+(((mouse.length+i)*137.508)%360)+' 65% 48%)']));
 const colors=new Map([...mappings].map(([group,m])=>[group,m.mouse?palette.get(m.family):extraPalette.get(norm(m.family))]));
 return {colors,mappings};
}
function combinedUMAP(d,ids,g,v,colors,overlayGenes,overlayVectors,unavailable=[]){
 const matched=compareClusterColors(d);colors=matched.colors;
 out.className='plots compare-plots aligned-umaps';out.dataset.columnCount=String(d.parts.length);const columns=Math.min(3,d.parts.length),firstRow=useSharedClasses()?2:1,footerRow=firstRow+2*Math.ceil(d.parts.length/columns);out.style.setProperty('--umap-columns',columns);
 const p=document.createElement('p');p.className='combined-note';p.textContent=useSharedClasses()?'Shared cell classes · matching colors · separate study UMAPs':d.parts.some(p=>datasetSources[p.id].study!=='Yang/Fang')?'Study-specific annotations · separate UMAPs and normalization denominators':'Shared cluster colors · primate legends show differences';p.title=useSharedClasses()?'Broad classes use source annotations and verified Allen reference transmitter labels. They do not establish fine cell-type homology. Hover a nucleus to see its original annotation. UMAPs, expression denominators and study identities remain separate.':'Colors match original annotation names or unambiguous mouse labels extended by extra markers. Similar names do not establish cell-type homology. Primate legends show clusters without a displayed mouse match. Shared gene symbols: orthology not verified; no joint embedding or batch correction.';p.tabIndex=0;p.setAttribute('aria-description',p.title);const info=$('comparisonInfo');info.hidden=false;info.textContent=useSharedClasses()?'Shared classes ⓘ':'Original clusters ⓘ';info.title=p.textContent+' — '+p.title;info.setAttribute('aria-description',info.title);
 let hi=0;const eligible=overlayGenes.length?measuredIndices(ids,overlayVectors):[];for(const i of eligible)hi=Math.max(hi,v[i]);
 const range=expressionRange(hi);
 const partitions=selectedBySource(d,ids),populations=d.parts.map(p=>({species:p.id,name:p.label,ids:partitions.get(p.id)||[],embedding:subsetUMAP.description(d,p.id)}));
 function tile(pop,row,title,detail,missing=false){
  if(pop.ids.length&&!missing){const c=canvas(title,detail);c.parentElement.classList.add('compare-tile');c.parentElement.dataset.species=pop.species;c.parentElement.dataset.row=row;return c}
  const box=document.createElement('div');box.className='compare-tile';box.dataset.species=pop.species;box.dataset.row=row;
  const h=document.createElement('h3');h.className='plot-title';h.textContent=title;h.title=detail;h.tabIndex=0;const header=document.createElement('div');header.className='plot-header';header.append(h);box.append(header);
  const empty=document.createElement('div');empty.className='empty-plot';empty.textContent=missing?'Not measured: '+[...overlayGenes.filter(g=>!geneMeasured(d,pop.species,g)),...unavailable].join(', '):'No nuclei selected';box.append(empty);out.append(box);return null;
 }
 if(useSharedClasses()){
  const key=document.createElement('div');key.className='legend shared-compare-legend';key.setAttribute('aria-label','Shared cell class legend');
  const present=new Set(ids.map(i=>getAnnotationInfo(d.cells[i],d).id));
  for(const info of VPVizCellClasses.catalog.filter(c=>present.has(c.id))){
   const item=document.createElement('span'),swatch=document.createElement('i');item.dataset.classId=info.id;swatch.className='swatch';swatch.style.background=info.color;item.append(swatch,document.createTextNode(info.label));key.append(item);
  }
  out.append(key);
 }
 const displayedMouse=useSharedClasses()?null:new Set((partitions.get('mouse')||[]).map(i=>matched.mappings.get(getAnnotationGroup(d.cells[i],d)).family));
 for(const pop of populations){
  const c=tile(pop,'clusters',pop.name,pop.embedding);if(!c)continue;
  scatter(c,pop.ids,i=>subsetUMAP.x(d,i),i=>subsetUMAP.y(d,i),i=>colors.get(getAnnotationGroup(d.cells[i],d)));
  if(useSharedClasses())continue;
  const key=document.createElement('div');key.className='compare-cluster-key';key.setAttribute('aria-label',pop.name+' cluster legend');

  const omitted=[];
  for(const group of orderedAnnotationGroups([...new Set(pop.ids.map(i=>getAnnotationGroup(d.cells[i],d)))])){
   const m=matched.mappings.get(group);
   if(pop.species!=='mouse'&&m.mouse&&displayedMouse.has(m.family)){omitted.push(m.label+' → '+m.family);continue}
   const item=document.createElement('span'),swatch=document.createElement('i');swatch.className='swatch';swatch.style.background=colors.get(group);
   item.dataset.cluster=m.label;item.dataset.family=m.family;item.dataset.match=m.method;
   item.title=m.method==='marker-label extension'?m.label+' → '+m.family+' (label-based visual match only)':m.label;
   item.append(swatch,document.createTextNode(m.label));key.append(item);
  }
  if(omitted.length){const note=document.createElement('span');note.className='shared-cluster-note';note.tabIndex=0;note.textContent=omitted.length+' shared ↗';note.title='Omitted from legend (matching mouse colors): '+omitted.join('; ')+'. Label-based matches, not established homologies.';note.setAttribute('aria-description',note.title);key.append(note)}
  if(!key.children.length)key.textContent='No additional clusters';
  c.parentElement.append(key);
 }
 const navigation=document.createElement('div');navigation.className='umap-navigation-hint';navigation.textContent='Double-click to reset zoom';navigation.style.gridRow=String(footerRow);out.append(navigation);
 const sharedHost=document.createElement('div');sharedHost.className='shared-expression-toolbar';sharedHost.setAttribute('aria-label','Shared expression colors');out.append(sharedHost);
 const sharedLegend={host:sharedHost,ids:eligible,rendered:false,masks:overlayGenes.length>1?detectionMasks(d,eligible,overlayVectors):null};
 if(overlayGenes.length===1&&eligible.length){
  const legend=document.createElement('div');legend.className='gene-legend';legend.setAttribute('aria-label','Shared expression color scale');
  expressionRangeControl(legend,range,()=>{});sharedHost.append(legend);sharedLegend.rendered=true;
 }
 for(const pop of populations){
  const indices=overlayGenes.map((gene,j)=>geneMeasured(d,pop.species,gene)?j:-1).filter(j=>j>=0);
  const measured=indices.map(j=>overlayGenes[j]),vectors=indices.map(j=>overlayVectors[j]);
  const missing=[...overlayGenes.filter(gene=>!geneMeasured(d,pop.species,gene)),...unavailable];
  const partial=measured.length!==overlayGenes.length;
  let localMax=hi;if(partial&&measured.length===1){localMax=0;for(const i of pop.ids)localMax=Math.max(localMax,vectors[0][i]);}
  const c=tile(pop,'expression',pop.name+' · '+(measured.length?measured.join(' + '):[...overlayGenes,...unavailable].join(' + ')),pop.embedding+' · '+(d.parts.find(p=>p.id===pop.species)?.d.units||d.units)+(measured.length>1?' · Detected combinations':partial?' · Local range 0–'+localMax.toPrecision(3):' · Shared range 0–'+hi.toPrecision(3)),!measured.length);
  if(!c)continue;
  if(missing.length){const note=document.createElement('p');note.className='umap-missing';note.textContent='Not measured: '+missing.join(', ')+(partial?' · Showing measured genes only':'');c.before(note);}
  if(partial){
   // A reduced overlay has its own legend; never count unmeasured genes as absent.
   expressionPlot(c,d,pop.ids,measured,vectors,0,localMax,expressionRange(localMax));
  }else expressionPlot(c,d,pop.ids,overlayGenes,overlayVectors,0,hi,range,sharedLegend);
 }
 // Reserve matching header heights without truncating study names on hover.
 for(const row of ['clusters','expression']){
  const tiles=[...out.querySelectorAll('.compare-tile[data-row="'+row+'"]')];
  tiles.forEach((tile,i)=>{tile.style.gridColumn=String(i%columns+1);tile.style.gridRow=String(firstRow+2*Math.floor(i/columns)+(row==='expression'?1:0));});
 }
 sharedHost.style.gridRow=String(footerRow);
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
// Exact mean of a within-sample permutation null: each stratum retains both
// marginal detection counts. No Monte Carlo noise or nucleus-level p-values.
function coDetectionStats(d,ids,v,w){
 const sources=new Map(),strata=[];let first=0,second=0,both=0;
 for(const i of ids){if(!Number.isFinite(v[i])||!Number.isFinite(w[i]))continue;const c=d.cells[i],source=c.sourceDataset||d.sourceDataset,sample=String(c.sample??'');let samples=sources.get(source);if(!samples){samples=new Map();sources.set(source,samples)}let s=samples.get(sample);if(!s){s={n:0,a:0,b:0};samples.set(sample,s);strata.push(s)}const x=Number(v[i]>0),y=Number(w[i]>0);s.n++;s.a+=x;s.b+=y;first+=x;second+=y;both+=x*y}
 const n=strata.reduce((n,s)=>n+s.n,0),expected=strata.reduce((sum,s)=>sum+s.a*s.b/s.n,0);
 return {n,first,second,both,observed_pct:n?100*both/n:null,expected_pct:n?100*expected/n:null,enrichment:expected>0?both/expected:null,second_given_first_pct:first?100*both/first:null,first_given_second_pct:second?100*both/second:null};
}
function coexpressionPlots(d,ids,groups,by,g,v,comparisons,vectors){
 const grid=document.createElement('div');grid.className='coexpression-grid';out.append(grid);
 const rows=[],partitions=selectedBySource(d,ids);
 const datasets=[...partitions.keys()].sort((a,b)=>sampleComparisonOrder.indexOf(a)-sampleComparisonOrder.indexOf(b));
 const caution='Percentage of selected profiles in datasets measuring both genes with nonzero deposited counts for both genes. Single-nucleus RNA-seq has limited transcript capture and sampling depth; undetected transcripts do not prove absence. Observed co-detection may underestimate true biological co-expression. Nuclei are not independent biological replicates.';
 for(let j=0;j<comparisons.length;j++){
  const other=comparisons[j],w=vectors[j];
  for(const id of datasets){
  const card=document.createElement('div');card.className='coexpression-card';card.dataset.dataset=id;grid.append(card);
  const datasetLabel=sampleComparisonLabels[id]||id;
  const datasetHeading=document.createElement('div');datasetHeading.className='coexpression-dataset';datasetHeading.textContent=datasetLabel;card.append(datasetHeading);
  const h=document.createElement('h3');h.textContent=g+' × '+other;card.append(h);
  const selected=partitions.get(id),missing=[g,other].filter(gene=>!geneMeasured(d,id,gene)),eligible=missing.length?[]:measuredIndices(selected,[v,w]);const stats=coDetectionStats(d,eligible,v,w),both=stats.both;let xmax=0,ymax=0;
  if(missing.length){const note=document.createElement('p');note.className='sample-warning';note.textContent='Not measured in '+datasetLabel+': '+missing.join(', ')+'.';card.append(note)}
  else if(!eligible.length){const note=document.createElement('p');note.className='comparison-empty';note.textContent='No selected profiles with both genes measured';card.append(note)}
  else{const n=document.createElement('div');n.className='coexpression-count';n.textContent=eligible.length.toLocaleString()+' profiles';card.append(n)}
  for(const i of eligible){xmax=Math.max(xmax,v[i]);ymax=Math.max(ymax,w[i])}
  const score=document.createElement('div');score.className='coexpression-score';score.tabIndex=0;score.dataset.both=String(both);score.dataset.total=String(eligible.length);score.dataset.gene=other;score.dataset.dataset=id;
  score.title=caution+' '+both.toLocaleString()+' / '+eligible.length.toLocaleString()+' selected profiles with both genes measured.';score.setAttribute('aria-description',score.title);
  score.textContent=stats.observed_pct===null?'N/A':stats.observed_pct.toFixed(1)+'%';const label=document.createElement('small');label.textContent='co-detected';score.append(label);card.append(score);
  if(!eligible.length)continue;
  const metrics=document.createElement('div');metrics.className='coexpression-null';const fmt=x=>x===null?'—':x.toPrecision(3);
  metrics.textContent='Expected '+fmt(stats.expected_pct)+'% · '+(stats.enrichment===null?'—':fmt(stats.enrichment)+'× chance');
  metrics.title='Expected overlap under random shuffling of detection labels within each dataset and sample, preserving each gene’s detection frequency. This is the exact average of the permutation null, not a significance test. Cell-type composition and capture depth can influence enrichment.';
  metrics.tabIndex=0;card.append(metrics);
  const conditional=document.createElement('div');conditional.className='coexpression-conditional';conditional.textContent=g+'+ → '+other+': '+fmt(stats.second_given_first_pct)+'% · '+other+'+ → '+g+': '+fmt(stats.first_given_second_pct)+'%';conditional.title='Percentage of nuclei positive for the first named gene that also detect the second. — means no nuclei detected the conditioning gene.';conditional.tabIndex=0;card.append(conditional);
  score.dataset.expected=String(stats.expected_pct);score.dataset.enrichment=String(stats.enrichment);
  if(eligible.length){const c=document.createElement('canvas');c.width=700;c.height=500;card.append(c);
  // Plot zeros too, then draw co-detected nuclei last so they remain visible.
  const ordered=[],positive=[];for(const i of eligible){if(v[i]>0&&w[i]>0)positive.push(i);else ordered.push(i)}for(const i of positive)ordered.push(i);
  if(ordered.length)scatter(c,ordered,i=>v[i],i=>w[i],i=>v[i]>0&&w[i]>0?'#a99af2b0':'#78849a60');
  c.vpvizExport=()=>({kind:datasetLabel+' · '+g+' × '+other,entries:[{label:'Both genes detected',color:'#a99af2b0'},{label:'Other nuclei',color:'#78849a60'}]});
  const axes=document.createElement('div');axes.className='coexpression-axes';axes.textContent='X: '+g+' (max '+xmax.toFixed(2)+') · Y: '+other+' (max '+ymax.toFixed(2)+')';axes.title=d.parts?.find(p=>p.id===id)?.d.units||d.units;card.append(axes);}
  }
  for(const group of groups){const a=measuredIndices(by.get(group),[v,w]),s=coDetectionStats(d,a,v,w),both=s.both,first=s.first-both,second=s.second-both,neither=a.length-first-second-both;rows.push({group,n:a.length,both_positive_pct:a.length?100*both/a.length:'',first_only_pct:a.length?100*first/a.length:'',second_only_pct:a.length?100*second/a.length:'',neither_pct:a.length?100*neither/a.length:'',primary_gene:g,comparison_gene:other,expected_overlap_pct:s.expected_pct??'',enrichment:s.enrichment??'',second_given_first_pct:s.second_given_first_pct??'',first_given_second_pct:s.first_given_second_pct??'',status:a.length?'':'Not measured'})}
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
 grid.dataset.columnCount=String(data.parts.length);grid.style.setProperty('--chart-columns',tab==='Dot plot'?1:Math.min(3,data.parts.length));if(tab==='Dot plot')grid.classList.add('stacked-dotplots');
 const partitions=ids?selectedBySource(data,ids):null;
 const sharedLabels=useSharedClasses()?VPVizCellClasses.catalog.filter(c=>groups.some(g=>g.endsWith(' · '+c.label))).map(c=>c.label):null;
 return data.parts.map(p=>{
  const parent=document.createElement('div');parent.className='comparison-chart-column';parent.dataset.species=p.id;grid.append(parent);
  return {name:p.label,prefix:p.prefix,groups:sharedLabels?sharedLabels.map(label=>p.prefix+' · '+label):groups.filter(g=>g.startsWith(p.prefix+' · ')),ids:partitions?.get(p.id),parent};
 });
}
function plotLabel(group,pop){return pop.name?group.slice(pop.prefix.length+3):group}
function plotTickLabel(group,pop){const label=plotLabel(group,pop);return useSharedClasses()&&pop.name?label.replace(/ neurons$/,''):label}
function emptyComparison(pop,title){
 const h=document.createElement('h3');h.className='plot-title';h.textContent=pop.name+' · '+title;pop.parent.append(h);
 const p=document.createElement('p');p.className='comparison-empty';p.textContent='No nuclei selected';pop.parent.append(p);
}
function dotPlot(groups,by,genes,vs){
 const populations=plotPopulations(groups,by),allGroups=populations.flatMap(p=>p.groups);
 const rows=allGroups.flatMap(group=>genes.map((gene,j)=>{const a=by.get(group),eligible=a?measuredIndices(a,[vs[j]]):[];return annotationSummary(eligible.length?{group,gene,...summarize(eligible,vs[j]),status:''}:{group,gene,n:0,mean:'',pct:'',status:a?'Not measured':'No assigned nuclei'})}));
 let max=0;for(const r of rows)if(Number.isFinite(r.mean))max=Math.max(max,r.mean);
 const key=document.createElement('div');key.className='compact-chart-key';key.innerHTML='<span>Detection: <i class="dot-key-small"></i> 25% <i class="dot-key-large"></i> 100%</span><span>— No assigned nuclei / not measured</span><span>Color scales start shared; adjust per dataset.</span>';out.prepend(key);key.dataset.max=String(max);
 for(const pop of populations){
  if(!pop.groups.length){emptyComparison(pop,'Dot plot');continue}
  const compact=!!pop.name,left=190,dx=36,dy=useSharedClasses()?21:compact?15:17,top=Math.max(44,Math.min(120,Math.ceil(Math.max(...genes.map(g=>g.length))*5.5))),width=left+genes.length*dx+16,height=top+pop.groups.length*dy+10;
  const c=compactCanvas(pop.name?pop.name+' · Dot plot':'Dot plot','Dot area = fraction of selected nuclei detected. Color = mean expression including zeros; adjustable limits per dataset. See dataset normalization notes.',width,height,'compact-dot',pop.parent);c.dataset.colorMax=String(max);
  c.dataset.groupLabels=JSON.stringify(pop.groups.map(group=>plotLabel(group,pop)));
  const range=expressionRange(max),ctx=c.getContext('2d'),gi=new Map(pop.groups.map((g,i)=>[g,i])),gj=new Map(genes.map((g,i)=>[g,i])),localRows=rows.filter(r=>gi.has(r.group));
  const draw=()=>{ctx.clearRect(0,0,c.width,c.height);const low=range.max*range.low/1000,high=range.max*range.high/1000;c.dataset.colorMin=String(low);c.dataset.colorMax=String(high);ctx.font=(compact&&!useSharedClasses()?'10':'11')+'px system-ui';ctx.fillStyle=getComputedStyle(document.body).color;
  genes.forEach((g,j)=>{ctx.save();ctx.translate(left+(j+.5)*dx,top-7);ctx.rotate(-Math.PI/3);ctx.textAlign='left';ctx.fillText(g,0,0);ctx.restore()});
  pop.groups.forEach((g,i)=>{ctx.textAlign='left';ctx.fillText(plotTickLabel(g,pop),5,top+(i+.5)*dy+4,left-10);if(!by.has(g)){ctx.textAlign='center';genes.forEach((_,j)=>ctx.fillText('—',left+(j+.5)*dx,top+(i+.5)*dy+4))}});
  for(const r of localRows){if(r.status==='Not measured'){ctx.fillStyle=getComputedStyle(document.body).color;ctx.textAlign='center';ctx.fillText('—',left+(gj.get(r.gene)+.5)*dx,top+(gi.get(r.group)+.5)*dy+4);continue}if(!r.pct)continue;ctx.fillStyle=color(r.mean,low,high);ctx.beginPath();ctx.arc(left+(gj.get(r.gene)+.5)*dx,top+(gi.get(r.group)+.5)*dy,(compact?6:7)*Math.sqrt(r.pct/100),0,Math.PI*2);ctx.fill()}
  };
  const legend=document.createElement('div');legend.className='gene-legend dot-expression-range';legend.setAttribute('aria-label',(pop.name||sampleComparisonLabels[data.sourceDataset]||'Dataset')+' mean expression color scale');c.before(legend);
  expressionRangeControl(legend,range,draw,{dot:true});draw();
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
 let hi=0;for(const i of ids)if(Number.isFinite(v[i]))hi=Math.max(hi,v[i]);
 const scale=hi||1,bins=48,rows=[];
 const note=document.createElement('div');note.className='compact-chart-key';note.textContent='Detected nuclei only · detection % shown separately · source-normalized expression'+' · — No assigned nuclei / not measured';out.append(note);
 for(const pop of plotPopulations(groups,by,ids)){
  if(!pop.groups.length){emptyComparison(pop,g+' · Expression');continue}
  const compact=!!pop.name,left=compact?116:190,right=compact?53:80,plotWidth=compact?135:270,width=left+plotWidth+right,top=22,dy=useSharedClasses()?21:compact?15:18,height=top+pop.groups.length*dy+30;
  const c=compactCanvas((pop.name?pop.name+' · ':'')+g+' · expression distribution','Positive-count nuclei only; detection percentage uses all nuclei. Density is independently scaled within each population; horizontal expression scale is shared across species. Zero counts remain included in table means.',width,height,'compact-violin',pop.parent);c.dataset.expressionMax=String(scale);if(!compact)c.before(note);
  c.dataset.groupLabels=JSON.stringify(pop.groups.map(group=>plotLabel(group,pop)));
  const ctx=c.getContext('2d'),fg=getComputedStyle(document.body).color;
  ctx.font=(compact&&!useSharedClasses()?'10':'11')+'px system-ui';ctx.fillStyle=fg;ctx.fillText('Detected',left+plotWidth+5,12);
  ctx.strokeStyle='#8885';ctx.lineWidth=.6;
  for(let j=0;j<=4;j++){const x=left+plotWidth*j/4;ctx.beginPath();ctx.moveTo(x,top);ctx.lineTo(x,height-26);ctx.stroke();ctx.fillStyle=fg;ctx.textAlign=j===0?'left':j===4?'right':'center';ctx.fillText((scale*j/4).toFixed(2),x,height-10)}
  pop.groups.forEach((group,j)=>{
   const sourceIds=by.get(group),a=sourceIds?measuredIndices(sourceIds,[v]):[],y=top+(j+.5)*dy;ctx.fillStyle=fg;ctx.textAlign='left';ctx.fillText(plotTickLabel(group,pop),5,y+4,left-10);
   if(!a.length){rows.push(annotationSummary({group,gene:g,n:0,mean:'',pct:'',status:sourceIds?.length?'Not measured':'No assigned nuclei'}));ctx.fillText('—',left+plotWidth/2,y+4);ctx.fillText('—',left+plotWidth+5,y+4);return}
   const {n,density}=detectedDistribution(a,v,scale,bins);
   rows.push(annotationSummary({group,gene:g,...summarize(a,v),status:''}));ctx.fillText((100*n/a.length).toFixed(1)+'%',left+plotWidth+5,y+4);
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
 const spatialButton=[...$('tabs').children].find(b=>b.textContent==='Spatial');spatialButton.hidden=!hasSpatial(data);if(tab==='Spatial'&&!hasSpatial(data)&&data){tab='UMAP';for(const b of $('tabs').children)b.classList.toggle('active',b.textContent===tab)}
 syncDiscoverySidebar();subsetUMAP.show(tab==='UMAP'&&!(data?.sourceDataset===pogonaId||data?.parts?.some(p=>p.id===pogonaId)));
 const near=$('umapGeneControls'),side=$('expressionControls'),umap=tab==='UMAP',cross=tab==='Cross-species';
 // Move existing controls rather than duplicating inputs.
 for(const id of ['primaryControl','overlayControl','dotplotControls']){
  const node=$(id),above=id==='primaryControl'?(umap||cross):id==='overlayControl'?umap:cross,host=above?near:side;
  if(node.parentElement!==host){if(above)host.append(node);else if(id==='dotplotControls')side.append(node);else host.insertBefore(node,$('secondControl'))}
 }
 $('crossModeControls').hidden=!cross;$('crossGeneMode').setAttribute('aria-pressed',String(crossMode==='expression'));$('crossCompositionMode').setAttribute('aria-pressed',String(crossMode==='composition'));$('compositionControls').hidden=!compositionActive();
 near.hidden=!(umap||cross&&!compositionActive());
 const single=['UMAP','Spatial','Violin','Co-expression','Cross-species','Data'].includes(tab),panelGene=tab==='Violin'||cross;
 $('expressionControls').hidden=umap||cross||(!single&&tab!=='Dot plot');
 $('primaryControl').hidden=!single||(panelGene&&!!$('panel').value);
 if((panelGene||tab==='Dot plot')&&$('panel').value&&data){applyPanel();if(tab==='Violin')$('violinPanelGene').value=$('gene').value;}
 $('overlayControl').hidden=!umap;
 $('secondControl').hidden=tab!=='Co-expression';
 $('dotplotControls').hidden=tab!=='Dot plot'&&!panelGene;
 $('multi').previousElementSibling.hidden=panelGene;$('multi').hidden=panelGene;$('violinPanelGeneControl').hidden=tab!=='Violin'||!$('panel').value;
 $('geneWarning').hidden=true;$('gene').removeAttribute('aria-invalid');
}
let lastSlice=null;const datasetSlices=new WeakMap();
function showGeneWarning(){
 const warning=$('geneWarning'),gene=$('gene'),symbol=data?resolvePlot(gene.value):null,invalid=!!data&&!symbol;
 const datasets=data?(data.parts?.map(p=>p.id)||[data.sourceDataset]):[];
 const measured=symbol?datasets.filter(id=>geneMeasured(data,id,symbol)).length:0;
 const partial=!!symbol&&measured<datasets.length;
 warning.hidden=!invalid&&!partial;warning.textContent=invalid?(gene.value.trim()?'Gene not available in any selected dataset: '+gene.value.trim():'Enter a gene symbol.'):partial?'Measured in '+measured+' of '+datasets.length+' datasets · showing available data':'';
 if(invalid)gene.setAttribute('aria-invalid','true');else gene.removeAttribute('aria-invalid');
 return invalid;
}
function spatialSectionRows(d,ids,v){
 const selected=new Set(ids),sectionRows=new Map();let max=0;
 for(let i=0;i<d.cells.length;i++){const c=d.cells[i];if(!Number.isFinite(c.spatial_x)||!Number.isFinite(c.spatial_y))continue;let row=sectionRows.get(c.section);if(!row){row={rows:[],points:[]};sectionRows.set(c.section,row)}const point={c,i};row.rows.push(point);if(selected.has(i)){row.points.push(point);max=Math.max(max,v[i])}}
 return {sectionRows,max};
}
function spatialPlot(host,d,ids,g,v){
 const {sectionRows,max}=spatialSectionRows(d,ids,v),sections=[...sectionRows.keys()].sort();
 const note=document.createElement('p');note.textContent=sections.length+(d.sourceDataset===zhangId?' coronal / sagittal sections':' coronal sections')+' · '+(d.sourceDataset===axolotlId?'Pallidal candidate (not validated VP); pale gray = surrounding section':([merfishId,zhangId].includes(d.sourceDataset)?'Kim VP mask':'VP cells only'))+'. Gray = undetected; color = '+g+' (log1p(CP10K), '+d.genes.length+' measured genes). Scale is within this dataset.';host.append(note);
 let grid=null,lastDonor=null;
 for(const section of sections){
  const {rows,points}=sectionRows.get(section);
  const specimen=rows[0].c;
  if(!grid||(d.sourceDataset===zhangId&&specimen.sample!==lastDonor)){
   if(d.sourceDataset===zhangId){const heading=document.createElement('h3');heading.className='spatial-donor';heading.textContent=specimen.sample+' · '+specimen.sex+' · '+specimen.plane;host.append(heading)}
   grid=document.createElement('div');grid.className='spatial-grid';host.append(grid);lastDonor=specimen.sample;
  }
  const box=document.createElement('div');box.className='spatial-section';grid.append(box);
  const heading=document.createElement('h3');heading.textContent=section.split('.').slice(-3).join(' ')+' · '+points.length.toLocaleString()+' cells';heading.title=section;box.append(heading);
  const c=document.createElement('canvas');c.width=440;c.height=340;c.setAttribute('aria-label',heading.textContent+' spatial '+g+' expression');box.append(c);
  const ctx=c.getContext('2d'),context=d.sourceDataset===axolotlId?d.spatial_context:null,xs=context?context.map(p=>p[0]):rows.map(r=>r.c.spatial_x),ys=context?context.map(p=>p[1]):rows.map(r=>r.c.spatial_y),xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys);
  const scale=Math.min(390/(xmax-xmin||1),280/(ymax-ymin||1)),ox=(440-(xmax-xmin)*scale)/2,oy=(320-(ymax-ymin)*scale)/2;
  ctx.fillStyle=getComputedStyle(document.body).backgroundColor;ctx.fillRect(0,0,c.width,c.height);
  if(context){ctx.fillStyle='#88888845';for(const [x,y] of context){ctx.beginPath();ctx.arc(ox+(x-xmin)*scale,oy+(y-ymin)*scale,1.4,0,Math.PI*2);ctx.fill()}}
  for(const {c:cell,i} of points.slice().sort((a,b)=>v[a.i]-v[b.i])){
    ctx.fillStyle=v[i]>0?color(v[i],0,max||1):'#88888870';
    ctx.beginPath();ctx.arc(ox+(cell.spatial_x-xmin)*scale,oy+(cell.spatial_y-ymin)*scale,2,0,Math.PI*2);ctx.fill();
  }
  ctx.strokeStyle=getComputedStyle(document.body).color;ctx.fillStyle=ctx.strokeStyle;ctx.font='12px system-ui';
  if(context){ctx.fillText('Native coordinates',22,320)}else{const bar=scale*.5;ctx.beginPath();ctx.moveTo(22,320);ctx.lineTo(22+bar,320);ctx.stroke();ctx.fillText('0.5 mm',22,312);}
  const save=document.createElement('button');save.textContent='PNG';save.onclick=()=>{const a=document.createElement('a');a.download='VPViz-'+g+'-'+section+'.png';a.href=c.toDataURL();a.click()};box.append(save);
 }
}
function spatialParts(d){return (d.parts||[{id:d.sourceDataset,d,offset:0}]).filter(p=>spatialId(p.id))}
async function spatialRows(d,ids,symbol,seq){
 for(const p of spatialParts(d)){
  if(seq!==epoch)return;
  const host=document.createElement('section');host.className='spatial-dataset';out.append(host);
  const h=document.createElement('h2');h.textContent=datasetSources[p.id].label;host.append(h);
  if([merfishId,zhangId].includes(p.id)){
   const button=document.createElement('button');button.textContent='Compare Kim VP and Allen SI/MA';host.append(button);
   const target=document.createElement('div');host.append(target);
   button.onclick=async()=>{if(target.childNodes.length){target.replaceChildren();return}button.disabled=true;try{const a=await json('anatomy.json',p.id);drawMaskComparison(target,a)}catch(e){target.textContent=e.message}finally{button.disabled=false}};
  }
  const g=geneIndex(p.d).folded.get(symbol.trim().toLowerCase());
  if(!g){const note=document.createElement('p');note.textContent=(symbol||'Gene')+' not measured in this dataset.';host.append(note);continue}
  const local=(selectedBySource(d,ids).get(p.id)||[]).map(i=>i-p.offset);
  const v=await decodeGene(p.d,geneIndex(p.d).exact.get(g),p.id);
  if(seq!==epoch)return;
  spatialPlot(host,p.d,local,g,v);
 }
}
function drawMaskComparison(host,a){
 const q=a.qc,n=document.createElement('p');n.textContent='All anatomically annotated cells (ignores expression and slice filters). Kim VP: '+q.kim_vp.toLocaleString()+' · Allen SI/MA: '+q.allen_si_ma.toLocaleString()+' · Both: '+q.intersection.toLocaleString();host.append(n);
 const legend=document.createElement('div');for(const [name,col] of [['Both','#76c8a0'],['Kim only','#bb95ff'],['Allen SI/MA only','#f5ad57']]){const span=document.createElement('span');span.style.color=col;span.textContent='● '+name+'   ';legend.append(span)}host.append(legend);
 const grid=document.createElement('div');grid.className='spatial-grid';host.append(grid);
 for(const section of [...new Set(a.points.map(p=>p[0]))].sort()){
  const points=a.points.filter(p=>p[0]===section),box=document.createElement('div');box.className='spatial-section';grid.append(box);
  const h=document.createElement('h3');h.textContent=section+' · '+points.length.toLocaleString()+' cells';box.append(h);
  const c=document.createElement('canvas');c.width=440;c.height=340;c.setAttribute('aria-label',section+' Kim and Allen anatomical overlap');box.append(c);
  const x=points.map(p=>p[1]),y=points.map(p=>p[2]),xmin=Math.min(...x),xmax=Math.max(...x),ymin=Math.min(...y),ymax=Math.max(...y),scale=Math.min(390/(xmax-xmin||1),280/(ymax-ymin||1)),ox=(440-(xmax-xmin)*scale)/2,oy=(320-(ymax-ymin)*scale)/2,ctx=c.getContext('2d');
  ctx.fillStyle=getComputedStyle(document.body).backgroundColor;ctx.fillRect(0,0,c.width,c.height);
  for(const p of points){ctx.fillStyle=p[3]?(p[4]==='SI'||p[4]==='MA'?'#76c8a0':'#bb95ff'):'#f5ad57';ctx.beginPath();ctx.arc(ox+(p[1]-xmin)*scale,oy+(p[2]-ymin)*scale,2,0,Math.PI*2);ctx.fill()}
  ctx.strokeStyle=getComputedStyle(document.body).color;ctx.fillStyle=ctx.strokeStyle;ctx.font='12px system-ui';ctx.beginPath();ctx.moveTo(22,320);ctx.lineTo(22+scale*.5,320);ctx.stroke();ctx.fillText('0.5 mm',22,312);
 }
}
async function render(progress){$('comparisonInfo').hidden=true;syncSidebar();const n=['positive','negative'].reduce((s,id)=>s+new Set($(id).value.split(',').map(x=>x.trim()).filter(Boolean)).size,0);if($('detectionCount'))$('detectionCount').textContent=n?'('+n+' conditions)':'';if(n&&document.querySelector('.slice-genes'))document.querySelector('.slice-genes').open=true;if(!data)return;if(tab==='Cross-species'&&!compositionActive()&&!$('panel').value)showGeneWarning();const seq=++epoch,selectionKey=umapSelectionSignature();subsetUMAP.begin(data,selectionKey);status.removeAttribute('title');status.removeAttribute('aria-description');status.textContent=compositionActive()?'Counting cell classes…':'Loading expression…';try{const d=data;let slice=lastSlice;if(!slice||slice.d!==d||slice.key!==selectionKey){const filterInputs={positive:$('positive').value,negative:$('negative').value};const major=$('majorClass').value,cluster=$('cluster').value,sex=$('sex').value,sample=$('sample').value;let ids=[];for(let i=0;i<d.cells.length;i++){const c=d.cells[i];if((!major||populationClass(c,d)===major)&&(!cluster||annotationSelection(c,d)===cluster)&&(!sex||String(c.sex)===sex)&&(!sample||String(c.sample)===sample))ids.push(i)}const by=new Map();for(const [field,positive] of [['positive',true],['negative',false]]){for(const symbol of [...new Set(filterInputs[field].split(',').map(x=>x.trim()).filter(Boolean))]){const gene=resolve(symbol);if(!gene)throw Error('Filter gene not found: '+symbol);const vec=await values(gene);if(seq!==epoch)return;ids=ids.filter(i=>(vec[i]>0)===positive)}}if(seq!==epoch)return;if(selectionKey!==umapSelectionSignature()){subsetUMAP.begin(data,umapSelectionSignature());return}for(const i of ids){const g=getAnnotationGroup(d.cells[i],d);if(!by.has(g))by.set(g,[]);by.get(g).push(i)}const groups=orderedAnnotationGroups([...by.keys()]);slice={d,key:selectionKey,ids,by,groups};lastSlice=slice;datasetSlices.set(d,slice)}if(seq!==epoch)return;if(selectionKey!==umapSelectionSignature()){subsetUMAP.begin(data,umapSelectionSignature());return}const {ids,by,groups}=slice;if(typeof progress==='function'){await progress(85,'Preparing plots',false);if(seq!==epoch)return}subsetUMAP.sync(d,ids,selectionKey);if($('selectionSummary'))$('selectionSummary').innerHTML='<strong>'+ids.length.toLocaleString()+' / '+d.cells.length.toLocaleString()+'</strong> '+profileUnit(d)+' selected · '+(100*ids.length/d.cells.length).toFixed(1)+'%';if(compositionActive()){if(typeof progress==='function'){await progress(92,'Drawing composition');if(seq!==epoch)return}out.replaceChildren();out.className='composition-output';status.textContent=ids.length.toLocaleString()+' '+profileUnit(d)+' · cell composition';renderComposition(d,ids);return}if(tab==='Cross-species'&&(!ids.length||(!$('panel').value&&!resolvePlot($('gene').value)))){out.replaceChildren();out.className='sample-output';const panel=document.createElement('div');panel.className='sample-right-panel';panel.textContent=!ids.length?'No profiles in the current cell slice.':'Choose an available gene for the sample comparison.';out.append(panel);crossSpeciesDiscovery(panel,d,ids,seq);status.textContent=panel.textContent;return}if(!ids.length)throw Error('No '+profileUnit(d)+' selected');if(tab==='Spatial'){out.replaceChildren();out.className='';await spatialRows(d,ids,$('gene').value,seq);if(seq===epoch)status.textContent=ids.length.toLocaleString()+' '+profileUnit(d)+' · spatial'+(spatialParts(d).some(p=>p.id===axolotlId)?' · axolotl candidate, not validated VP':'');return}if(tab==='Find markers'){out.innerHTML='';await findGenes(d,ids,seq);return}if(tab==='Cross-species'&&$('panel').value){out.replaceChildren();status.textContent=(d.displayLabel||d.species)+' · '+ids.length.toLocaleString()+' '+profileUnit(d)+' · marker panel';status.title=d.units;await crossPanelSummaries(d,ids,seq);return}const g=resolvePlot($('gene').value);let v,genes,vs,overlayGenes,overlayVectors,unavailable=[],comparisons,comparisonVectors;if(tab==='Dot plot'){genes=[...new Set($('multi').value.split(',').map(x=>x.trim()).filter(Boolean).map(x=>resolvePlot(x)))];if(!genes.length)throw Error('No candidate genes available. Choose a different panel or enter gene symbols.');if(genes.includes(undefined))throw Error('One or more panel genes not found; check gene symbols.');if(genes.length>50)throw Error('Maximum 50 genes');vs=await Promise.all(genes.map(plotValues))}else if(tab==='UMAP'){const requested=[...new Map([$('gene').value,...$('overlayGenes').value.split(',')].map(x=>x.trim()).filter(Boolean).map(x=>[x.toLowerCase(),x])).values()];if(requested.length>3)throw Error('UMAP supports up to three genes');overlayGenes=[];unavailable=[];for(const symbol of requested){const gene=resolvePlot(symbol);if(gene){if(!overlayGenes.includes(gene))overlayGenes.push(gene)}else unavailable.push(symbol)}overlayVectors=await Promise.all(overlayGenes.map(plotValues));v=overlayVectors[0]}else{v=await plotValues(g);if(tab==='Co-expression'){comparisons=[...new Set($('second').value.split(',').map(x=>x.trim()).filter(Boolean).map(x=>{const found=resolvePlot(x);if(!found)throw Error('Comparison gene not measured in any selected dataset: '+x);return found}))].filter(x=>x!==g);if(!comparisons.length)throw Error('Enter at least one different comparison gene');if(comparisons.length>12)throw Error('Choose up to 12 comparison genes');comparisonVectors=await Promise.all(comparisons.map(plotValues))}}if(seq!==epoch)return;if(typeof progress==='function'){await progress(92,'Drawing plots');if(seq!==epoch)return}out.innerHTML='';status.textContent=(d.displayLabel||d.species)+' · '+ids.length.toLocaleString()+' '+profileUnit(d)+' · '+d.genes.length.toLocaleString()+' genes';status.title=d.units;status.setAttribute('aria-description',d.units);if(tab==='UMAP'){if(unavailable.length)status.textContent+=' · Not measured in selected datasets: '+unavailable.join(', ');out.className='plots';const colors=d.species==='harmonized'?compareClusterColors(d).colors:singleClusterColors(d);if(d.species==='harmonized'){combinedUMAP(d,ids,overlayGenes[0],v,colors,overlayGenes,overlayVectors,unavailable)}else{out.className='plots single-aligned-umaps aligned-umaps';const toolbar=document.createElement('div');toolbar.className='shared-expression-toolbar';toolbar.setAttribute('aria-label','Expression colors');out.append(toolbar);scatter(canvas(useSharedClasses()?'Shared cell classes':'Cell clusters',subsetUMAP.description(d)),ids,i=>subsetUMAP.x(d,i),i=>subsetUMAP.y(d,i),i=>colors.get(getAnnotationGroup(d.cells[i],d)));if(overlayGenes.length){let hi=0;for(const i of ids)hi=Math.max(hi,v[i]);const c=canvas(overlayGenes.length>1?overlayGenes.join(' + ')+' · Detection':overlayGenes[0]+' · Expression',subsetUMAP.description(d)+' · '+d.units+(overlayGenes.length>1?' · Detected combinations':' · Range 0–'+hi.toPrecision(3)));if(unavailable.length){const note=document.createElement('p');note.className='umap-missing';note.textContent='Not measured: '+unavailable.join(', ');c.before(note)}expressionPlot(c,d,ids,overlayGenes,overlayVectors,0,hi,expressionRange(hi),{host:toolbar,ids,rendered:false,detectionHost:out.appendChild(Object.assign(document.createElement('div'),{className:'single-expression-key'}))});}else{toolbar.hidden=true;const empty=document.createElement('div');empty.className='empty-plot';empty.textContent=unavailable.length?'Not measured: '+unavailable.join(', '):'Enter a gene to display expression';out.append(empty);}}out.insertAdjacentHTML('beforeend','<div class="legend cell-class-key">'+groups.map(g=>'<span><i class="swatch" style="background:'+colors.get(g)+'"></i>'+esc(g)+'</span>').join('')+'</div>')}else{out.className='';if(tab==='Dot plot'){dotPlot(groups,by,genes,vs)}else if(tab==='Spatial'){spatialPlot(out,d,ids,g,v)}else if(tab==='Violin'){violinPlot(g,ids,groups,by,v)}else if(tab==='Co-expression'){coexpressionPlots(d,ids,groups,by,g,v,comparisons,comparisonVectors)}else if(tab==='Cross-species'){await sampleSummaries(d,ids,g,v)}else{table(groups.map(group=>{const eligible=measuredIndices(by.get(group),[v]);return annotationSummary(eligible.length?{group,gene:g,...summarize(eligible,v),status:''}:{group,gene:g,n:0,mean:'',pct:'',status:'Not measured'})}))}}}catch(e){if(seq===epoch){out.innerHTML='';status.removeAttribute('title');status.removeAttribute('aria-description');status.textContent=e.name==='TimeoutError'?'Expression request timed out.':e.message;const retry=document.createElement('button');retry.textContent='Retry';retry.onclick=render;status.append(' ',retry)}}}
for(const name of ['UMAP','Spatial','Dot plot','Violin','Co-expression','Cross-species','Find markers','Data']){const b=document.createElement('button');b.textContent=name;if(name==='Spatial')b.hidden=true;b.classList.toggle('active',name===tab);b.onclick=()=>{tab=name;for(const x of $('tabs').children)x.classList.toggle('active',x===b);render()};$('tabs').append(b)}let speciesNames=[...sourceSpecies];const activeDatasets=new Set(['mouse']);const speciesSlider=$('speciesSlider');
const tileLabels=sampleComparisonLabels;
// Selector uses the same ordering as comparisons.
const tileOrder=[...sampleComparisonOrder];
const tileGrid=document.querySelector('.species-stops');tileGrid.querySelector('[data-species="harmonized"]').remove();
for(const id of ['ottenheimer_mouse','hmba_macaque',merfishId,zhangId,humanMerscopeId,macaqueMerscopeId]){const template=tileGrid.querySelector('[data-species="'+datasetSources[id].species+'"]');const b=template.cloneNode(true);b.dataset.species=id;tileGrid.append(b);}
tileGrid.querySelector('[data-species="rat"]').dataset.species='ottenheimer_rat';
const studyForDataset=id=>fishId(id)?fishSpecs[id].studyId:id===chickenId?'chicken':id===pogonaId?'pogona':id===axolotlId?'axolotl':id===humanMerscopeId?'human-merscope':id===macaqueMerscopeId?'macaque-merscope':id===xeniumId?'xenium':id===merfishId?'merfish':id===zhangId?'zhang':id.startsWith('ottenheimer_')?'ottenheimer':id==='human'||id==='hmba_macaque'?'hmba':'yang';
const tileById=new Map();
for(const id of tileOrder){
 const b=tileGrid.querySelector('[data-species="'+id+'"]'),study=studyForDataset(id),source=$('study-'+study).closest('.study-row');
 b.lastChild.textContent=datasetSpeciesLabel(id);
 const author=document.createElement('small');author.className='dataset-author';author.textContent=datasetAuthors[id];b.append(author);
 b.setAttribute('aria-label',tileLabels[id]);b.title=tileLabels[id]+' · '+datasetSources[id].study;
 const tile=document.createElement('div');tile.className='dataset-tile';tile.dataset.tile=id;tile.hidden=b.hidden;
 const paper=source.querySelector('.study-paper-link').cloneNode(true);paper.className='dataset-paper-link';paper.setAttribute('aria-label','Open paper for '+tileLabels[id]+' (new tab)');paper.title='Open paper · '+datasetSources[id].study;
 tile.append(b,paper);tileGrid.append(tile);tileById.set(id,{tile,b,source,paper});
}
function refreshStudies(){
 // Study metadata is retained for links and legacy share fields; it no longer gates datasets.
 const available=[...yangSpecies,...hmbaReady,...ottenheimerReady,...(xeniumReady?[xeniumId]:[]),...(merfishReady?[merfishId]:[]),...(zhangReady?[zhangId]:[]),...(humanMerscopeReady?[humanMerscopeId]:[]),...(macaqueMerscopeReady?[macaqueMerscopeId]:[])];
 sourceDatasets=tileOrder.filter(id=>available.includes(id));
 sourceSpecies=[...new Set(sourceDatasets.map(id=>datasetSources[id].species))];
 speciesNames=sourceDatasets.slice();
 speciesSlider.max=String(speciesNames.length-1);speciesSlider.disabled=speciesNames.length===1;
 tileGrid.style.setProperty('--species-columns',Math.min(5,speciesNames.length));
 for(const [id,{tile,b,source}] of tileById){
  tile.hidden=b.hidden=!speciesNames.includes(id);
  const count=$('count-'+id)?.textContent?.trim(),detail=source.querySelector('.study-detail-title')?.textContent||datasetSources[id].study;
  b.title=tileLabels[id]+' · '+detail+(count&&!count.includes('Checking')?' · '+count:'');
 }
 for(const study of ['yang','hmba','ottenheimer','xenium','merfish','zhang','human-merscope','macaque-merscope'])$('study-'+study).disabled=!sourceDatasets.some(id=>studyForDataset(id)===study);
 for(const id of activeDatasets)if(!speciesNames.includes(id))activeDatasets.delete(id);
 if(!activeDatasets.size)activeDatasets.add(speciesNames[0]);
 applyDatasetSelection();
}
function syncDatasetPicker(preferred){
 const select=$('datasetStudy'),previous=select.value,species=$('species').value;
 const available=sourceDatasets.filter(id=>datasetSources[id].species===species);
 select.innerHTML=available.map(id=>'<option value="'+esc(id)+'">'+esc(datasetSources[id].study)+'</option>').join('');
 if(available.includes(preferred))select.value=preferred;else if(available.includes(previous))select.value=previous;
 $('datasetStudyControl').hidden=true;
}
function syncDatasetNote(d){
 const sources=d.parts?.map(p=>p.id)||[d.sourceDataset],reprocessed=sources.filter(id=>id?.startsWith('ottenheimer_'));
 const note=$('datasetNote');note.replaceChildren();const spatial=hasSpatial(d);$('datasetWarningButton').textContent=sources.some(experimentalId)?'⚠ Candidate pallidum':spatial?'⚠ Targeted panel':'⚠ Reprocessed';$('datasetWarning').hidden=!reprocessed.length&&!spatial&&!sources.some(experimentalId);$('datasetWarning').dataset.open='false';$('datasetWarningButton').setAttribute('aria-expanded','false');
 if(sources.includes(merfishId)){note.append('MERFISH: 500 measured genes, one male donor, Kim atlas exact VP label 835. Allen SI/MA comparison is anatomical, not gene-filtered. ');const a=document.createElement('a');a.href=dataURL(merfishId,'provenance.json');a.textContent='Mask provenance';a.target='_blank';note.append(a,' ')}
 if(sources.includes(zhangId)){note.append('Zhang MERFISH: 1,122 measured genes, three donors (1 female, 2 male), exact Kim VP label 835. Fourth donor has no VP coverage. Coronal and sagittal sections are displayed separately. Unmeasured genes are not zero. ');const a=document.createElement('a');a.href=dataURL(zhangId,'provenance.json');a.textContent='Mask provenance';a.target='_blank';a.rel='noopener noreferrer';note.append(a,' ')}
 if(sources.includes(humanMerscopeId)){note.append('Human MERSCOPE: 299 measured transcript genes, one 50-year-old female donor. Allen manually annotated VeP polygons, not independent histological validation. DRD2, GAD1, GAD2 and INSR are not measured; unmeasured genes are not zeros. Panel normalization differs from sequencing. Cells are not independent biological replicates. ');const a=document.createElement('a');a.href=dataURL(humanMerscopeId,'provenance.json');a.textContent='Data provenance';a.target='_blank';a.rel='noopener noreferrer';note.append(a,' ')}
 if(sources.includes(macaqueMerscopeId)){note.append('Macaque MERSCOPE: 300 measured transcript genes, one 10-year-old male donor, two sections. Allen manually annotated VeP polygons, not independent histological validation. GAD1 and INSR are not measured; unmeasured genes are not zeros. Panel normalization differs from sequencing. Cells are not independent biological replicates. ');const a=document.createElement('a');a.href=dataURL(macaqueMerscopeId,'provenance.json');a.textContent='Data provenance';a.target='_blank';a.rel='noopener noreferrer';note.append(a,' ')}
 if(hasXenium(d)){note.append('Xenium: 300 measured genes, 1 donor, 6 sections. Unmeasured genes are not zeros. Detection and normalization differ from sequencing. The plots describe cells, not independent replicates. ');const a=document.createElement('a');a.href=dataURL(xeniumId,'provenance.json');a.textContent='Data provenance';a.target='_blank';a.rel='noopener noreferrer';note.append(a,' ')}
 if(!reprocessed.length)return;
 note.append('Reprocessed data: regenerated Allen labels; count/mitochondrial QC only. The authors’ final cell set and doublet exclusions are unavailable.');
 if(reprocessed.includes('ottenheimer_rat'))note.append(' Rat labels use exact-symbol matching to the mouse reference.');
 for(const id of reprocessed){const link=document.createElement('a');link.href=dataURL(id,'provenance.json');link.textContent=datasetSources[id].species+' processing details';link.target='_blank';link.rel='noopener noreferrer';note.append(' ',link)}
}
async function checkHumanAvailability(){
 try{
  const response=await fetchData(humanBase+'version.json'),release=await response.json();
  if(release.schema!==1)return;
  hmbaReady=['hmba_macaque','human'].filter(id=>{
   const item=id==='human'?release.human:release.datasets?.[id];
   return item?.verified===true&&item.region==='VeP'&&item.study==='HMBA'&&
    (id==='human'||(item.dataset_id===id&&item.species==='macaque'))&&
    Number.isSafeInteger(item.nuclei)&&item.nuclei>0&&Number.isSafeInteger(item.genes)&&item.genes>0;
  });
  if(!hmbaReady.length)return;
  for(const id of hmbaReady){const item=id==='human'?release.human:release.datasets[id],node=$('count-'+id);if(node)node.textContent=item.nuclei.toLocaleString()+(id===hmbaReady.at(-1)?' nuclei':'')}
  if($('hmba-macaque-count'))$('hmba-macaque-count').hidden=!hmbaReady.includes('hmba_macaque');
  if($('hmba-human-count'))$('hmba-human-count').hidden=!hmbaReady.includes('human');
  $('hmba-status').textContent='';refreshStudies();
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
async function checkHumanMerscopeAvailability(){
 try{const q=await (await fetchData(dataURL(humanMerscopeId,'qc.json'))).json();humanMerscopeReady=q.candidate_cells===70814&&q.source_qc_pass_cells===47047&&q.qc_pass_cells===47047&&q.genes_roundtrip_verified===299&&q.sections===3&&q.donors===1&&q.counts_match_source===true;if(humanMerscopeReady){$('count-'+humanMerscopeId).textContent=q.qc_pass_cells.toLocaleString()+' cells';refreshStudies()}}catch(e){/* optional source */}
}
async function checkMacaqueMerscopeAvailability(){
 try{const q=await (await fetchData(dataURL(macaqueMerscopeId,'qc.json'))).json();macaqueMerscopeReady=q.candidate_cells===11183&&q.source_qc_pass_cells===11032&&q.qc_pass_cells===11032&&q.genes_roundtrip_verified===300&&q.sections===2&&q.donors===1&&q.counts_match_source===true;if(macaqueMerscopeReady){$('count-'+macaqueMerscopeId).textContent=q.qc_pass_cells.toLocaleString()+' cells';refreshStudies()}}catch(e){/* optional source */}
}
async function checkXeniumAvailability(){
 try{const r=await fetchData(dataURL(xeniumId,'qc.json')),q=await r.json();xeniumReady=q.qc_pass_cells===12248&&q.genes_roundtrip_verified===300&&q.donors===1&&q.counts_match_source===true;refreshStudies()}catch(e){/* Optional dataset stays unavailable. */}
}
async function checkMerfishAvailability(){
 try{const q=await (await fetchData(dataURL(merfishId,'qc.json'))).json();merfishReady=q.kim_vp===16462&&q.intersection===12968&&q.qc_pass_cells===16440-q.zero_transcript_cells_excluded&&q.genes_roundtrip_verified===500&&q.counts_match_source===true;if(merfishReady){$('count-'+merfishId).textContent=q.qc_pass_cells.toLocaleString()+' cells';refreshStudies()}}catch(e){/* optional source */}
}
async function checkZhangAvailability(){
 try{const q=await (await fetchData(dataURL(zhangId,'qc.json'))).json();zhangReady=q.kim_vp===17615&&q.intersection===13489&&q.donors===3&&q.qc_pass_cells===17615-q.absent_raw_matrix_cells-q.zero_transcript_cells_excluded&&q.genes_roundtrip_verified===1122&&q.counts_match_source===true;if(zhangReady){$('count-'+zhangId).textContent=q.qc_pass_cells.toLocaleString()+' cells';refreshStudies()}}catch(e){/* optional source */}
}
// Show feedback before rebuilding the combined dataset. Two animation frames give
// the browser a paint opportunity; the timer also works in background tabs.
function paintStudyProgress(){
 return new Promise(resolve=>{const timer=setTimeout(resolve,100);requestAnimationFrame(()=>requestAnimationFrame(()=>{clearTimeout(timer);resolve()}))});
}
function clearStudyProgress(){
 document.querySelectorAll('.dataset-tile[aria-busy="true"]').forEach(row=>{row.removeAttribute('aria-busy');row.removeAttribute('data-study-progress');row.style.removeProperty('--study-progress')});
}
async function updateStudyProgress(seq,pct,stage,paint=true){
 if(seq!==loadEpoch)return;const rows=document.querySelectorAll('.dataset-tile[aria-busy="true"]');if(!rows.length)return;
 for(const row of rows){row.dataset.studyProgress=String(Math.round(pct));row.style.setProperty('--study-progress',Math.round(pct)+'%')}
 if(stage)status.textContent=stage+'…';
 if(paint)await paintStudyProgress();
}
function markDatasetProgress(before){
 for(const [id,{tile}] of tileById)if(before.has(id)!==activeDatasets.has(id))tile.setAttribute('aria-busy','true');
}
function syncSpeciesPicker(){
 const name=tileOrder.find(id=>activeDatasets.has(id)),i=speciesNames.indexOf(name);
 speciesSlider.value=String(Math.max(0,i));speciesSlider.setAttribute('aria-valuetext',tileLabels[name]||name);
 document.querySelectorAll('.species-stops button[data-species]').forEach(b=>b.setAttribute('aria-pressed',String(activeDatasets.has(b.dataset.species))));
 for(const study of ['yang','hmba','ottenheimer','xenium','merfish','zhang','human-merscope','macaque-merscope'])$('study-'+study).checked=[...activeDatasets].some(id=>studyForDataset(id)===study);
 const all=$('selectAllDatasets'),count=speciesNames.filter(id=>activeDatasets.has(id)).length;
 all.checked=speciesNames.length>0&&count===speciesNames.length;
 all.indeterminate=count>1&&count<speciesNames.length;
 all.disabled=speciesNames.length<=1;
}
function applyDatasetSelection(){
 const name=tileOrder.find(id=>activeDatasets.has(id));
 $('species').value=activeDatasets.size>1?'harmonized':datasetSources[name].species;
 syncDatasetPicker(name);syncSpeciesPicker();
}
function chooseSpecies(name,multi=false){
 if(!speciesNames.includes(name))return;
 const before=new Set(activeDatasets);
 if(multi){if(activeDatasets.has(name)){if(activeDatasets.size===1)return;activeDatasets.delete(name)}else activeDatasets.add(name)}
 else{if(activeDatasets.size===1&&activeDatasets.has(name))return;activeDatasets.clear();activeDatasets.add(name)}
 applyDatasetSelection();markDatasetProgress(before);load(true);
}
$('selectAllDatasets').onchange=()=>{
 const all=$('selectAllDatasets'),first=speciesNames.find(id=>activeDatasets.has(id))||speciesNames[0];
 if(!first)return;
 const before=new Set(activeDatasets);
 activeDatasets.clear();
 if(all.checked){for(const id of speciesNames)activeDatasets.add(id)}else activeDatasets.add(first);
 applyDatasetSelection();markDatasetProgress(before);load(true);
};
$('species').onchange=()=>{const id=sourceDatasets.find(id=>datasetSources[id].species===$('species').value);if(id)chooseSpecies(id)};
$('datasetStudy').onchange=()=>chooseSpecies(selectedDataset());
$('annotationScheme').onchange=()=>{hideClusterTooltips();$('cluster').value='';if(data){updatePopulationOptions(data);updateClusterOptions(data)}render()};
$('datasetWarningButton').onclick=()=>{const w=$('datasetWarning'),open=w.dataset.open!=='true';w.dataset.open=String(open);$('datasetWarningButton').setAttribute('aria-expanded',String(open))};
$('datasetWarning').addEventListener('keydown',e=>{if(e.key==='Escape'){$('datasetWarning').dataset.open='false';$('datasetWarningButton').setAttribute('aria-expanded','false');$('datasetWarningButton').blur()}});
$('downloadClassMap').onclick=downloadClassMap;
$('openClassHelp').onclick=()=>{$('downloadClassMap').disabled=!data;$('classHelpDialog').showModal()};
$('closeClassHelp').onclick=()=>$('classHelpDialog').close();
$('classHelpDialog').addEventListener('click',e=>{if(e.target!==$('classHelpDialog'))return;const r=e.target.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)e.target.close()});
speciesSlider.oninput=()=>{const name=speciesNames[Number(speciesSlider.value)];speciesSlider.setAttribute('aria-valuetext',tileLabels[name]||name)};
speciesSlider.onchange=()=>chooseSpecies(speciesNames[Number(speciesSlider.value)]);
document.querySelectorAll('.species-stops button[data-species]').forEach(b=>{
 let pointerType='';
 b.addEventListener('pointerdown',e=>{pointerType=e.pointerType});
 b.addEventListener('pointercancel',()=>{pointerType=''});
 b.onclick=e=>{
  const touch=e.pointerType==='touch'||(e.detail!==0&&pointerType==='touch')||(e.detail!==0&&!e.pointerType&&!pointerType&&matchMedia('(hover: none) and (pointer: coarse)').matches);
  pointerType='';
  chooseSpecies(b.dataset.species,touch||e.ctrlKey||e.metaKey||e.shiftKey);
 };
});
syncSpeciesPicker();$('panel').onchange=()=>{if($('panel').value&&data){applyPanel();if(['Dot plot','Violin','Cross-species'].includes(tab))render()}else{if($('panelStatus'))$('panelStatus').textContent='';if(tab==='Cross-species')render();else syncSidebar()}};$('violinPanelGene').onchange=()=>{$('gene').value=$('violinPanelGene').value;render()};$('dark').onchange=()=>{document.documentElement.style.colorScheme=$('dark').checked?'dark':'light';try{localStorage.setItem('vpviz-theme',$('dark').checked?'dark':'light')}catch{}render()};try{if(localStorage.getItem('vpviz-theme')==='light'){$('dark').checked=false;document.documentElement.style.colorScheme='light'}}catch{};for(const id of ['sex','sample']){const slider=$(id+'Slider');slider.oninput=()=>{const option=$(id).options[Number(slider.value)];$(id+'Value').textContent=option?.textContent||'All';slider.setAttribute('aria-valuetext',option?.textContent||'All')};slider.onchange=()=>{$(id).selectedIndex=Number(slider.value);syncFilterSliders();render()}};if($('clearFilters'))$('clearFilters').onclick=()=>{localSliceFilters.clear();pendingSlice=null;$('sliceTransferNote').textContent='';for(const id of ['majorClass','cluster','sex','sample','positive','negative'])$(id).value='';if(data)updateClusterOptions(data);syncFilterSliders();render()};$('majorClass').onchange=()=>{if(data)updateClusterOptions(data);render()};for(const id of ['gene','second','cluster','sex','sample','positive','negative','overlayGenes'])$(id).onchange=()=>{if(id==='gene'&&tab==='Cross-species'){$('panel').value='';$('panelStatus').textContent=''}syncFilterSliders();render()};$('multi').onchange=()=>{$('panel').value='';if($('panelStatus'))$('panelStatus').textContent='';render()};for(const id of ['gene','second','overlayGenes','positive','negative','multi']){$(id).addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$(id).blur()}})}if($('gene'))$('gene').addEventListener('input',()=>{suggestGenes($('gene').value);if(tab==='Cross-species'&&$('gene').getAttribute('aria-invalid')==='true')showGeneWarning()});initDiscoveryControls();
const shareFields=['annotationScheme','gene','overlayGenes','second','multi','panel','majorClass','cluster','sex','sample','positive','negative'];
const shareStudies=['yang','hmba','ottenheimer','xenium','merfish','zhang','human-merscope','macaque-merscope'];
const shareTabs=['UMAP','Spatial','Dot plot','Violin','Co-expression','Cross-species','Find markers','Data'];
function buildShareURL(){
 const url=new URL(location.href),p=new URLSearchParams();
 p.set('view','1');p.set('studies',shareStudies.filter(s=>[...activeDatasets].some(id=>studyForDataset(id)===s)).join(','));p.set('datasets',tileOrder.filter(id=>activeDatasets.has(id)).join(','));p.set('tab',tab);
 for(const key of shareFields)p.set(key,$(key).value);
 for(const key of ['scope','candidates','panel','reference','rank','minDetection'])p.set('marker-'+key,String(discoveryOptions[key]));
 for(const key of Object.keys(crossViewOptions))p.set('cross-'+key,$('cross-'+key)?.value??crossViewOptions[key]);
 if(tab==='Cross-species'){p.set('cross-display',crossMode);p.set('composition-denominator',compositionOptions.denominator);p.set('composition-class',compositionOptions.cellClass)}
 url.hash=p.toString();return url.href;
}
function readShareURL(){
 const p=new URLSearchParams(location.hash.slice(1));
 if(!p.has('view'))return null;
 if(p.get('view')!=='1'||location.hash.length>24000)throw Error('Unsupported or oversized shared view.');
 const list=k=>[...new Set((p.get(k)||'').split(',').filter(Boolean))];
 const studies=list('studies'),datasets=list('datasets'),wantedTab=p.get('tab');
 if(datasets.some(experimentalId)||studies.some(s=>['axolotl', 'pogona', 'chicken', 'goldfish', 'zebrafish', 'lamprey'].includes(s)))return {archived:true};
 if(!studies.length||studies.some(s=>!shareStudies.includes(s))||!datasets.length||datasets.some(id=>!Object.hasOwn(datasetSources,id))||!shareTabs.includes(wantedTab))throw Error('Invalid shared view settings.');
 return {p,studies,datasets,tab:wantedTab};
}
function restoreShareControls(view){
 const p=view.p;
 const setOption=(id,value)=>{if(value!==null&&[...$(id).options].some(o=>o.value===value))$(id).value=value};
 setOption('annotationScheme',p.get('annotationScheme'));
 for(const key of ['gene','overlayGenes','second','multi','positive','negative'])if(p.has(key))$(key).value=p.get(key);
 setOption('panel',p.get('panel'));
 const slice=Object.fromEntries(['majorClass','cluster','sex','sample','positive','negative'].map(key=>[key,p.get(key)||'']));slice.shared=useSharedClasses();pendingSlice=slice;
 const scope=p.get('marker-scope')==='genome'?'genome':'panel',preset=p.get('marker-panel')||'';
 setOption('discovery-scope',scope==='genome'?'genome':preset?'preset:'+preset:'panel');
 setOption('discovery-reference',p.get('marker-reference'));setOption('discovery-rank',p.get('marker-rank'));
 discoveryOptions.scope=$('discovery-scope').value==='genome'?'genome':'panel';discoveryOptions.panel=$('discovery-scope').value.startsWith('preset:')?$('discovery-scope').value.slice(7):'';
 discoveryOptions.candidates=p.get('marker-candidates')??discoveryOptions.candidates;$('discovery-candidates').value=discoveryOptions.candidates;
 discoveryOptions.reference=$('discovery-reference').value;discoveryOptions.rank=$('discovery-rank').value;discoveryOptions.minDetection=Math.max(0,Math.min(100,Number(p.get('marker-minDetection'))||0));$('discovery-min').value=discoveryOptions.minDetection;
 for(const key of Object.keys(crossViewOptions))if(p.has('cross-'+key))crossViewOptions[key]=p.get('cross-'+key);
 crossMode=p.get('cross-display')==='composition'?'composition':'expression';compositionOptions.denominator=p.get('composition-denominator')==='neurons'?'neurons':'all';compositionOptions.cellClass=p.get('composition-class')||'neurons';
 tab=view.tab;for(const b of $('tabs').children)b.classList.toggle('active',b.textContent===tab);
}
$('shareView').onclick=async()=>{
 if(!data||data.species==='harmonized'&&data.parts.some(p=>!activeDatasets.has(p.id)))return;
 const url=buildShareURL();$('shareURL').value=url;
 try{await navigator.clipboard.writeText(url);$('shareFeedback').textContent='Link copied';}catch(e){$('shareFeedback').textContent='Copy the link below';$('shareDialog').showModal();$('shareURL').select();}
};
$('closeShare').onclick=()=>$('shareDialog').close();
try{localStorage.removeItem('vpviz-experimental-datasets')}catch{}
async function startApp(){
 refreshStudies();
 let view;
 try{view=readShareURL();}catch(e){status.textContent=e.message;return;}
 if(view?.archived){$('archivedShareNotice').hidden=false;view=null}
 if(!view){activeDatasets.clear();for(const id of yangSpecies)activeDatasets.add(id);applyDatasetSelection();load();checkHumanAvailability();checkOttenheimerAvailability();checkXeniumAvailability();checkMerfishAvailability();checkZhangAvailability();checkHumanMerscopeAvailability();checkMacaqueMerscopeAvailability();return}
 status.textContent='Restoring shared view…';
 await Promise.all([checkHumanAvailability(),checkOttenheimerAvailability(),checkXeniumAvailability(),checkMerfishAvailability(),checkZhangAvailability(),checkHumanMerscopeAvailability(),checkMacaqueMerscopeAvailability()]);
 refreshStudies();
 if(view.datasets.some(id=>!sourceDatasets.includes(id))){status.textContent='A dataset in this shared view is unavailable. Open VPViz without the share link to continue.';return}
 activeDatasets.clear();for(const id of view.datasets)activeDatasets.add(id);applyDatasetSelection();
 restoreShareControls(view);sharedStartup=view;await load();
}
$('crossGeneMode').onclick=()=>{crossMode='expression';render()};$('crossCompositionMode').onclick=()=>{crossMode='composition';render()};$('compositionDenominator').onchange=()=>{compositionOptions.denominator=$('compositionDenominator').value;render()};$('compositionClass').onchange=()=>{compositionOptions.cellClass=$('compositionClass').value;render()};
startApp();

