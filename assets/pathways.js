/* Directional, coverage-stratified pathway screen. Descriptive, not inference. */
(function(root){
'use strict';
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
function parseGMT(text){
 const out=[],seen=new Set();
 for(const line of text.split(/\r?\n/)){
  if(!line.trim())continue;
  const [name,id,...raw]=line.split('\t');
  if(!name||!/^R-HSA-\d+$/.test(id)||seen.has(id))throw Error('Invalid or duplicated Reactome pathway');
  seen.add(id);const genes=[...new Set(raw.map(g=>g.trim().toUpperCase()).filter(Boolean))];
  if(genes.length)out.push({name,id,genes,source:'Reactome v99'});
 }
 return out;
}
function coverageScores(rows){
 // Compare within the same measured dataset combination rather than mixing
 // correlations with different species coverage or replicate weights.
 const groups=new Map(),scores=new Map();
 for(const row of rows){if(!Number.isFinite(row.r))continue;const key=row.values.map(v=>v.id).sort().join('|');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(row)}
 for(const group of groups.values()){
  group.sort((a,b)=>a.r-b.r);const n=group.length,baseline=mean(group.map(r=>r.r));
  for(let i=0;i<n;){let j=i+1;while(j<n&&group[j].r===group[i].r)j++;
   const score=(i+j)/n-1;for(let k=i;k<j;k++)scores.set(group[k].gene,{score,baseline,n});i=j;
  }
 }
 return scores;
}
function rankPathways(rows,sets,{minGenes=15,minCoverage=.2,observed=[]}={}){
 const genes=new Map(rows.filter(r=>Number.isFinite(r.r)).map(r=>[r.gene.toUpperCase(),r])),scores=coverageScores(rows),raw=new Map(observed.map(r=>[r.gene,r.r])),out=[];
 for(const set of sets){
  const symbols=[...new Set(set.genes.map(g=>g.toUpperCase()))],members=symbols.map(g=>genes.get(g)).filter(Boolean);
  if(members.length<minGenes||members.length/symbols.length<minCoverage)continue;
  const rawValues=members.map(r=>raw.get(r.gene)).filter(Number.isFinite);
  out.push({id:set.id,name:set.name,source:set.source,n:members.length,total:symbols.length,symbols,coverage:members.length/symbols.length,meanR:mean(members.map(r=>r.r)),score:mean(members.map(r=>scores.get(r.gene).score)),deltaR:mean(members.map(r=>r.r-scores.get(r.gene).baseline)),observedR:rawValues.length?mean(rawValues):null,observedN:rawValues.length,pos:members.filter(r=>r.r>=.7).length,neg:members.filter(r=>r.r<=-.7).length,members:members.slice().sort((a,b)=>b.r-a.r)});
 }
 return out.sort((a,b)=>Math.abs(b.score)-Math.abs(a.score)||b.n-a.n||a.name.localeCompare(b.name));
}
function nonredundant(ranked,threshold=.7,max=Infinity){
 const kept=[],geneSets=[];
 for(const p of ranked){const keys=new Set(p.members.map(r=>r.gene));if(geneSets.some(other=>{let shared=0;for(const g of keys)if(other.has(g))shared++;return shared/(keys.size+other.size-shared)>=threshold}))continue;kept.push(p);geneSets.push(keys);if(kept.length>=max)break}
 return kept;
}
function pathwayProfile(pathway,species){
 // Every displayed species uses the SAME genes; missing species are not zeros.
 const members=pathway.members.filter(row=>species.every(sp=>row.points.some(p=>p.species===sp)));
 let n=0;const sums=species.map(()=>0);
 for(const row of members){const y=species.map(sp=>row.points.find(p=>p.species===sp).y),m=mean(y),sd=Math.sqrt(mean(y.map(v=>(v-m)**2)));if(!sd)continue;n++;y.forEach((v,i)=>sums[i]+=(v-m)/sd)}
 return {n,points:species.map((sp,i)=>({species:sp,z:n?sums[i]/n:null}))};
}
let libraryPromise;
function loadLibrary(){
 if(!libraryPromise)libraryPromise=fetch('pathways/Reactome-v99.gmt.gz',{signal:AbortSignal.timeout(20000)}).then(async r=>{
  if(!r.ok)throw Error('Reactome pathway library not available');const text=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).text();const sets=parseGMT(text);if(sets.length<2800)throw Error('Incomplete Reactome library');return sets;
 }).catch(e=>{libraryPromise=null;throw e});
 return libraryPromise;
}
// A fixed diverging scale for Pearson R (not the directional pathway rank).
const R_NEG=[42,98,190],R_ZERO=[247,247,247],R_POS=[199,44,53],R_MISSING='#9ca3af';
function correlationColor(r){
 if(!Number.isFinite(r))return R_MISSING;
 const v=Math.max(-1,Math.min(1,r)),end=v<0?R_NEG:R_POS;
 return 'rgb('+R_ZERO.map((c,i)=>Math.round(c+(end[i]-c)*Math.abs(v))).join(',')+')';
}
function participantSymbols(participants,symbols){
 const allowed=new Set(symbols),map=new Map();
 for(const entry of participants){
  const genes=new Set();
  for(const ref of entry.refEntities||[]){
   if(!['ReferenceGeneProduct','ReferenceIsoform','ReferenceRNASequence','ReferenceDNASequence'].includes(ref.schemaClass))continue;
   // Content Service uses reference accession + gene symbol, not the
   // physical entity display label (which can be a complex or a synonym).
   const symbol=String(ref.displayName||'').trim().split(/\s+/).pop().toUpperCase();
   if(allowed.has(symbol))genes.add(symbol);
  }
  if(genes.size)map.set(String(entry.peDbId),[...genes].sort());
 }
 return map;
}
function parseDiagram(xml,Parser=DOMParser){
 const doc=new Parser().parseFromString(xml,'application/xml');
 if(doc.querySelector('parsererror')||doc.documentElement.localName!=='sbgn')throw Error('No SBGN diagram');
 const map=doc.documentElement.getElementsByTagNameNS('*','map')[0];if(!map)throw Error('No SBGN map');
 const child=(el,name)=>Array.from(el.children).find(x=>x.localName===name);
 const coord=(el,attr)=>Number(el.getAttribute(attr));
 const nodes=[],byId=new Map();
 const process=new Set(['process','omitted process','uncertain process','association','dissociation']);
 for(const el of Array.from(map.children).filter(e=>e.localName==='glyph')){
  const box=child(el,'bbox');if(!box)continue;
  const [x,y,w,h]=['x','y','w','h'].map(a=>coord(box,a));if(![x,y,w,h].every(Number.isFinite)||w<=0||h<=0)continue;
  const id=el.getAttribute('id')||'',kind=el.getAttribute('class')||'',dbId=/^entityVertex_(\d+)_/.exec(id)?.[1],name=child(el,'label')?.getAttribute('text')||kind;
  const node={id,dbId,kind,name,x,y,w,h,process:process.has(kind)};nodes.push(node);byId.set(id,node);
  for(const port of Array.from(el.children).filter(e=>e.localName==='port'))byId.set(port.getAttribute('id'),node);
 }
 const edges=[];
 for(const el of Array.from(map.children).filter(e=>e.localName==='arc')){
  const a=byId.get(el.getAttribute('source')),b=byId.get(el.getAttribute('target'));
  if(a&&b&&a!==b)edges.push({source:a,target:b,kind:el.getAttribute('class')||''});
 }
 if(!nodes.some(n=>n.kind!=='compartment')||!edges.length)throw Error('No reaction layout for this pathway');
 return {nodes,edges};
}
const diagramCache=new Map();let diagramSerial=0;
async function reactomeDiagram(id,signal){
 if(!/^R-HSA-\d+$/.test(id))throw Error('Invalid pathway ID');
 if(diagramCache.has(id))return diagramCache.get(id);
 const base='https://reactome.org/ContentService/';
 const [layout,participants]=await Promise.all([
  fetch(base+'exporter/event/'+id+'.sbgn',{signal,credentials:'omit'}),
  fetch(base+'data/participants/'+id,{signal,credentials:'omit'})
 ]);
 if(!layout.ok||!participants.ok)throw Error('Reactome diagram unavailable');
 const [xml,entities]=await Promise.all([layout.text(),participants.json()]);
 if(!Array.isArray(entities))throw Error('Invalid Reactome participants');
 const data={...parseDiagram(xml),entities};
 if(diagramCache.size>=16)diagramCache.delete(diagramCache.keys().next().value);
 diagramCache.set(id,data);return data;
}
function renderReactionDiagram(host,data,symbols,values,showMembers){
 const doc=host.ownerDocument,NS='http://www.w3.org/2000/svg',mapped=participantSymbols(data.entities,symbols);
 const make=(tag,attrs={},parent,text)=>{const el=doc.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))if(v!==undefined)el.setAttribute(k,String(v));if(text!==undefined)el.textContent=text;if(parent)parent.append(el);return el};
 const minX=Math.min(...data.nodes.map(n=>n.x))-14,minY=Math.min(...data.nodes.map(n=>n.y))-14,maxX=Math.max(...data.nodes.map(n=>n.x+n.w))+14,maxY=Math.max(...data.nodes.map(n=>n.y+n.h))+14,w=maxX-minX,h=maxY-minY;
 const svg=make('svg',{viewBox:[minX,minY,w,h].join(' '),role:'group','aria-label':'Reactome reaction diagram colored by Pearson R',class:'pathway-reaction-svg'},host);
 const defs=make('defs',{},svg),prefix='pathway-'+(++diagramSerial)+'-';
 for(const kind of ['arrow','open','bar','circle']){
  const marker=make('marker',{id:prefix+'marker-'+kind,markerWidth:9,markerHeight:9,refX:8,refY:4.5,orient:'auto',markerUnits:'userSpaceOnUse'},defs);
  if(kind==='circle')make('circle',{cx:4.5,cy:4.5,r:3.5,fill:'#fff',stroke:'#64748b','stroke-width':1.5},marker);
  else if(kind==='bar')make('path',{d:'M8 0 L8 9',stroke:'#64748b','stroke-width':2},marker);
  else make('path',{d:'M0 0 L8 4.5 L0 9 Z',fill:kind==='arrow'?'#64748b':'#fff',stroke:'#64748b'},marker);
 }
 for(const n of data.nodes.filter(n=>n.kind==='compartment')){
  make('rect',{x:n.x,y:n.y,width:n.w,height:n.h,rx:12,fill:'#eef2f7',stroke:'#a5b2c1','fill-opacity':.36},svg);
  make('text',{x:n.x+8,y:n.y+n.h-8,fill:'#586779','font-size':12},svg,n.name);
 }
 // Use the curated glyph positions and arc endpoints. Straight segments are
 // intentionally simplified; SBGN exporters can return reversed bend points.
 const center=n=>[n.x+n.w/2,n.y+n.h/2];
 const boundary=(n,to)=>{const c=center(n),dx=to[0]-c[0],dy=to[1]-c[1],denom=Math.max(Math.abs(dx)/(n.w/2),Math.abs(dy)/(n.h/2));return denom?[c[0]+dx/denom,c[1]+dy/denom]:c};
 for(const edge of data.edges){
  const a=boundary(edge.source,center(edge.target)),b=boundary(edge.target,center(edge.source));
  const kind=edge.kind,marker=kind==='production'?'arrow':kind==='catalysis'?'circle':kind==='inhibition'?'bar':kind==='stimulation'||kind==='necessary stimulation'||kind==='modulation'?'open':null;
  const attrs={x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:'#64748b','stroke-width':1.5,opacity:.86};
  if(marker)attrs['marker-end']='url(#'+prefix+'marker-'+marker+')';
  make('line',attrs,svg);
 }
 const represented=new Set();
 let i=0;
 for(const n of data.nodes.filter(n=>n.kind!=='compartment')){
  const genes=mapped.get(n.dbId)||[],g=make('g',{'data-entity':n.dbId||'',class:genes.length?'pathway-reaction-entity':''},svg);
  const title=n.name+(genes.length?'\n'+genes.map(g=>g+': '+(Number.isFinite(values.get(g)?.r)?values.get(g).r.toFixed(3):'R unavailable')).join('\n'):'');make('title',{},g,title);
  genes.forEach(g=>represented.add(g));
  const colors=genes.map(g=>correlationColor(values.get(g)?.r));let fill=genes.length?colors[0]:n.process?'#64748b':'#e5e7eb';
  if(colors.length>1){
   const id=prefix+'entity-fill-'+(++i),gradient=make('linearGradient',{id,x1:'0%',x2:'100%',y1:'0%',y2:'0%'},defs);
   colors.forEach((c,k)=>{make('stop',{offset:k/colors.length,'stop-color':c},gradient);make('stop',{offset:(k+1)/colors.length,'stop-color':c},gradient)});fill='url(#'+id+')';
  }
  if(n.kind==='simple chemical'||n.kind==='association'||n.kind==='dissociation')make('ellipse',{cx:n.x+n.w/2,cy:n.y+n.h/2,rx:n.w/2,ry:n.h/2,fill,stroke:'#64748b'},g);
  else make('rect',{x:n.x,y:n.y,width:n.w,height:n.h,rx:n.process?1:Math.min(5,n.h/3),fill,stroke:'#64748b','stroke-width':genes.length?1.5:.9},g);
  if(!n.process){
   const font=Math.min(12,Math.max(8,n.h*.54)),maxChars=Math.max(4,Math.floor((n.w-5)/(font*.53))),words=n.name.split(/\s+/),lines=[];let line='';
   for(const word of words){if(line&&line.length+word.length+1>maxChars){lines.push(line);line=word}else line+=(line?' ':'')+word}
   if(line)lines.push(line);
   const maxLines=Math.max(1,Math.floor((n.h-3)/(font*1.03))),visible=lines.slice(0,maxLines);if(lines.length>maxLines)visible[maxLines-1]=visible[maxLines-1].slice(0,Math.max(1,maxChars-1))+'…';
   const text=make('text',{x:n.x+n.w/2,y:n.y+n.h/2-(visible.length-1)*font*.52+font*.34,'font-size':font,'text-anchor':'middle',fill:'#172033',stroke:'#fff','stroke-width':1.9,'paint-order':'stroke','stroke-linejoin':'round','pointer-events':'none'},g);
   visible.forEach((s,j)=>make('tspan',{x:n.x+n.w/2,dy:j?font*1.04:0,textLength:s.length>maxChars?Math.max(5,n.w-6):undefined},text,s));
  }
  if(genes.length){
   g.setAttribute('data-symbols',genes.join(','));g.setAttribute('role','button');g.setAttribute('tabindex','0');g.setAttribute('aria-label',title.replace(/\n/g,', '));
   const activate=()=>showMembers(n.name,genes);g.addEventListener('click',activate);g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();activate()}});
  }
 }
 return {svg,represented};
}
function drawGeneTiles(host,symbols,values,openGene){
 const doc=host.ownerDocument,grid=doc.createElement('div');grid.className='pathway-gene-tiles';host.append(grid);
 for(const gene of symbols){
  const row=values.get(gene),tile=doc.createElement(row?'button':'span');
  tile.className='pathway-gene-tile';tile.dataset.gene=gene;tile.style.background=correlationColor(row?.r);const rgb=correlationColor(row?.r).match(/\d+/g)?.map(Number);const lum=rgb?.length===3?rgb.map(v=>{const t=v/255;return t<=.04045?t/12.92:((t+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0):1;tile.style.color=lum<.179?'#fff':'#000';
  tile.textContent=gene+' '+(row?(row.r>0?'+':'')+row.r.toFixed(2):'—');
  tile.title=gene+(row?' · Pearson R '+row.r.toFixed(3)+' · Open gene plot':' · No defined R in this scan');
  if(row){tile.type='button';tile.onclick=()=>openGene(row)}else tile.setAttribute('aria-label',gene+', R unavailable');
  grid.append(tile);
 }
}
function pathwayDrawing(host,pathway,openGene,signal){
 const doc=host.ownerDocument,values=new Map(pathway.members.map(r=>[r.gene.toUpperCase(),r])),symbols=pathway.symbols;
 const legend=doc.createElement('div');legend.className='pathway-color-legend';
 const scale=doc.createElement('div');scale.className='pathway-color-scale';const bar=doc.createElement('div');bar.className='pathway-colorbar';bar.style.background='linear-gradient(90deg,'+[-1,0,1].map(correlationColor).join(',')+')';
 const ticks=doc.createElement('div');ticks.className='pathway-color-ticks';for(const v of ['−1','−0.5','0','+0.5','+1']){const t=doc.createElement('span');t.textContent=v;ticks.append(t)}
 const label=doc.createElement('strong');label.textContent='Pearson R';scale.append(label,bar,ticks);const missing=doc.createElement('span');missing.className='pathway-no-r';missing.textContent=' R unavailable';legend.append(scale,missing);host.append(legend);
 const status=doc.createElement('p');status.className='pathway-diagram-status';status.setAttribute('role','status');host.append(status);
 const graphic=doc.createElement('div');graphic.className='pathway-diagram';host.append(graphic);
 const selection=doc.createElement('div');selection.className='pathway-entity-detail';selection.hidden=true;host.append(selection);
 const showMembers=(name,genes)=>{selection.hidden=false;selection.replaceChildren();const label=doc.createElement('strong');label.textContent=name;selection.append(label);drawGeneTiles(selection,genes,values,openGene);selection.scrollIntoView({block:'nearest'})};
 const memberHeading=doc.createElement('h4');memberHeading.textContent='Pathway genes · click to inspect expression';host.append(memberHeading);
 drawGeneTiles(host,symbols.slice().sort((a,b)=>(values.get(a)?.r??-Infinity)===(values.get(b)?.r??-Infinity)?a.localeCompare(b):(values.get(b)?.r??-Infinity)-(values.get(a)?.r??-Infinity)),values,openGene);
 if(pathway.source!=='Reactome v99'){status.textContent='Gene membership map (this VPViz panel has no curated reaction topology).';graphic.hidden=true;return}
 status.textContent='Loading Reactome reaction drawing…';
 reactomeDiagram(pathway.id,signal).then(data=>{
  if(signal.aborted||!host.isConnected)return;
  const {svg,represented}=renderReactionDiagram(graphic,data,symbols,values,showMembers);
  if(!represented.size){graphic.replaceChildren();graphic.hidden=true;status.textContent='No pathway genes could be mapped to the current Reactome drawing. Gene membership map shown instead.';return}
  const zoom=doc.createElement('div');zoom.className='pathway-diagram-zoom';
  for(const [text,factor] of [['Fit',1],['2×',2],['3×',3]]){const b=doc.createElement('button');b.type='button';b.textContent=text;b.setAttribute('aria-label','Diagram zoom '+text);b.onclick=()=>{svg.style.width=(factor*100)+'%';svg.style.maxHeight=factor===1?'520px':'none'};zoom.append(b)}
  host.insertBefore(zoom,graphic);
  status.textContent='Reactome reaction layout (live; v99 gene membership) · '+represented.size+' / '+symbols.length+' genes mapped. Colored stripes represent individual genes in complexes; gray stripes have no defined R. Click a colored entity to see its members. Arrows are curated connections, not inferred from R.';
 }).catch(()=>{
  if(!host.isConnected)return;
  graphic.hidden=true;status.textContent='Reactome reaction diagram unavailable. Gene membership map shown instead; no reaction connections inferred.';
 });
}

function render(host,rows,observed,panels,openGene,{scope='genome',species,sourceSets,analysisLabel=''}={}){
 const doc=host.ownerDocument,section=doc.createElement('details');section.className='evolution-pathways';section.open=true;host.append(section);
 const head=doc.createElement('summary');head.textContent='Pathway trends';section.append(head);
 const status=doc.createElement('p');section.append(status);
 if(!['genome','shared'].includes(scope)){status.textContent='Choose All measured genes or Shared measured genes only to screen pathways against a genome-wide reference.';return}
 status.textContent='Loading Reactome pathways…';
 const p=(text,parent=section)=>{const el=doc.createElement('p');el.textContent=text;parent.append(el);return el};
 const fmt=v=>Number.isFinite(v)?(v>0?'+':'')+v.toFixed(2):'—';
 Promise.resolve(sourceSets||loadLibrary()).then(sets=>{
  if(!section.isConnected)return;
  const all=[...sets,...panels],total=sets.length;status.textContent='Reactome v99 · '+total.toLocaleString()+' pathways + VPViz panels. Directional score (−1 to +1) is the average relative gene rank within identical measured-dataset coverage; zero is the background expectation. No p-values or pathway-activity claims.';
  const controls=doc.createElement('div');controls.className='cross-discovery-controls';section.append(controls);
  const select=(name,items,initial)=>{const l=doc.createElement('label'),x=doc.createElement('select');l.textContent=name;x.append(...items.map(([label,value])=>new Option(label,value)));x.value=initial;l.append(x);controls.append(l);return x};
  const direction=select('Direction',[['Increasing','up'],['Decreasing','down'],['Both','both']],'both');direction.id='pathway-direction';
  const min=select('Minimum tested genes',[[5,'5'],[10,'10'],[15,'15'],[25,'25'],[50,'50']],'15');min.id='pathway-min';
  const collection=select('Collection',[['All pathways','all'],['Reactome','reactome'],['VPViz panels','panel']],'all');collection.id='pathway-collection';
  const search=doc.createElement('input');search.placeholder='Search pathways';search.setAttribute('aria-label','Search pathways');search.id='pathway-search';controls.append(search);
  const redundant=doc.createElement('input');redundant.type='checkbox';redundant.checked=true;redundant.id='pathway-collapse-overlap';const label=doc.createElement('label');label.append(redundant,'Hide similar pathways');controls.append(label);
  const limit=select('Show',[[5,'5'],[10,'10'],[20,'20'],[50,'50'],[100,'100']],'5');
  const download=doc.createElement('button');download.textContent='Download pathways CSV';controls.append(download);
  const count=p(''),tables=doc.createElement('div'),detail=doc.createElement('dialog');detail.className='evolution-pathway-detail pathway-dialog';detail.setAttribute('aria-label','Pathway detail');section.append(tables,detail);
  let ranked=[],chosen=null,diagramController=null,diagramTimer=null;
  function stopDiagram(){clearTimeout(diagramTimer);diagramController?.abort();diagramController=null}
  detail.addEventListener('close',()=>{if(!detail.open)stopDiagram()});
  detail.addEventListener('click',e=>{if(e.target!==detail)return;const r=detail.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)detail.close()});
  const inspectGene=row=>{detail.close();openGene(row)};
  function table(headers,parent){const wrap=doc.createElement('div');wrap.style.overflowX='auto';const t=doc.createElement('table');wrap.append(t);parent.append(wrap);const h=t.createTHead().insertRow();headers.forEach(x=>{const th=doc.createElement('th');th.textContent=x;h.append(th)});return t.createTBody()}
  function selectPathway(pathway){
   chosen=pathway.id;stopDiagram();detail.replaceChildren();
   const header=doc.createElement('div');header.className='pathway-dialog-head';const title=doc.createElement('h3');title.textContent=pathway.name+' · Score '+fmt(pathway.score);detail.setAttribute('aria-label',pathway.name+' pathway detail');const close=doc.createElement('button');close.type='button';close.className='pathway-close';close.textContent='×';close.setAttribute('aria-label','Close pathway');close.onclick=()=>detail.close();header.append(title,close);detail.append(header);
   if(pathway.source==='Reactome v99'){const a=doc.createElement('a');a.href='https://reactome.org/content/detail/'+encodeURIComponent(pathway.id);a.target='_blank';a.rel='noopener noreferrer';a.textContent='Reactome pathway';detail.append(a)}
   p(pathway.n+' / '+pathway.total+' genes with defined R · Mean R '+fmt(pathway.meanR)+(pathway.observedN?' · Observed mean R ('+pathway.observedN+' genes) '+fmt(pathway.observedR):'')+' · '+pathway.pos+' genes at R ≥ 0.7 · '+pathway.neg+' at R ≤ −0.7',detail);
   if(analysisLabel)p(analysisLabel,detail);
   const drawing=doc.createElement('div');drawing.className='pathway-drawing';detail.append(drawing);
   diagramController=new AbortController();diagramTimer=setTimeout(()=>diagramController?.abort(),12000);
   pathwayDrawing(drawing,pathway,inspectGene,diagramController.signal);
   const profile=pathwayProfile(pathway,species);p(profile.n?'Mean standardized expression across '+profile.n+' genes measured in every displayed species (within-gene z-score).':'No nonconstant pathway genes have complete coverage across all displayed species.',detail);
   if(profile.n){const profileBody=table(['Species','Mean expression z-score'],detail);for(const sp of profile.points){const tr=profileBody.insertRow();tr.insertCell().textContent=sp.species;const c=tr.insertCell();c.textContent=fmt(sp.z);c.style.color=sp.z>0?'#d99b55':'#9eaef5'}}
   if(!detail.open)detail.showModal();
  }
  function list(items,title){
   const h=doc.createElement('h4');h.textContent=title;tables.append(h);
   if(!items.length){p('No matching pathways.',tables);return}
   const body=table(['Pathway','Score','Mean R','Observed R','Tested genes'],tables);
   for(const x of items){const tr=body.insertRow();tr.dataset.pathway=x.id;const a=tr.insertCell(),b=doc.createElement('button');b.textContent=x.name;b.setAttribute('aria-haspopup','dialog');b.onclick=()=>selectPathway(x);a.append(b);for(const val of [fmt(x.score),fmt(x.meanR),fmt(x.observedR),x.n+' / '+x.total])tr.insertCell().textContent=val;}
  }
  function draw(){
   const searchText=search.value.trim().toLowerCase(),filtered=ranked.filter(x=>(collection.value==='all'||(collection.value==='panel')===(x.source==='VPViz panel'))&&x.name.toLowerCase().includes(searchText)),n=Number(limit.value);
   let up=filtered.filter(x=>x.score>0).sort((a,b)=>b.score-a.score),down=filtered.filter(x=>x.score<0).sort((a,b)=>a.score-b.score);
   if(redundant.checked){up=nonredundant(up,.7,n);down=nonredundant(down,.7,n)}
   tables.replaceChildren();count.textContent=filtered.length.toLocaleString()+' eligible pathways · at least '+min.value+' genes and 20% coverage';
   const displayUp=direction.value==='down'?[]:up.slice(0,n),displayDown=direction.value==='up'?[]:down.slice(0,n);
   if(direction.value!=='down')list(displayUp,'Relatively higher with increasing X');if(direction.value!=='up')list(displayDown,'Relatively lower with increasing X');
   const shown=[...displayUp,...displayDown];if(!shown.some(x=>x.id===chosen)){chosen=null;if(detail.open)detail.close();stopDiagram();detail.replaceChildren()}
  }
  function rank(){ranked=rankPathways(rows,all,{minGenes:Number(min.value),observed});draw()}
  min.onchange=rank;for(const x of [direction,collection,redundant,limit])x.onchange=draw;search.oninput=draw;
  download.onclick=()=>{const q=x=>'"'+String(x??'').replace(/"/g,'""')+'"',csv=[['pathway','id','source','score','mean_r','observed_mean_r','observed_n','tested_genes','total_genes','coverage','r_ge_0.7','r_le_-0.7','genes'],...ranked.map(x=>[x.name,x.id,x.source,x.score,x.meanR,x.observedR,x.observedN,x.n,x.total,x.coverage,x.pos,x.neg,x.members.map(r=>r.gene).join(';')])].map(r=>r.map(q).join(',')).join('\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})),a=doc.createElement('a');a.href=url;a.download='VPViz-pathway-trends.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
  rank();
 }).catch(e=>{if(section.isConnected)status.textContent='Pathway screen unavailable: '+(e.message||'Unable to load pathway library')+'. Individual gene results remain available.'});
}
const api={parseGMT,coverageScores,rankPathways,nonredundant,pathwayProfile,correlationColor,participantSymbols,parseDiagram,render};
if(typeof module==='object'&&module.exports)module.exports=api;else root.VPVizPathways=api;
})(typeof globalThis==='object'?globalThis:this);
