/* Descriptive evolutionary-order screen. No phylogenetic or inferential statistics. */
(function(root){
'use strict';
const order={mouse:1,rat:1,marmoset:2,macaque:3,baboon:3,human:4};
const labels=['Rodents','Marmoset','Old World monkeys','Human'];
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const cap=s=>s[0].toUpperCase()+s.slice(1);
function pearson(points){
 if(points.length<3||new Set(points.map(p=>p.x)).size<3||points.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))return null;
 const mx=mean(points.map(p=>p.x)),my=mean(points.map(p=>p.y));
 let xx=0,yy=0,xy=0;
 for(const {x,y} of points){xx+=(x-mx)**2;yy+=(y-my)**2;xy+=(x-mx)*(y-my)}
 // Numerical roundoff after normalization must not produce a trend in a
 // constant gene (e.g. 0.1 vs 0.10000000000000002).
 const ys=points.map(p=>p.y),lo=Math.min(...ys),hi=Math.max(...ys);
 if(!xx||!yy||hi-lo<=8*Number.EPSILON*Math.max(Math.abs(lo),Math.abs(hi)))return null;
 return Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy)));
}
function combine(values,minSpecies=4){
 const by=new Map();
 for(const v of values){if(!Object.hasOwn(order,v.species)||!Number.isFinite(v.value))continue;if(!by.has(v.species))by.set(v.species,[]);by.get(v.species).push(v.value)}
 const points=[...by].map(([species,vs])=>({species,x:order[species],y:mean(vs),nDatasets:vs.length})).sort((a,b)=>a.x-b.x||a.species.localeCompare(b.species));
 const r=points.length>=minSpecies?pearson(points):null;
 return r===null?null:{r,points,values};
}
function histogram(rows,bins=40){
 const counts=Array(bins).fill(0);
 for(const {r} of rows)if(Number.isFinite(r)&&r>=-1&&r<=1)counts[Math.min(bins-1,Math.floor((r+1)*bins/2))]++;
 return counts;
}
const summaryCache=new WeakMap(),annotationCache=new Map();
function sourceSelection(d,ids,id){
 const part=d.parts?.find(p=>p.id===id),source=part?part.d:d;
 const selected=part?(selectedBySource(d,ids).get(id)||[]).map(i=>i-part.offset):ids;
 return {id,source,selected,species:datasetSources[id].species,lookup:foldedSourceLookup(source)};
}
function populationSources(sources,population){
 return population==='slice'?sources.filter(s=>s.selected.length):sources.map(s=>s.selected.length===s.source.cells.length?s:{...s,selected:Array.from({length:s.source.cells.length},(_,i)=>i)});
}
function geneKeys(scope,custom,sources){
 if(scope==='shared')return commonBackground(sources);
 return scope==='genome'?[...new Set(sources.flatMap(s=>[...s.lookup].filter(([,i])=>i>=0).map(([g])=>g)))]:[...new Set((scope==='custom'?custom:scope.slice(7)).split(/[\s,;]+/).map(g=>g.trim().toLowerCase()).filter(Boolean))];
}
function fullClusters(s){
 const full=new Map(),picked=new Map();
 for(const c of s.source.cells)full.set(c.cluster,(full.get(c.cluster)||0)+1);
 for(const i of s.selected){const k=s.source.cells[i].cluster;picked.set(k,(picked.get(k)||0)+1)}
 if([...picked].some(([k,n])=>n!==full.get(k)))throw Error(sampleComparisonLabels[s.id]+': the current slice splits original cell clusters. Use Whole selected datasets, a gene panel, or Custom genes.');
 return {full,picked};
}
const pooledCache=new Map();
async function pooledSummary(s){
 const key=s.id+':'+s.source.sourceManifestSHA256;
 if(pooledCache.has(key))return pooledCache.get(key);
 const task=(async()=>{
  const response=await fetch('evolution/'+encodeURIComponent(s.id)+'.json.gz',{signal:AbortSignal.timeout(20000)});
  if(!response.ok)throw Error('Precomputed summary unavailable for '+sampleComparisonLabels[s.id]+' (HTTP '+response.status+')');
  const bytes=await response.arrayBuffer();
  const p=JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text()),n=s.source.genes.length;
  if(p.version!==1||p.dataset_id!==s.id||!s.source.sourceManifestSHA256||p.source_sha256!==s.source.sourceManifestSHA256||p.n!==s.source.cells.length||!Array.isArray(p.detected)||!Array.isArray(p.sum_log1p_cp10k)||p.detected.length!==n||p.sum_log1p_cp10k.length!==n||p.detected.some(x=>!Number.isInteger(x)||x<0||x>p.n)||p.sum_log1p_cp10k.some(x=>!Number.isFinite(x)||x<0))throw Error('Precomputed summary does not match '+sampleComparisonLabels[s.id]);
  return {det:Float64Array.from(p.detected),sum:Float64Array.from(p.sum_log1p_cp10k),n:p.n,discoverySHA:p.discovery_sha256,complete:true};
 })();
 pooledCache.set(key,task);task.catch(()=>pooledCache.delete(key));return task;
}
async function genomeSummary(s,progress,current){
 const {full,picked}=fullClusters(s),key=JSON.stringify([...picked.keys()].sort());
 let cache=summaryCache.get(s.source);if(!cache){cache=new Map();summaryCache.set(s.source,cache)}
 if(cache.has(key))return cache.get(key);
 const m=await json('discovery/index.json',s.id),n=s.source.genes.length;
 if(m.version!==1||m.species!==s.source.species||!Array.isArray(m.genes)||m.genes.length!==n||m.genes.some((g,i)=>g!==s.source.genes[i])||!Array.isArray(m.clusters)||m.clusters.length!==full.size||new Set(m.clusters.map(c=>c.label)).size!==full.size||m.clusters.some(c=>c.n!==full.get(c.label)||!/^\d+\.json\.gz$/.test(c.file)))throw Error('Invalid gene summary for '+sampleComparisonLabels[s.id]);
 const needed=m.clusters.filter(c=>picked.has(c.label)),det=new Float64Array(n),sum=new Float64Array(n);
 for(let i=0;i<needed.length;i+=8){
  if(!current())throw Error('Scan cancelled');
  const batch=needed.slice(i,i+8);
  const payloads=await Promise.all(batch.map(async c=>{
   const bytes=await binary('discovery/'+c.file,s.id);
   const p=JSON.parse(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text());
   if(!Array.isArray(p.detected)||!Array.isArray(p.sum_log1p_cp10k)||p.detected.length!==n||p.sum_log1p_cp10k.length!==n||p.detected.some(x=>!Number.isInteger(x)||x<0||x>c.n)||p.sum_log1p_cp10k.some(x=>!Number.isFinite(x)||x<0))throw Error('Invalid population summary: '+c.label);
   return p;
  }));
  if(!current())throw Error('Scan cancelled');
  for(const p of payloads)for(let j=0;j<n;j++){det[j]+=p.detected[j];sum[j]+=p.sum_log1p_cp10k[j]}
  progress(Math.min(i+batch.length,needed.length),needed.length);
 }
 const result={det,sum,n:s.selected.length,complete:true};
 if(cache.size>=4)cache.delete(cache.keys().next().value);cache.set(key,result);
 return result;
}
async function customSummary(s,genes,progress,current){
 const det=new Float64Array(s.source.genes.length),sum=new Float64Array(s.source.genes.length),available=genes.map(g=>s.lookup.get(g)).filter(i=>i>=0);
 for(let start=0;start<available.length;start+=6){
  if(!current())throw Error('Scan cancelled');
  await Promise.all(available.slice(start,start+6).map(async i=>{const v=await decodeGene(s.source,i,s.id);for(const k of s.selected){if(v[k]>0)det[i]++;sum[i]+=v[k]}}));
  progress(Math.min(start+6,available.length),available.length);
 }
 return {det,sum,n:s.selected.length};
}
// Reference is the identical set of unambiguous measured symbols in every
// included assay. It is independent of the searched gene panel/cutoff.
function commonBackground(sources){
 if(!sources.length)return [];
 return [...sources[0].lookup].filter(([g,i])=>i>=0&&sources.every(s=>(s.lookup.get(g)??-1)>=0)).map(([g])=>g);
}
function backgroundFactors(sources,summaries,keys,metric){
 return sources.map((s,i)=>{
  const p=summaries[i];
  if(!p.complete||!p.n||!keys.length)throw Error('Complete summaries required for the shared background.');
  const baseline=mean(keys.map(g=>{const j=s.lookup.get(g);return metric==='mean'?p.sum[j]/p.n:100*p.det[j]/p.n}));
  if(!(baseline>0))throw Error('No detectable shared background in '+sampleComparisonLabels[s.id]);
  return baseline;
 });
}
// Midrank empirical percentiles over the same measured reference in each
// dataset. Include measured zeros; missing/ambiguous symbols remain NaN.
function percentileRanks(sources,summaries,keys,metric){
 return sources.map((s,i)=>{
  const p=summaries[i];
  if(!p.complete||!p.n||!keys.length)throw Error('Complete summaries required for relative expression percentiles.');
  const values=keys.map(g=>{const j=s.lookup.get(g);return {j,v:metric==='mean'?p.sum[j]/p.n:100*p.det[j]/p.n}});
  if(values.some(({j,v})=>!(j>=0)||!Number.isFinite(v)||v<0))throw Error('Invalid shared reference values.');
  if(!values.some(({v})=>v>0))throw Error('No detectable shared reference in '+s.id);
  values.sort((a,b)=>a.v-b.v);
  const ranks=new Float64Array(s.source.genes.length);ranks.fill(NaN);
  for(let a=0;a<values.length;){
   let b=a+1;while(b<values.length&&values[b].v===values[a].v)b++;
   const mid=50*(a+b)/values.length;
   for(let k=a;k<b;k++)ranks[values[k].j]=mid;
   a=b;
  }
  return ranks;
 });
}
// Exact expected detection after sampling a fixed number of observed
// molecules without replacement. No RNG, no upsampling.
function rarefiedDetection(count,total,depth){
 if(!Number.isInteger(count)||!Number.isInteger(total)||!Number.isInteger(depth)||count<0||count>total||depth<1||depth>total)throw Error('Invalid molecule counts for depth matching.');
 if(!count)return 0;if(count>total-depth)return 1;
 let log=0;
 if(count<depth){for(let i=0;i<count;i++)log+=Math.log1p(-depth/(total-i))}
 else{for(let i=0;i<depth;i++)log+=Math.log1p(-count/(total-i))}
 return -Math.expm1(log);
}
function countFromNormalized(value,total){
 const x=Math.expm1(value)*total/10000,count=Math.round(x);
 if(!Number.isInteger(total)||total<0||!Number.isFinite(x)||Math.abs(x-count)>1e-5||count<0||count>total)throw Error('Cannot recover integer molecule counts.');
 return count;
}
const sharedDepthCache=new WeakMap();
async function sharedPanelTotals(s,keys,progress,current){
 if(!keys.length||keys.length>1000)throw Error('Shared-panel depth matching requires 1–1,000 common measured symbols. Select a targeted assay or use transcriptome depth matching.');
 const signature=JSON.stringify([...keys].sort()),cached=sharedDepthCache.get(s.source);
 if(cached?.key===signature)return cached.totals;
 const totals=new Float64Array(s.source.cells.length),n=keys.length;
 for(let start=0;start<n;start+=4){
  if(!current())throw Error('Scan cancelled');
  const batch=keys.slice(start,start+4);
  const vectors=await Promise.all(batch.map(g=>{const i=s.lookup.get(g);if(!(i>=0))throw Error('Reference symbol not measured: '+g);return decodeGene(s.source,i,s.id)}));
  if(!current())throw Error('Scan cancelled');
  for(const v of vectors)for(let i=0;i<totals.length;i++)totals[i]+=countFromNormalized(v[i],s.source.totals[i]);
  progress(Math.min(start+batch.length,n),n);
 }
 if(totals.some((n,i)=>n>s.source.totals[i]))throw Error('Shared-panel counts exceed source molecule totals.');
 sharedDepthCache.set(s.source,{key:signature,totals});return totals;
}
function depthSelection(s,depth,totals=s.source.totals){
 return {...s,depthTotals:totals,originalN:s.selected.length,selected:s.selected.filter(i=>Number.isInteger(totals?.[i])&&totals[i]>=depth)};
}
async function depthSummaries(s,genes,depth,progress,current){
 const n=s.source.genes.length,det=new Float64Array(n),rawDet=new Float64Array(n),sum=new Float64Array(n),available=genes.map(g=>s.lookup.get(g)).filter(i=>i>=0);
 for(let start=0;start<available.length;start+=6){
  if(!current())throw Error('Scan cancelled');
  await Promise.all(available.slice(start,start+6).map(async i=>{
   const values=await decodeGene(s.source,i,s.id);
   for(const k of s.selected){
    const count=countFromNormalized(values[k],s.source.totals[k]),total=s.depthTotals?.[k]??s.source.totals[k];
    if(count){rawDet[i]++;det[i]+=rarefiedDetection(count,total,depth)}
   }
  }));progress(Math.min(start+6,available.length),available.length);
 }
 return {adjusted:{det,sum,n:s.selected.length},observed:{det:rawDet,sum,n:s.selected.length}};
}
function scoreGenes(sources,summaries,keys,metric,minSpecies,floor,factors=null,floorSummaries=summaries,transforms=null){
 const rows=[];
 for(const key of keys){
  const values=[];
  for(let i=0;i<sources.length;i++){
   const s=sources[i],idx=s.lookup.get(key),p=summaries[i];
   if(idx==null||idx<0||!p.n)continue;
   const val=transforms?transforms[i][idx]:metric==='mean'?p.sum[idx]/p.n:100*p.det[idx]/p.n;
   if(!Number.isFinite(val))continue;
   values.push({id:s.id,species:s.species,value:val/(factors?factors[i]:1),detPct:100*floorSummaries[i].det[idx]/floorSummaries[i].n});
  }
  if(!values.length||Math.max(...values.map(v=>v.detPct))<floor||transforms&&!values.some(v=>v.detPct>0))continue;
  const row=combine(values,minSpecies);if(row)rows.push({gene:key.toUpperCase(),...row});
 }
 return rows.sort((a,b)=>b.r-a.r||a.gene.localeCompare(b.gene));
}
function canvas(parent,w,h,description){
 const c=document.createElement('canvas');c.width=w;c.height=h;c.setAttribute('role','img');c.setAttribute('aria-label',description);parent.append(c);
 const ctx=c.getContext('2d');ctx.fillStyle=getComputedStyle(document.body).color;ctx.strokeStyle=ctx.fillStyle;ctx.font='13px sans-serif';return {c,ctx,fg:ctx.fillStyle};
}
function drawHistogram(parent,rows,cut,direction,maxCount=0){
 parent.replaceChildren();
 const bins=histogram(rows),{c,ctx,fg}=canvas(parent,720,210,'Histogram of Pearson correlations for '+rows.length+' genes, from -1 to 1.');
 c.dataset.histogram=JSON.stringify(bins);
 const l=55,r=700,t=22,b=164,max=Math.max(1,maxCount,...bins),x=v=>l+(v+1)*(r-l)/2,y=v=>b-v*(b-t)/max;
 for(let i=0;i<bins.length;i++){
  const mid=-1+(i+.5)*2/bins.length,pass=direction==='negative'?mid<=-cut:direction==='both'?Math.abs(mid)>=cut:mid>=cut;
  ctx.fillStyle=pass?'#a99af2':'#73808e';ctx.fillRect(x(-1+i*2/bins.length)+1,y(bins[i]),(r-l)/bins.length-1,b-y(bins[i]));
 }
 ctx.strokeStyle=fg;ctx.beginPath();ctx.moveTo(l,t);ctx.lineTo(l,b);ctx.lineTo(r,b);ctx.stroke();
 ctx.fillStyle=fg;ctx.textAlign='center';for(const v of [-1,-.5,0,.5,1])ctx.fillText(v.toFixed(1),x(v),b+17);
 ctx.fillText('Pearson R', (l+r)/2,202);ctx.textAlign='right';ctx.fillText('0',l-5,b);ctx.fillText(max.toLocaleString(),l-5,t+4);
 ctx.save();ctx.translate(13,(t+b)/2);ctx.rotate(-Math.PI/2);ctx.textAlign='center';ctx.fillText('Genes',0,0);ctx.restore();
 ctx.strokeStyle='#a99af2';ctx.setLineDash([4,3]);for(const v of direction==='both'?[-cut,cut]:[direction==='negative'?-cut:cut]){ctx.beginPath();ctx.moveTo(x(v),t);ctx.lineTo(x(v),b);ctx.stroke()}ctx.setLineDash([]);
}
function scatter(parent,row,metric,normalization='observed'){
 const unit=normalization==='percentile'?'Shared-gene percentile':normalization==='background'?'Fold of shared gene mean':['depth','panelDepth'].includes(normalization)?'Expected detected profiles (%)':metric==='mean'?'Mean log1p(CP10K)':'Detected profiles (%)';
 const {c,ctx,fg}=canvas(parent,720,280,row.gene+' · '+unit+' by species rank; Pearson R '+row.r.toFixed(3));
 c.dataset.points=JSON.stringify(row.points);
 const l=64,r=688,t=20,b=222,lim=normalization==='percentile'?100:Math.max(0.001,...row.values.map(v=>v.value))*1.12,x=v=>l+35+(v-1)*(r-l-70)/3,y=v=>b-v*(b-t)/lim;
 ctx.strokeStyle=fg;ctx.beginPath();ctx.moveTo(l,t);ctx.lineTo(l,b);ctx.lineTo(r,b);ctx.stroke();
 ctx.fillStyle=fg;ctx.textAlign='right';for(let j=0;j<=4;j++)ctx.fillText(Number((lim*j/4).toPrecision(3)),l-6,y(lim*j/4)+4);
 ctx.textAlign='center';for(let j=1;j<=4;j++)ctx.fillText(labels[j-1],x(j),b+17);
 ctx.fillText('Species-order proxy (not a complexity measurement)',(l+r)/2,b+44);
 ctx.save();ctx.translate(15,(t+b)/2);ctx.rotate(-Math.PI/2);ctx.fillText(unit,0,0);ctx.restore();
 const mx=mean(row.points.map(p=>p.x)),my=mean(row.points.map(p=>p.y));
 const slope=row.points.reduce((s,p)=>s+(p.x-mx)*(p.y-my),0)/row.points.reduce((s,p)=>s+(p.x-mx)**2,0);
 const minX=Math.min(...row.points.map(p=>p.x)),maxX=Math.max(...row.points.map(p=>p.x));
 ctx.save();ctx.beginPath();ctx.rect(l,t,r-l,b-t);ctx.clip();ctx.strokeStyle='#a99af2';ctx.setLineDash([5,4]);ctx.beginPath();ctx.moveTo(x(minX),y(my+slope*(minX-mx)));ctx.lineTo(x(maxX),y(my+slope*(maxX-mx)));ctx.stroke();ctx.restore();
 for(const v of row.values){ctx.globalAlpha=.55;ctx.fillStyle=sampleComparisonColors[v.id]||'#a99af2';ctx.beginPath();ctx.arc(x(order[v.species]),y(v.value),4,0,2*Math.PI);ctx.fill()}
 ctx.globalAlpha=1;
 const speciesColor={mouse:'#a99af2',rat:'#588ce6',marmoset:'#d9b84c',macaque:'#55bfae',baboon:'#e99b55',human:'#e46c8b'};
 for(const p of row.points){ctx.fillStyle=speciesColor[p.species]||'#a99af2';ctx.beginPath();ctx.moveTo(x(p.x),y(p.y)-7);ctx.lineTo(x(p.x)+7,y(p.y));ctx.lineTo(x(p.x),y(p.y)+7);ctx.lineTo(x(p.x)-7,y(p.y));ctx.closePath();ctx.fill();ctx.strokeStyle=fg;ctx.stroke()}
}
function geneAnnotation(gene,target){
 target.replaceChildren();
 const text=document.createElement('p');text.textContent='Loading human gene annotation…';target.append(text);
 const link=document.createElement('a');link.href='https://www.ncbi.nlm.nih.gov/gene/?term='+encodeURIComponent(gene+'[sym] AND Homo sapiens[orgn]');link.target='_blank';link.rel='noopener noreferrer';link.textContent='NCBI Gene';target.append(link);
 if(!annotationCache.has(gene)){
  const url='https://mygene.info/v3/query?'+new URLSearchParams({q:'symbol:'+gene,species:'human',fields:'symbol,name,summary,entrezgene',size:'10'});
  annotationCache.set(gene,fetch(url,{signal:AbortSignal.timeout(12000)}).then(r=>{if(!r.ok)throw Error('Annotation unavailable');return r.json()}).then(j=>j.hits?.find(x=>String(x.symbol).toUpperCase()===gene)||null).catch(()=>{annotationCache.delete(gene);return null}));
 }
 annotationCache.get(gene).then(hit=>{
  if(!target.isConnected)return;
  if(!hit){text.textContent='No exact human gene annotation available. Check NCBI Gene.';return}
  text.textContent=(hit.name||hit.symbol)+(hit.summary?' — '+hit.summary:' (No function summary supplied.)')+' · Human reference annotation via MyGene.info; not evidence for VP-specific function.';
  if(hit.entrezgene)link.href='https://www.ncbi.nlm.nih.gov/gene/'+encodeURIComponent(hit.entrezgene);
 });
}
function renderQC(host,sources,summaries,shared,factors,metric,normalization,target){
 host.replaceChildren();host.hidden=false;
 const title=document.createElement('summary');title.textContent='Dataset QC & shared background';host.append(title);
 const note=document.createElement('p');note.textContent=shared.length.toLocaleString()+' common unambiguous measured symbols (not verified orthologs). Background uses their arithmetic mean; percentile uses their midranks. Both are independent of the gene panel. Targeted assays can give a biased reference set; use Sequencing only for transcriptome-wide interpretation. Total molecules are assay-specific; they are not absolute cellular RNA.'+(['depth','panelDepth'].includes(normalization)?' QC describes profiles retained at '+target+' '+(normalization==='panelDepth'?'shared-panel ':'')+'molecules or more.':'');host.append(note);
 const wrap=document.createElement('div');wrap.style.overflowX='auto';const table=document.createElement('table');wrap.append(table);host.append(wrap);
 const head=table.createTHead().insertRow();for(const text of ['Dataset','Profiles used',normalization==='panelDepth'?'Median panel molecules':'Median molecules','Genes/profile (mean)','Shared detection (%)',...(factors?['Background mean']:[])]){const th=document.createElement('th');th.textContent=text;head.append(th)}
 const body=table.createTBody();
 for(let i=0;i<sources.length;i++){
  const s=sources[i],p=summaries[i],totals=s.selected.map(k=>(s.depthTotals||s.source.totals)?.[k]).filter(x=>Number.isFinite(x)).sort((a,b)=>a-b),mid=Math.floor(totals.length/2),median=totals.length?(totals.length%2?totals[mid]:(totals[mid-1]+totals[mid])/2):null;
  const detected=p.complete&&p.n?p.det.reduce((a,b)=>a+b,0)/p.n:null;
  const common=p.complete&&p.n&&shared.length?100*mean(shared.map(g=>p.det[s.lookup.get(g)]/p.n)):null;
  const values=[sampleComparisonLabels[s.id],p.n.toLocaleString()+(s.originalN!=null?' / '+s.originalN.toLocaleString():''),median==null?'—':median.toLocaleString(undefined,{maximumFractionDigits:1}),detected==null?'—':detected.toFixed(1),common==null?'—':common.toFixed(2),...(factors?[factors[i].toPrecision(4)]:[])];
  const tr=body.insertRow();for(const v of values)tr.insertCell().textContent=v;
 }
 if(summaries.some(p=>!p.complete)){const p=document.createElement('p');p.textContent='— Full gene-detection QC is unavailable for partial gene scans; use a whole-dataset all-gene or background-adjusted scan.';host.append(p)}
 if(shared.length){const b=document.createElement('button');b.textContent='Download shared background symbols';b.onclick=()=>{const url=URL.createObjectURL(new Blob([shared.map(g=>g.toUpperCase()).join('\n')],{type:'text/plain'})),a=document.createElement('a');a.href=url;a.download='VPViz-shared-background.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};host.append(b)}
}
function render(panel,d,ids,seq,options){
 const section=document.createElement('details');section.className='cross-discovery evolution-discovery';section.open=true;panel.after(section);
 const heading=document.createElement('summary');heading.textContent='Evolutionary expression trends';section.append(heading);
 const note=document.createElement('p');note.textContent='Pearson R across species means · exploratory species order, not measured complexity.';section.append(note);
 const controls=document.createElement('div');controls.className='cross-discovery-controls';section.append(controls);
 const add=(label,id,el)=>{const box=document.createElement('label');box.textContent=label;el.id=id;box.append(el);controls.append(box);return el};
 const sel=(label,id,items,value)=>{const el=add(label,id,document.createElement('select'));el.append(...items.map(([name,v])=>new Option(name,v)));el.value=items.some(i=>i[1]===value)?value:items[0][1];return el};
 const scope=sel('Genes','cross-scope',[['All measured genes','genome'],['Shared measured genes only','shared'],['Custom genes','custom']],options.scope);
 const presets=document.createElement('optgroup');presets.label='Gene panels';
 for(const o of document.getElementById('panel').options)if(o.value)presets.append(new Option(o.textContent,'preset:'+o.value));
 scope.append(presets);if([...scope.options].some(o=>o.value===options.scope))scope.value=options.scope;
 const population=sel('Population','cross-population',[['Whole selected datasets','whole'],['Current cell slice','slice']],options.population);
 const custom=add('Gene symbols','cross-custom',document.createElement('input'));custom.value=options.custom;custom.placeholder='INSR, GLP1R, DRD2';
 const assay=sel('Assays','cross-assay',[['All selected assays','all'],['Sequencing only','seq']],options.assay);
 const metric=sel('Expression','cross-metric',[['Detection (% profiles)','detection'],['Mean log1p(CP10K)','mean']],options.metric);
 const norm=sel('Normalization','cross-normalization',[['Background-adjusted','background'],['Relative expression percentile','percentile'],['Observed expression','observed'],['Transcriptome depth matching','depth'],['Shared-panel depth matching','panelDepth']],options.normalization);
 const depth=add('Molecules per profile','cross-depth',document.createElement('input'));depth.type='number';depth.min='100';depth.max='10000';depth.step='100';depth.value=options.depth||'1000';
 const panelDepth=add('Shared-panel molecules per profile','cross-panelDepth',document.createElement('input'));panelDepth.type='number';panelDepth.min='1';panelDepth.max='10000';panelDepth.step='1';panelDepth.value=options.panelDepth||'20';
 const min=sel('Minimum species','cross-minSpecies',[['4 species','4'],['5 species','5'],['6 species','6'],['3 species','3']],options.minSpecies);
 const floor=add('Min. detection in any dataset (%)','cross-floor',document.createElement('input'));floor.type='number';floor.min='0';floor.max='100';floor.step='.1';floor.value=options.floor;
 const run=document.createElement('button');run.id='evolution-run';run.textContent='Scan genes';controls.append(run);
 const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Cancel';cancel.hidden=true;controls.append(cancel);
 const statusBox=document.createElement('div');statusBox.className='evolution-status';section.append(statusBox);
 const progress=document.createElement('p');progress.id='evolution-progress';progress.setAttribute('role','status');progress.setAttribute('aria-live','polite');statusBox.append(progress);
 const meter=document.createElement('progress');meter.max=1;meter.hidden=true;statusBox.append(meter);
 const qc=document.createElement('details');qc.className='evolution-method';qc.hidden=true;section.append(qc);
 const results=document.createElement('div');results.className='evolution-results';section.append(results);
 const details=document.createElement('details');details.className='evolution-method';const summary=document.createElement('summary');summary.textContent='Methods & limitations';details.append(summary);const method=document.createElement('p');details.append(method);section.append(details);
 const allSources=crossSelectedDatasets(d).map(id=>sourceSelection(d,ids,id)),wholeSources=populationSources(allSources,'whole'),sliceSources=populationSources(allSources,'slice');
 let generation=0,autoTimer=null,busy=false;
 function sources(){return (population.value==='slice'?sliceSources:wholeSources).filter(s=>assay.value==='all'||!spatialId(s.id))}
 const whole=selected=>selected.every(s=>s.selected.length===s.source.cells.length);
 function sync(){
  custom.parentElement.hidden=scope.value!=='custom';
  if(['depth','panelDepth'].includes(norm.value)){metric.value='detection';metric.disabled=true}else metric.disabled=false;
  depth.parentElement.hidden=norm.value!=='depth';panelDepth.parentElement.hidden=norm.value!=='panelDepth';
  if(metric.value==='mean'||norm.value==='depth'){assay.value='seq';assay.disabled=true}else assay.disabled=false;
  for(const [key,el] of Object.entries({scope,population,custom,assay,metric,normalization:norm,depth,panelDepth,minSpecies:min,floor}))options[key]=el.value;
  const selected=sources(),species=[...new Set(selected.map(s=>s.species))],enough=species.length>=Number(min.value)&&new Set(species.map(s=>order[s])).size>=3;
  let blocked='';
  if(enough&&population.value==='slice'&&(['genome','shared'].includes(scope.value)||['background','percentile'].includes(norm.value))&&!whole(selected)&&!['depth','panelDepth'].includes(norm.value)){
   try{selected.forEach(fullClusters)}catch(err){blocked=['background','percentile'].includes(norm.value)?'Background and percentile normalization require complete original clusters. Use Whole selected datasets or Observed / Depth-matched expression for a partial slice.':err.message}
  }
  if(norm.value==='depth'&&['genome','shared'].includes(scope.value))blocked='Transcriptome depth matching requires a gene panel or Custom genes; genome-wide counts are not precomputed.';
  if(norm.value==='panelDepth'&&enough){const n=commonBackground(selected).length;if(!n||n>1000)blocked='Shared-panel matching requires 1–1,000 common genes. Include a targeted assay, or choose transcriptome depth matching.'}
  if(['background','percentile'].includes(norm.value)&&enough&&commonBackground(selected).length<30)blocked='Fewer than 30 shared gene symbols. Use sequencing only, fewer datasets, or Observed expression.';
  run.disabled=busy||!enough||!!blocked;cancel.hidden=!busy;
  run.textContent=whole(selected)&&!['depth','panelDepth'].includes(norm.value)?'Refresh histogram':'Scan genes';
  method.textContent='Order: rodents = 1, marmoset = 2, macaque/baboon = 3, human = 4. Pooled profiles within dataset; equal dataset weight within species. Unmeasured/ambiguous symbols excluded, never zero. At least 3 order levels and the chosen species minimum required. Whole selected datasets ignores all cell filters, including sample, sex and gene detection. Current cell slice respects them. All-gene, background-adjusted and percentile slice scans require complete original clusters. Observed and depth-matched panels/custom genes support partial clusters. Background adjustment divides by the mean over the same unambiguous measured symbols in every selected dataset (not verified orthologs or absolute RNA). Relative expression percentile ranks each gene within its dataset using the identical common measured reference (midranks for tied values, including zeros); only shared symbols have percentiles. Genes undetected in every dataset have no percentile R. It measures relative standing, not absolute abundance. Depth matching uses exact expected detection after sampling the chosen molecule count without replacement; profiles below that count are excluded. Shared-panel mode counts only identical measured symbols, excludes genes outside that panel and includes spatial assays; maximum 1,000 shared symbols. The observed comparison uses the same retained profiles. Neither approach removes all study, assay or cell-composition effects. Assay, study, anatomy and cell composition may confound trends; no significance or phylogenetic inference.';
  if(!enough&&!busy)progress.textContent='Select more species spanning at least 3 order levels ('+species.length+' species selected).';
  if(blocked&&!busy)progress.textContent=blocked;
  return enough&&!blocked;
 }
 function reset(){
  generation++;busy=false;clearTimeout(autoTimer);meter.hidden=true;progress.textContent='';results.replaceChildren();qc.replaceChildren();qc.hidden=true;
  if(sync()&&scope.value!=='custom'&&whole(sources())&&!['depth','panelDepth'].includes(norm.value))autoTimer=setTimeout(()=>scan(true),100);
  else if(!run.disabled)progress.textContent='Ready · '+sources().length+' datasets · '+(population.value==='whole'?'Whole selected datasets (cell filters ignored)':'Current cell slice')+'. Select '+run.textContent+'.';
 }
 for(const el of [scope,population,assay,metric,depth,panelDepth,min,floor])el.onchange=reset;norm.onchange=()=>{if(norm.value==='panelDepth')assay.value='all';reset()};custom.oninput=()=>{options.custom=custom.value;if(scope.value==='custom')reset()};
 cancel.onclick=()=>{generation++;clearTimeout(autoTimer);busy=false;meter.hidden=true;sync();progress.textContent='Scan cancelled. Select '+run.textContent+' to try again.'};
 async function scan(automatic=false){
  if(!section.isConnected||seq!==epoch||!sync()||busy)return;
  clearTimeout(autoTimer);
  const token=++generation;busy=true;sync();results.replaceChildren();qc.replaceChildren();qc.hidden=true;const current=()=>token===generation&&seq===epoch&&section.isConnected;
  let selected=sources();const normalization=norm.value,isDepth=['depth','panelDepth'].includes(normalization),target=normalization==='panelDepth'?Math.max(1,Math.min(10000,Math.round(Number(panelDepth.value)||20))):Math.max(100,Math.min(10000,Math.round(Number(depth.value)||1000))),minSpecies=Number(min.value),measurement=metric.value,threshold=Math.max(0,Math.min(100,Number(floor.value)||0)),fast=whole(selected)&&!isDepth,scopeValue=scope.value,populationLabel=population.value==='whole'?'Whole selected datasets (cell filters ignored)':'Current cell slice';floor.value=threshold;options.floor=String(threshold);if(normalization==='panelDepth'){panelDepth.value=target;options.panelDepth=String(target)}else if(normalization==='depth'){depth.value=target;options.depth=String(target)}
  run.textContent='Loading…';progress.textContent=fast?'Loading precomputed summaries · '+populationLabel+' · 0 / '+selected.length+' datasets':'Preparing scan · '+populationLabel+' · '+selected.length+' datasets';meter.hidden=false;meter.value=0;meter.max=selected.length;
  // Give the status and progress meter time to paint before allocating arrays.
  await new Promise(resolve=>setTimeout(resolve,0));
  try{
   const reference=normalization==='panelDepth'?commonBackground(selected):null;
   if(isDepth){
    if(reference){const prepared=[];for(const s of selected){const totals=await sharedPanelTotals(s,reference,(a,b)=>{if(current())progress.textContent='Loading shared panel counts · '+sampleComparisonLabels[s.id]+' · '+a+' / '+b+' genes'},current);if(!current())return;prepared.push(depthSelection(s,target,totals))}selected=prepared}else selected=selected.map(s=>depthSelection(s,target));
    if(selected.some(s=>!s.selected.length))throw Error('No profiles meet the depth in '+selected.filter(s=>!s.selected.length).map(s=>sampleComparisonLabels[s.id]).join(', ')+'. Lower the target or deselect those datasets.');
   }
   const requestedKeys=geneKeys(scopeValue,custom.value,selected),keys=reference?requestedKeys.filter(g=>reference.includes(g)):requestedKeys;
   if(!keys.length||scopeValue==='custom'&&requestedKeys.length>300)throw Error(reference?'No selected genes in the common panel, or too many custom genes (maximum 300).':'Enter 1–300 custom genes.');
   if(!current())return;
   const summaries=[],observedSummaries=[];
   const needsAll=['genome','shared'].includes(scopeValue)||['background','percentile'].includes(normalization);
   if(isDepth){
    for(let i=0;i<selected.length;i++){
     const s=selected[i],update=(a,b)=>{if(current()){meter.value=i+(b?a/b:0);progress.textContent='Depth matching · '+sampleComparisonLabels[s.id]+' · '+a+' / '+b+' genes'}};
     const pair=await depthSummaries(s,keys,target,update,current);if(!current())return;summaries.push(pair.adjusted);observedSummaries.push(pair.observed);meter.value=i+1;
    }
   }else if(fast){
    let done=0;
    for(let i=0;i<selected.length;i+=4){
     const batch=selected.slice(i,i+4);
     const loaded=await Promise.all(batch.map(async s=>{
      let p;
      try{p=await pooledSummary(s)}catch(err){
       if(!current()||(automatic&&needsAll))throw err;
       progress.textContent='Precomputed summary unavailable · downloading original clusters for '+sampleComparisonLabels[s.id];
       const update=(a,b)=>{if(current())progress.textContent='Fallback · '+sampleComparisonLabels[s.id]+' · '+a+' / '+b+' summaries'};
       p=await (needsAll?genomeSummary(s,update,current):customSummary(s,keys,update,current));
      }
      if(current()){meter.value=++done;progress.textContent='Loading summaries · '+done+' / '+selected.length+' datasets.'}
      return p;
     }));
     if(!current())return;summaries.push(...loaded);
    }
   }else{
    if(needsAll)selected.forEach(fullClusters);
    for(let i=0;i<selected.length;i++){
     const s=selected[i],update=(done,total)=>{if(current()){meter.value=i+(total?done/total:0);progress.textContent='Dataset '+(i+1)+' / '+selected.length+' · '+sampleComparisonLabels[s.id]+' · '+done+' / '+total+' summaries'}};
     update(0,0);summaries.push(await (needsAll?genomeSummary(s,update,current):customSummary(s,keys,update,current)));
     if(!current())return;meter.value=i+1;
    }
   }
   progress.textContent='Calculating Pearson R for '+keys.length.toLocaleString()+' genes…';meter.removeAttribute('value');
   await new Promise(resolve=>setTimeout(resolve,0));if(!current())return;
   const raw=isDepth?observedSummaries:summaries;
   const shared=commonBackground(selected),sharedSet=new Set(shared);
   let factors=null,ranks=null;
   if(!isDepth&&shared.length>=30&&summaries.every(p=>p.complete)){
    // Observed scans still work if the optional normalizations are undefined.
    try{factors=backgroundFactors(selected,summaries,shared,measurement)}catch(err){if(normalization==='background')throw err}
    try{ranks=percentileRanks(selected,summaries,shared,measurement)}catch(err){if(normalization==='percentile')throw err}
   }
   if(normalization==='background'&&!factors||normalization==='percentile'&&!ranks)throw Error('Complete summaries and at least 30 detectable shared symbols are required for this normalization.');
   const observed=scoreGenes(selected,raw,keys,measurement,minSpecies,threshold);
   const background=factors?scoreGenes(selected,summaries,keys,measurement,minSpecies,threshold,factors,raw):null;
   const percentile=ranks?scoreGenes(selected,summaries,keys.filter(g=>sharedSet.has(g)),measurement,minSpecies,threshold,null,raw,ranks):null;
   const rows=normalization==='observed'?observed:normalization==='background'?background:normalization==='percentile'?percentile:scoreGenes(selected,summaries,keys,measurement,minSpecies,threshold,null,raw);
   const sharedRows=rs=>rs.filter(r=>sharedSet.has(r.gene.toLowerCase()));
   const observedComparison=normalization==='percentile'?sharedRows(observed):observed;
   const comparison=background&&percentile?{observed,background,percentile,keys:scopeValue==='genome'||scopeValue==='shared'?null:requestedKeys,referenceCount:shared.length}:null;
   renderQC(qc,selected,raw,shared,factors,measurement,normalization,target);
   if(!current())return;
   progress.textContent=rows.length.toLocaleString()+' genes with defined R · '+selected.length+' datasets · '+new Set(selected.map(s=>s.species)).size+' species'+' · '+populationLabel;
   showResults(results,rows,measurement,options,{normalization,observed:normalization==='observed'?null:observedComparison,background:normalization==='percentile'&&background?sharedRows(background):null,backgroundCount:shared.length,depth:target,comparison});
  }catch(e){if(current())progress.textContent=(e.message||'Scan failed')+(automatic?' · Select Refresh histogram to retry (original summaries may be slower).':'')}finally{if(current()){busy=false;meter.hidden=true;sync()}}
 }
 run.onclick=()=>scan(false);reset();
}
function comparisonRows(comparison){
 const maps=['observed','background','percentile'].map(k=>new Map(comparison[k].map(r=>[r.gene,r])));
 const keys=comparison.keys?comparison.keys.map(g=>g.toUpperCase()):[...new Set(maps.flatMap(m=>[...m.keys()]))];
 return keys.map(gene=>{
  const [o,b,p]=maps.map(m=>m.get(gene));
  return {gene,observed:o?.r,background:b?.r,percentile:p?.r,delta:o&&p?p.r-o.r:undefined,observedSpecies:o?.points.length,backgroundSpecies:b?.points.length,percentileSpecies:p?.points.length};
 }).sort((a,b)=>a.gene.localeCompare(b.gene));
}
function renderComparison(root,comparison,metric,population){
 if(!comparison)return;
 const rows=comparisonRows(comparison),section=document.createElement('details');section.className='evolution-method evolution-normalization-comparison';section.open=!!comparison.keys;root.append(section);
 const summary=document.createElement('summary');summary.textContent='Compare normalizations · '+rows.length.toLocaleString()+' genes';section.append(summary);
 const note=document.createElement('p');note.textContent='Same dataset selections, expression metric and detection floor; '+comparison.referenceCount.toLocaleString()+' shared reference symbols. Percentiles require measurement in every dataset. ΔR = percentile R − observed R. — = undefined, unmeasured, or below detection/species requirements. All selected panel/custom genes are shown, independent of the hit cutoff.';section.append(note);
 const controls=document.createElement('div');controls.className='cross-discovery-controls';section.append(controls);
 const search=document.createElement('input');search.placeholder='Find gene in comparison';search.setAttribute('aria-label','Find gene in normalization comparison');
 const prev=document.createElement('button'),next=document.createElement('button'),pageLabel=document.createElement('span'),download=document.createElement('button');
 prev.textContent='Previous';next.textContent='Next';download.textContent='Download comparison CSV';controls.append(search,prev,pageLabel,next,download);
 const wrap=document.createElement('div');wrap.style.overflowX='auto';section.append(wrap);
 const table=document.createElement('table'),head=table.createTHead().insertRow();for(const label of ['Gene','Observed R','Background R','Percentile R','ΔR']){const th=document.createElement('th');th.textContent=label;head.append(th)}const body=table.createTBody();wrap.append(table);
 let page=0;const fmt=v=>Number.isFinite(v)?v.toFixed(3):'—';
 function paint(){
  const matches=rows.filter(r=>r.gene.includes(search.value.trim().toUpperCase())),pages=Math.max(1,Math.ceil(matches.length/25));page=Math.max(0,Math.min(page,pages-1));body.replaceChildren();
  for(const row of matches.slice(page*25,(page+1)*25)){const tr=body.insertRow();for(const v of [row.gene,fmt(row.observed),fmt(row.background),fmt(row.percentile),fmt(row.delta)])tr.insertCell().textContent=v}
  pageLabel.textContent=(page+1)+' / '+pages+' · '+matches.length.toLocaleString()+' genes';prev.disabled=page===0;next.disabled=page+1>=pages;
 }
 search.oninput=()=>{page=0;paint()};prev.onclick=()=>{page--;paint()};next.onclick=()=>{page++;paint()};paint();
 download.onclick=()=>{
  const q=x=>'"'+String(x??'').replace(/"/g,'""')+'"';
  const csv=[['gene','observed_r','background_r','percentile_r','delta_percentile_minus_observed','observed_n_species','background_n_species','percentile_n_species','metric','population','reference_symbols'],...rows.map(r=>[r.gene,r.observed,r.background,r.percentile,r.delta,r.observedSpecies,r.backgroundSpecies,r.percentileSpecies,metric,population,comparison.referenceCount])].map(r=>r.map(q).join(',')).join('\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})),a=document.createElement('a');a.href=url;a.download='VPViz-normalization-comparison.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
}
function showResults(root,rows,metric,options,comparison={}){
 const population=options.population==='slice'?'current_slice':'whole_datasets',normalization=comparison.normalization||'observed';
 root.replaceChildren();
 const observedRows=comparison.observed,observedByGene=new Map((observedRows||[]).map(r=>[r.gene,r]));
 let rawHist=null,backgroundHist=null;
 if(observedRows){
  const heading=document.createElement('h3');heading.textContent='Observed expression'+(normalization==='percentile'?' (shared candidates)':'')+' · '+observedRows.length.toLocaleString()+' genes';root.append(heading);
  rawHist=document.createElement('div');rawHist.className='evolution-hist';root.append(rawHist);
 }
 if(comparison.background){
  const heading=document.createElement('h3');heading.textContent='Background-adjusted (shared candidates) · '+comparison.background.length.toLocaleString()+' genes';root.append(heading);
  backgroundHist=document.createElement('div');backgroundHist.className='evolution-hist';root.append(backgroundHist);
 }
 const heading=document.createElement('h3');heading.textContent=(normalization==='percentile'?'Relative expression percentile · '+comparison.backgroundCount.toLocaleString()+' shared symbols':normalization==='background'?'Background-adjusted · '+comparison.backgroundCount.toLocaleString()+' shared symbols':['depth','panelDepth'].includes(normalization)?(normalization==='panelDepth'?'Shared-panel depth-matched ('+comparison.backgroundCount+' symbols)':'Transcriptome depth-matched')+' · '+comparison.depth.toLocaleString()+' molecules/profile':'Observed expression')+' · '+rows.length.toLocaleString()+' genes';root.append(heading);
 const hist=document.createElement('div');hist.className='evolution-hist';root.append(hist);
 function paintHistograms(threshold,direction){
  const maxCount=Math.max(1,...histogram(rows),...(observedRows?histogram(observedRows):[]),...(comparison.background?histogram(comparison.background):[]));
  if(rawHist)drawHistogram(rawHist,observedRows,threshold,direction,maxCount);
  if(backgroundHist)drawHistogram(backgroundHist,comparison.background,threshold,direction,maxCount);
  drawHistogram(hist,rows,threshold,direction,maxCount);
 }
 if(!rows.length){paintHistograms(Number(options.cutoff)||0,options.direction);const p=document.createElement('p');p.textContent='No genes with defined correlations for these settings.';root.append(p);renderComparison(root,comparison.comparison,metric,population);return;}
 const controls=document.createElement('div');controls.className='cross-discovery-controls';root.append(controls);
 const label=document.createElement('label');label.textContent='R cutoff';const cut=document.createElement('input');cut.id='cross-cutoff';cut.type='range';cut.min='0';cut.max='1';cut.step='.025';cut.value=Math.max(0,Math.min(1,Number(options.cutoff)||0));const value=document.createElement('strong');label.append(cut,value);controls.append(label);
 const dir=document.createElement('select');dir.id='cross-direction';dir.append(new Option('Positive','positive'),new Option('Negative','negative'),new Option('Both directions','both'));dir.value=['positive','negative','both'].includes(options.direction)?options.direction:'positive';const dl=document.createElement('label');dl.textContent='Direction';dl.append(dir);controls.append(dl);
 const search=document.createElement('input');search.id='evolution-search';search.placeholder='Find gene in hits';search.setAttribute('aria-label','Find gene in hits');controls.append(search);
 const length=document.createElement('select');length.id='cross-top';length.append(...[10,20,30,50,100].map(n=>new Option('Top '+n+' per page',String(n))));length.value=['10','20','30','50','100'].includes(options.top)?options.top:'10';const lengthLabel=document.createElement('label');lengthLabel.textContent='Show';lengthLabel.append(length);controls.append(lengthLabel);
 const count=document.createElement('p');root.append(count);
 const list=document.createElement('div');root.append(list);
 const detail=document.createElement('section');detail.className='evolution-gene-detail';
 const nav=document.createElement('div');nav.className='cross-discovery-controls';root.append(nav);
 const previous=document.createElement('button'),next=document.createElement('button'),pageLabel=document.createElement('span'),download=document.createElement('button');
 previous.textContent='Previous';next.textContent='Next';download.textContent='Download hits CSV';nav.append(previous,pageLabel,next,download);root.append(detail);
 let page=0,chosen=null,hits=[];
 function showGene(row,lookup=false){
  chosen=row?.gene||null;detail.replaceChildren();if(!row)return;
  const h=document.createElement('h3');h.textContent=row.gene+' · R = '+row.r.toFixed(3)+(observedByGene.has(row.gene)?' (observed '+observedByGene.get(row.gene).r.toFixed(3)+')':'');detail.append(h);scatter(detail,row,metric,normalization);
  if(observedByGene.has(row.gene)){const rawTitle=document.createElement('p');rawTitle.textContent='Observed expression';detail.append(rawTitle);scatter(detail,observedByGene.get(row.gene),metric,'observed');}
  const info=document.createElement('p');info.textContent='● Dataset values · ◆ Species means (used for R). '+row.points.map(p=>cap(p.species)+': '+p.y.toPrecision(3)).join(' · ');detail.append(info);
  const b=document.createElement('button');b.textContent='Gene function (MyGene.info)';b.title='Look up this gene symbol using the external MyGene.info service.';const annotation=document.createElement('div');detail.append(b,annotation);b.onclick=()=>geneAnnotation(row.gene,annotation);if(lookup)geneAnnotation(row.gene,annotation);
 }
 function paintList(){
  const query=search.value.trim().toUpperCase(),matching=hits.filter(r=>r.gene.includes(query)),size=Number(length.value),pages=Math.max(1,Math.ceil(matching.length/size));page=Math.min(page,pages-1);
  list.replaceChildren();const table=document.createElement('table'),head=table.createTHead().insertRow();for(const text of ['Gene','R',...(observedRows?['Observed R']:[]),'Species']){const th=document.createElement('th');th.textContent=text;head.append(th)}
  const body=table.createTBody();for(const row of matching.slice(page*size,(page+1)*size)){const tr=body.insertRow(),td=tr.insertCell(),b=document.createElement('button');b.textContent=row.gene;b.onclick=()=>{showGene(row);detail.scrollIntoView({block:'nearest',behavior:'smooth'})};td.append(b);tr.insertCell().textContent=row.r.toFixed(3);if(observedRows)tr.insertCell().textContent=observedByGene.get(row.gene)?.r.toFixed(3)??'—';tr.insertCell().textContent=row.points.length}
  list.append(table);pageLabel.textContent=(page+1)+' / '+pages;previous.disabled=page===0;next.disabled=page+1>=pages;
  if(!matching.some(r=>r.gene===chosen))showGene(matching[0]);
 }
 function refresh(){
  const threshold=Number(cut.value);options.cutoff=cut.value;options.direction=dir.value;value.textContent=threshold.toFixed(3);
  hits=rows.filter(r=>dir.value==='negative'?r.r<=-threshold:dir.value==='both'?Math.abs(r.r)>=threshold:r.r>=threshold);
  if(dir.value==='negative')hits.sort((a,b)=>a.r-b.r);if(dir.value==='both')hits.sort((a,b)=>Math.abs(b.r)-Math.abs(a.r));
  count.textContent=hits.length.toLocaleString()+' / '+rows.length.toLocaleString()+' genes pass';
  paintHistograms(threshold,dir.value);page=0;paintList();
 }
 length.onchange=()=>{options.top=length.value;page=0;paintList()};previous.onclick=()=>{page--;paintList()};next.onclick=()=>{page++;paintList()};search.oninput=()=>{page=0;paintList()};cut.oninput=refresh;dir.onchange=refresh;
 download.onclick=()=>{
  const q=x=>'"'+String(x??'').replace(/"/g,'""')+'"';
  const header=['gene','pearson_r','n_species','metric','population','normalization','reference_symbols','depth_molecules','observed_r',...Object.keys(order),...Object.keys(datasetSources).map(id=>'dataset:'+id)];
  const csv=[header,...hits.map(r=>{const species=Object.fromEntries(r.points.map(p=>[p.species,p.y])),datasets=Object.fromEntries(r.values.map(v=>[v.id,v.value]));return [r.gene,r.r,r.points.length,metric,population,normalization,['background','percentile','panelDepth'].includes(normalization)?comparison.backgroundCount:'',['depth','panelDepth'].includes(normalization)?comparison.depth:'',observedByGene.get(r.gene)?.r??(normalization==='observed'?r.r:''),...Object.keys(order).map(x=>species[x]),...Object.keys(datasetSources).map(x=>datasets[x])]})].map(r=>r.map(q).join(',')).join('\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})),a=document.createElement('a');a.href=url;a.download='VPViz-evolutionary-trends.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 refresh();
 renderComparison(root,comparison.comparison,metric,population);
}
const api={order,pearson,combine,histogram,scoreGenes,fullClusters,populationSources,geneKeys,pooledSummary,commonBackground,backgroundFactors,percentileRanks,comparisonRows,rarefiedDetection,depthSelection,countFromNormalized,sharedPanelTotals,genomeSummary,render,showResults};
if(typeof module==='object'&&module.exports)module.exports=api;else root.VPVizEvolution=api;
})(typeof globalThis==='object'?globalThis:this);
