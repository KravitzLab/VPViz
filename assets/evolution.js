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
 if(!xx||!yy)return null;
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
function fullClusters(s){
 const full=new Map(),picked=new Map();
 for(const c of s.source.cells)full.set(c.cluster,(full.get(c.cluster)||0)+1);
 for(const i of s.selected){const k=s.source.cells[i].cluster;picked.set(k,(picked.get(k)||0)+1)}
 if([...picked].some(([k,n])=>n!==full.get(k)))throw Error(sampleComparisonLabels[s.id]+': the current slice splits original cell clusters. Clear partial filters or use Custom genes.');
 return {full,picked};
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
 const result={det,sum,n:s.selected.length};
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
function scoreGenes(sources,summaries,keys,metric,minSpecies,floor){
 const rows=[];
 for(const key of keys){
  const values=[];
  for(let i=0;i<sources.length;i++){
   const s=sources[i],idx=s.lookup.get(key),p=summaries[i];
   if(idx==null||idx<0||!p.n)continue;
   values.push({id:s.id,species:s.species,value:metric==='mean'?p.sum[idx]/p.n:100*p.det[idx]/p.n,detPct:100*p.det[idx]/p.n});
  }
  if(!values.length||Math.max(...values.map(v=>v.detPct))<floor)continue;
  const row=combine(values,minSpecies);if(row)rows.push({gene:key.toUpperCase(),...row});
 }
 return rows.sort((a,b)=>b.r-a.r||a.gene.localeCompare(b.gene));
}
function canvas(parent,w,h,description){
 const c=document.createElement('canvas');c.width=w;c.height=h;c.setAttribute('role','img');c.setAttribute('aria-label',description);parent.append(c);
 const ctx=c.getContext('2d');ctx.fillStyle=getComputedStyle(document.body).color;ctx.strokeStyle=ctx.fillStyle;ctx.font='13px sans-serif';return {c,ctx,fg:ctx.fillStyle};
}
function drawHistogram(parent,rows,cut,direction){
 parent.replaceChildren();
 const bins=histogram(rows),{c,ctx,fg}=canvas(parent,720,210,'Histogram of Pearson correlations for '+rows.length+' genes, from -1 to 1.');
 c.dataset.histogram=JSON.stringify(bins);
 const l=55,r=700,t=22,b=164,max=Math.max(1,...bins),x=v=>l+(v+1)*(r-l)/2,y=v=>b-v*(b-t)/max;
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
function scatter(parent,row,metric){
 const unit=metric==='mean'?'Mean log1p(CP10K)':'Detected profiles (%)';
 const {c,ctx,fg}=canvas(parent,720,280,row.gene+' · '+unit+' by species rank; Pearson R '+row.r.toFixed(3));
 c.dataset.points=JSON.stringify(row.points);
 const l=64,r=688,t=20,b=222,lim=Math.max(0.001,...row.values.map(v=>v.value))*1.12,x=v=>l+35+(v-1)*(r-l-70)/3,y=v=>b-v*(b-t)/lim;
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
function render(panel,d,ids,seq,options){
 const section=document.createElement('details');section.className='cross-discovery evolution-discovery';section.open=true;panel.after(section);
 const heading=document.createElement('summary');heading.textContent='Evolutionary expression trends';section.append(heading);
 const note=document.createElement('p');note.textContent='Pearson R across species means. Order proxy: mouse/rat = 1, marmoset = 2, macaque/baboon = 3, human = 4. This is an exploratory ordering, not a validated measure of biological complexity or evolutionary change.';section.append(note);
 const controls=document.createElement('div');controls.className='cross-discovery-controls';section.append(controls);
 const add=(label,id,el)=>{const box=document.createElement('label');box.textContent=label;el.id=id;box.append(el);controls.append(box);return el};
 const sel=(label,id,items,value)=>{const el=add(label,id,document.createElement('select'));el.append(...items.map(([name,v])=>new Option(name,v)));el.value=items.some(i=>i[1]===value)?value:items[0][1];return el};
 const scope=sel('Genes','cross-scope',[['All measured genes','genome'],['Custom genes','custom']],options.scope);
 const custom=add('Gene symbols','cross-custom',document.createElement('input'));custom.value=options.custom;custom.placeholder='INSR, GLP1R, DRD2';
 const assay=sel('Assays','cross-assay',[['All selected assays','all'],['Sequencing only','seq']],options.assay);
 const metric=sel('Expression','cross-metric',[['Detection (% profiles)','detection'],['Mean log1p(CP10K)','mean']],options.metric);
 const min=sel('Minimum species','cross-minSpecies',[['4 species','4'],['5 species','5'],['6 species','6'],['3 species','3']],options.minSpecies);
 const floor=add('Min. detection in any dataset (%)','cross-floor',document.createElement('input'));floor.type='number';floor.min='0';floor.max='100';floor.step='.1';floor.value=options.floor;
 const run=document.createElement('button');run.id='evolution-run';run.textContent='Scan genes';controls.append(run);
 const method=document.createElement('p');section.append(method);
 const progress=document.createElement('p');progress.id='evolution-progress';progress.setAttribute('role','status');section.append(progress);
 const results=document.createElement('div');results.className='evolution-results';section.append(results);
 const allSources=crossSelectedDatasets(d).map(id=>sourceSelection(d,ids,id)).filter(s=>s.selected.length);
 let generation=0;
 function sources(){return allSources.filter(s=>assay.value==='all'||!spatialId(s.id))}
 function sync(){
  custom.parentElement.hidden=scope.value!=='custom';
  if(metric.value==='mean'){assay.value='seq';assay.disabled=true}else assay.disabled=false;
  for(const [key,el] of Object.entries({scope,custom,assay,metric,minSpecies:min,floor}))options[key]=el.value;
  const selected=sources(),species=[...new Set(selected.map(s=>s.species))],enough=species.length>=Number(min.value)&&new Set(species.map(s=>order[s])).size>=3;
  run.disabled=!enough;
  method.textContent=selected.length+' datasets · '+species.length+' selected species. '+(enough?'Pooled profiles within each dataset, then equal dataset weight within each species. Unmeasured/ambiguous symbols excluded, never zero. At least three order levels required. Gene-specific coverage may differ. ':'Select more species spanning at least 3 order levels. ')+(scope.value==='genome'?'All-gene scans require complete source clusters; partial sample/sex/gene slices need Custom genes. First scan may download many population summaries. ':'Custom genes use exact selected profiles. ')+'Assay, study, anatomy and cell composition confound the trend; no significance or phylogenetic inference.';
 }
 function reset(){generation++;progress.textContent='';results.replaceChildren();sync()}
 for(const el of [scope,assay,metric,min,floor])el.onchange=reset;custom.oninput=()=>{options.custom=custom.value;if(scope.value==='custom')reset()};
 sync();
 run.onclick=async()=>{
  const token=++generation;run.disabled=true;results.replaceChildren();const current=()=>token===generation&&seq===epoch&&section.isConnected;
  const selected=sources(),minSpecies=Number(min.value),measurement=metric.value,threshold=Math.max(0,Math.min(100,Number(floor.value)||0));floor.value=threshold;options.floor=String(threshold);
  try{
   const keys=scope.value==='custom'?[...new Set(custom.value.split(/[\s,;]+/).map(g=>g.trim().toLowerCase()).filter(Boolean))]:[...new Set(selected.flatMap(s=>[...s.lookup].filter(([,i])=>i>=0).map(([g])=>g)))];
   if(!keys.length||scope.value==='custom'&&keys.length>300)throw Error('Enter 1–300 custom genes.');
   if(scope.value==='genome')selected.forEach(fullClusters);
   const summaries=[];
   for(let i=0;i<selected.length;i++){
    const s=selected[i],update=(done,total)=>{if(current())progress.textContent='Dataset '+(i+1)+' / '+selected.length+' · '+sampleComparisonLabels[s.id]+' · '+done+' / '+total+' summaries'};
    update(0,0);
    summaries.push(await (scope.value==='genome'?genomeSummary(s,update,current):customSummary(s,keys,update,current)));
    if(!current())return;
   }
   progress.textContent='Calculating correlations…';
   const rows=scoreGenes(selected,summaries,keys,measurement,minSpecies,threshold);
   if(!current())return;
   progress.textContent=rows.length.toLocaleString()+' genes with defined R / '+keys.length.toLocaleString()+' candidate symbols. Constant or insufficient-coverage genes excluded.';
   showResults(results,rows,measurement,options);
  }catch(e){if(current())progress.textContent=e.message||'Scan failed'}finally{if(current())sync()}
 };
}
function showResults(root,rows,metric,options){
 root.replaceChildren();if(!rows.length){root.textContent='No genes with defined correlations for these settings.';return}
 const hist=document.createElement('div');hist.className='evolution-hist';root.append(hist);
 const controls=document.createElement('div');controls.className='cross-discovery-controls';root.append(controls);
 const label=document.createElement('label');label.textContent='R cutoff';const cut=document.createElement('input');cut.id='cross-cutoff';cut.type='range';cut.min='0';cut.max='1';cut.step='.025';cut.value=Math.max(0,Math.min(1,Number(options.cutoff)||0));const value=document.createElement('strong');label.append(cut,value);controls.append(label);
 const dir=document.createElement('select');dir.id='cross-direction';dir.append(new Option('Positive','positive'),new Option('Negative','negative'),new Option('Both directions','both'));dir.value=['positive','negative','both'].includes(options.direction)?options.direction:'positive';const dl=document.createElement('label');dl.textContent='Direction';dl.append(dir);controls.append(dl);
 const search=document.createElement('input');search.id='evolution-search';search.placeholder='Find gene in hits';search.setAttribute('aria-label','Find gene in hits');controls.append(search);
 const count=document.createElement('p');root.append(count);
 const detail=document.createElement('section');detail.className='evolution-gene-detail';root.append(detail);
 const list=document.createElement('div');root.append(list);
 const nav=document.createElement('div');nav.className='cross-discovery-controls';root.append(nav);
 const previous=document.createElement('button'),next=document.createElement('button'),pageLabel=document.createElement('span'),download=document.createElement('button');
 previous.textContent='Previous';next.textContent='Next';download.textContent='Download hits CSV';nav.append(previous,pageLabel,next,download);
 let page=0,chosen=null,hits=[];
 function showGene(row,lookup=false){
  chosen=row?.gene||null;detail.replaceChildren();if(!row)return;
  const h=document.createElement('h3');h.textContent=row.gene+' · R = '+row.r.toFixed(3);detail.append(h);scatter(detail,row,metric);
  const info=document.createElement('p');info.textContent='● Dataset values · ◆ Species means (used for R). '+row.points.map(p=>cap(p.species)+': '+p.y.toPrecision(3)).join(' · ');detail.append(info);
  const b=document.createElement('button');b.textContent='Gene function (MyGene.info)';b.title='Look up this gene symbol using the external MyGene.info service.';const annotation=document.createElement('div');detail.append(b,annotation);b.onclick=()=>geneAnnotation(row.gene,annotation);if(lookup)geneAnnotation(row.gene,annotation);
 }
 function paintList(){
  const query=search.value.trim().toUpperCase(),matching=hits.filter(r=>r.gene.includes(query)),pages=Math.max(1,Math.ceil(matching.length/30));page=Math.min(page,pages-1);
  list.replaceChildren();const table=document.createElement('table'),head=table.createTHead().insertRow();for(const text of ['Gene','R','Species']){const th=document.createElement('th');th.textContent=text;head.append(th)}
  const body=table.createTBody();for(const row of matching.slice(page*30,(page+1)*30)){const tr=body.insertRow(),td=tr.insertCell(),b=document.createElement('button');b.textContent=row.gene;b.onclick=()=>showGene(row);td.append(b);tr.insertCell().textContent=row.r.toFixed(3);tr.insertCell().textContent=row.points.length}
  list.append(table);pageLabel.textContent=(page+1)+' / '+pages;previous.disabled=page===0;next.disabled=page+1>=pages;
  if(!matching.some(r=>r.gene===chosen))showGene(matching[0]);
 }
 function refresh(){
  const threshold=Number(cut.value);options.cutoff=cut.value;options.direction=dir.value;value.textContent=threshold.toFixed(3);
  hits=rows.filter(r=>dir.value==='negative'?r.r<=-threshold:dir.value==='both'?Math.abs(r.r)>=threshold:r.r>=threshold);
  if(dir.value==='negative')hits.sort((a,b)=>a.r-b.r);if(dir.value==='both')hits.sort((a,b)=>Math.abs(b.r)-Math.abs(a.r));
  count.textContent=hits.length.toLocaleString()+' / '+rows.length.toLocaleString()+' genes pass';
  drawHistogram(hist,rows,threshold,dir.value);page=0;paintList();
 }
 previous.onclick=()=>{page--;paintList()};next.onclick=()=>{page++;paintList()};search.oninput=()=>{page=0;paintList()};cut.oninput=refresh;dir.onchange=refresh;
 download.onclick=()=>{
  const q=x=>'"'+String(x??'').replace(/"/g,'""')+'"';
  const header=['gene','pearson_r','n_species','metric',...Object.keys(order),...Object.keys(datasetSources).map(id=>'dataset:'+id)];
  const csv=[header,...hits.map(r=>{const species=Object.fromEntries(r.points.map(p=>[p.species,p.y])),datasets=Object.fromEntries(r.values.map(v=>[v.id,v.value]));return [r.gene,r.r,r.points.length,metric,...Object.keys(order).map(x=>species[x]),...Object.keys(datasetSources).map(x=>datasets[x])]})].map(r=>r.map(q).join(',')).join('\n');
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})),a=document.createElement('a');a.href=url;a.download='VPViz-evolutionary-trends.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 refresh();
}
const api={order,pearson,combine,histogram,scoreGenes,fullClusters,render,showResults};
if(typeof module==='object'&&module.exports)module.exports=api;else root.VPVizEvolution=api;
})(typeof globalThis==='object'?globalThis:this);
