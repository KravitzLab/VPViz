'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),zlib=require('node:zlib'),{performance}=require('node:perf_hooks');
const app=fs.readFileSync(process.env.VPVIZ_APP||'app.js','utf8');
function block(start,end){const a=app.indexOf(start),b=app.indexOf(end,a+1);assert(a>=0&&b>a);return app.slice(a,b)}
// Use production helpers, not copies. No browser or source network required.
const evalHelpers=new Function(block('const sourcePartitionCache=','function crossSelectedDatasets')+block('function coDetectionStats(','function coexpressionPlots(')+block('function spatialSectionRows(','function spatialPlot(')+'\nreturn {selectedBySource,detectionMasks,coDetectionStats,spatialSectionRows};');
const {selectedBySource,detectionMasks,coDetectionStats,spatialSectionRows}=evalHelpers();
function oldStats(d,ids,v,w){
 const strata=new Map();let first=0,second=0,both=0;
 for(const i of ids){const c=d.cells[i],key=JSON.stringify([c.sourceDataset||d.sourceDataset,String(c.sample??'')]),s=strata.get(key)||{n:0,a:0,b:0};const x=Number(v[i]>0),y=Number(w[i]>0);s.n++;s.a+=x;s.b+=y;first+=x;second+=y;both+=x*y;strata.set(key,s)}
 const n=ids.length,expected=[...strata.values()].reduce((sum,s)=>sum+s.a*s.b/s.n,0);
 return {n,first,second,both,observed_pct:n?100*both/n:null,expected_pct:n?100*expected/n:null,enrichment:expected>0?both/expected:null,second_given_first_pct:first?100*both/first:null,first_given_second_pct:second?100*both/second:null};
}
function oldMasks(d,ids,vectors){const masks=new Uint8Array(d.cells.length);for(const i of ids){let m=0;for(let j=0;j<vectors.length;j++)if(vectors[j][i]>0)m|=1<<j;masks[i]=m}return masks}
function check(d,ids,vectors){
 const partitions=selectedBySource(d,ids);
 for(const p of d.parts||[{id:d.sourceDataset}])assert.deepEqual(partitions.get(p.id),d.parts?ids.filter(i=>d.cells[i].sourceDataset===p.id):ids);
 assert.equal(selectedBySource(d,ids),partitions);
 assert.deepEqual([...selectedBySource(d,ids.slice(0,7)).values()].flat().sort((a,b)=>a-b),ids.slice(0,7).sort((a,b)=>a-b));
 assert.deepEqual(detectionMasks(d,ids,vectors),oldMasks(d,ids,vectors));
 assert.deepEqual(coDetectionStats(d,ids,vectors[0],vectors[1]),oldStats(d,ids,vectors[0],vectors[1]));
}
const synthetic={parts:[{id:'mouse'},{id:'human'},{id:'empty'}],cells:Array.from({length:4096},(_,i)=>({sourceDataset:i<2048?'mouse':'human',sample:[null,'a','b','a,b','a"b',0][i%6]}))};
const idx=Array.from({length:synthetic.cells.length},(_,i)=>i),vectors=[3,5,7].map(m=>Float64Array.from(idx,i=>i%m?0:Math.log1p(i)));
for(const ids of [idx,idx.filter(i=>i%4===0),idx.slice().reverse(),[],[3,2048,5,4094]])check(synthetic,ids,vectors);
check({sourceDataset:'mouse',cells:synthetic.cells.slice(0,2048)},idx.slice(0,2048),vectors.map(a=>a.slice(0,2048)));
function oldSpatial(d,ids,v){
 const all=d.cells.map((c,i)=>({c,i})).filter(({c})=>Number.isFinite(c.spatial_x)&&Number.isFinite(c.spatial_y)),selected=new Set(ids),sections=[...new Set(all.map(({c})=>c.section))],shown=all.filter(({i})=>selected.has(i)),max=Math.max(0,...shown.map(({i})=>v[i]));
 const sectionRows=new Map(sections.map(section=>{const rows=all.filter(({c})=>c.section===section);return [section,{rows,points:rows.filter(({i})=>selected.has(i))}]}));
 return {sectionRows,max};
}
const spatial={cells:idx.map(i=>({section:'section'+i%17,spatial_x:i%3===0?undefined:i%31,spatial_y:i%23}))};
for(const ids of [idx,idx.filter(i=>i%3===1),[]])assert.deepEqual(spatialSectionRows(spatial,ids,vectors[0]),oldSpatial(spatial,ids,vectors[0]));
console.log('Exact partition, mask, co-detection and spatial grouping regression checks passed');
if(process.env.VPVIZ_BENCH_REAL==='1'){
 const gs=['DRD1','SLC17A6','LHX6'],sources=['mouse','macaque','baboon','hmba_human_merscope'],cells=[],parts=[],allVectors=gs.map(()=>[]);
 for(const id of sources){const human=id==='hmba_human_merscope',root=human?'../allen-human/build/':'',d=JSON.parse(fs.readFileSync(human?root+'index.json':id+'.json'));parts.push({id,offset:cells.length});for(const c of d.cells)cells.push({sourceDataset:id,sample:c.sample});
  gs.forEach((g,j)=>{const k=d.genes.findIndex(x=>x.toUpperCase()===g);assert(k>=0);const raw=zlib.gunzipSync(fs.readFileSync(human?root+'genes/'+k+'.bin.gz':id+'-'+g+'.bin.gz'));const n=raw.length/4,v=new Float64Array(d.cells.length);for(let k=0;k<n;k++){const i=raw.readUInt16LE(k*2),x=raw.readUInt16LE((n+k)*2);v[i]=Math.log1p(x*10000/d.totals[i])}allVectors[j].push(...v)});
 }
 const d={parts,cells},ids=Array.from({length:cells.length},(_,i)=>i),vs=allVectors.map(v=>Float64Array.from(v));
 check(d,ids,vs);
 function bench(name,a,b,loops=12){const times=(f)=>{for(let k=0;k<3;k++)f();let a=[];for(let k=0;k<loops;k++){const t=performance.now();f();a.push(performance.now()-t)}return a.sort((x,y)=>x-y)[Math.floor(a.length/2)]};const old=times(a),next=times(b);console.log(name,old.toFixed(2)+'ms',next.toFixed(2)+'ms',(old/next).toFixed(2)+'x')}
 bench('cold partition',()=>parts.map(p=>ids.filter(i=>cells[i].sourceDataset===p.id)),()=>selectedBySource(d,ids.slice()));
 bench('warm partition',()=>parts.map(p=>ids.filter(i=>cells[i].sourceDataset===p.id)),()=>selectedBySource(d,ids));
 bench('three-gene overlay masks (4 sources)',()=>parts.map(()=>oldMasks(d,ids,vs)),()=>detectionMasks(d,ids,vs));
 bench('co-detection exact sample-stratified null',()=>oldStats(d,ids,vs[0],vs[1]),()=>coDetectionStats(d,ids,vs[0],vs[1]));
 const spatialHuman=JSON.parse(fs.readFileSync('../allen-human/build/index.json')),humanIds=Array.from({length:spatialHuman.cells.length},(_,i)=>i),humanV=vs[0].subarray(parts.at(-1).offset);
 assert.deepEqual(spatialSectionRows(spatialHuman,humanIds,humanV),oldSpatial(spatialHuman,humanIds,humanV));
 bench('human spatial grouping',()=>oldSpatial(spatialHuman,humanIds,humanV),()=>spatialSectionRows(spatialHuman,humanIds,humanV));
 console.log(cells.length+' actual VP profiles, three measured genes; median of 12 runs per operation');
}
