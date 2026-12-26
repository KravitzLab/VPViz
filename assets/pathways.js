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
  out.push({id:set.id,name:set.name,source:set.source,n:members.length,total:symbols.length,coverage:members.length/symbols.length,meanR:mean(members.map(r=>r.r)),score:mean(members.map(r=>scores.get(r.gene).score)),deltaR:mean(members.map(r=>r.r-scores.get(r.gene).baseline)),observedR:rawValues.length?mean(rawValues):null,observedN:rawValues.length,pos:members.filter(r=>r.r>=.7).length,neg:members.filter(r=>r.r<=-.7).length,members:members.slice().sort((a,b)=>b.r-a.r)});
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
function render(host,rows,observed,panels,openGene,{scope='genome',species,sourceSets}={}){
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
  const count=p(''),tables=doc.createElement('div'),detail=doc.createElement('section');detail.className='evolution-pathway-detail';section.append(tables,detail);
  let ranked=[],chosen=null;
  function table(headers,parent){const wrap=doc.createElement('div');wrap.style.overflowX='auto';const t=doc.createElement('table');wrap.append(t);parent.append(wrap);const h=t.createTHead().insertRow();headers.forEach(x=>{const th=doc.createElement('th');th.textContent=x;h.append(th)});return t.createTBody()}
  function selectPathway(pathway){
   chosen=pathway.id;detail.replaceChildren();const title=doc.createElement('h3');title.textContent=pathway.name+' · Score '+fmt(pathway.score);detail.append(title);
   if(pathway.source==='Reactome v99'){const a=doc.createElement('a');a.href='https://reactome.org/content/detail/'+encodeURIComponent(pathway.id);a.target='_blank';a.rel='noopener noreferrer';a.textContent='Reactome pathway';detail.append(a)}
   p(pathway.n+' / '+pathway.total+' genes with defined R · Mean R '+fmt(pathway.meanR)+(pathway.observedN?' · Observed mean R ('+pathway.observedN+' genes) '+fmt(pathway.observedR):'')+' · '+pathway.pos+' genes at R ≥ 0.7 · '+pathway.neg+' at R ≤ −0.7',detail);
   const profile=pathwayProfile(pathway,species);p(profile.n?'Mean standardized expression across '+profile.n+' genes measured in every displayed species (within-gene z-score).':'No nonconstant pathway genes have complete coverage across all displayed species.',detail);
   if(profile.n){const profileBody=table(['Species','Mean expression z-score'],detail);for(const sp of profile.points){const tr=profileBody.insertRow();tr.insertCell().textContent=sp.species;const c=tr.insertCell();c.textContent=fmt(sp.z);c.style.color=sp.z>0?'#d99b55':'#9eaef5'}}
   const heading=doc.createElement('h4');heading.textContent='Member genes';detail.append(heading);
   const body=table(['Gene','Pearson R'],detail),members=pathway.members.slice().sort((a,b)=>pathway.score<0?a.r-b.r:b.r-a.r);
   for(const row of members){const tr=body.insertRow(),cell=tr.insertCell(),b=doc.createElement('button');b.textContent=row.gene;b.onclick=()=>openGene(row);cell.append(b);tr.insertCell().textContent=fmt(row.r)}
  }
  function list(items,title){
   const h=doc.createElement('h4');h.textContent=title;tables.append(h);
   if(!items.length){p('No matching pathways.',tables);return}
   const body=table(['Pathway','Score','Mean R','Observed R','Tested genes'],tables);
   for(const x of items){const tr=body.insertRow();tr.dataset.pathway=x.id;const a=tr.insertCell(),b=doc.createElement('button');b.textContent=x.name;b.onclick=()=>{selectPathway(x);detail.scrollIntoView({block:'nearest',behavior:'smooth'})};a.append(b);for(const val of [fmt(x.score),fmt(x.meanR),fmt(x.observedR),x.n+' / '+x.total])tr.insertCell().textContent=val;}
  }
  function draw(){
   const searchText=search.value.trim().toLowerCase(),filtered=ranked.filter(x=>(collection.value==='all'||(collection.value==='panel')===(x.source==='VPViz panel'))&&x.name.toLowerCase().includes(searchText)),n=Number(limit.value);
   let up=filtered.filter(x=>x.score>0).sort((a,b)=>b.score-a.score),down=filtered.filter(x=>x.score<0).sort((a,b)=>a.score-b.score);
   if(redundant.checked){up=nonredundant(up,.7,n);down=nonredundant(down,.7,n)}
   tables.replaceChildren();count.textContent=filtered.length.toLocaleString()+' eligible pathways · at least '+min.value+' genes and 20% coverage';
   const displayUp=direction.value==='down'?[]:up.slice(0,n),displayDown=direction.value==='up'?[]:down.slice(0,n);
   if(direction.value!=='down')list(displayUp,'Relatively higher with increasing X');if(direction.value!=='up')list(displayDown,'Relatively lower with increasing X');
   const shown=[...displayUp,...displayDown];if(!shown.some(x=>x.id===chosen)){chosen=null;detail.replaceChildren()}
  }
  function rank(){ranked=rankPathways(rows,all,{minGenes:Number(min.value),observed});draw()}
  min.onchange=rank;for(const x of [direction,collection,redundant,limit])x.onchange=draw;search.oninput=draw;
  download.onclick=()=>{const q=x=>'"'+String(x??'').replace(/"/g,'""')+'"',csv=[['pathway','id','source','score','mean_r','observed_mean_r','observed_n','tested_genes','total_genes','coverage','r_ge_0.7','r_le_-0.7','genes'],...ranked.map(x=>[x.name,x.id,x.source,x.score,x.meanR,x.observedR,x.observedN,x.n,x.total,x.coverage,x.pos,x.neg,x.members.map(r=>r.gene).join(';')])].map(r=>r.map(q).join(',')).join('\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})),a=doc.createElement('a');a.href=url;a.download='VPViz-pathway-trends.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
  rank();
 }).catch(e=>{if(section.isConnected)status.textContent='Pathway screen unavailable: '+(e.message||'Unable to load pathway library')+'. Individual gene results remain available.'});
}
const api={parseGMT,coverageScores,rankPathways,nonredundant,pathwayProfile,render};
if(typeof module==='object'&&module.exports)module.exports=api;else root.VPVizPathways=api;
})(typeof globalThis==='object'?globalThis:this);
