'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),{performance}=require('node:perf_hooks');
const app=fs.readFileSync('app.js','utf8');
function block(a,b){const x=app.indexOf(a),y=app.indexOf(b,x+1);assert(x>=0&&y>x);return app.slice(x,y)}
const {orderedPrefetch,geneWindow,summarize,summaryCounts,selectedSourceSamples,singleClusterColors,setShared}=new Function(
 'const datasetSources={mouse:{species:"mouse"},ottenheimer_rat:{species:"rat"}};let shared=false;const useSharedClasses=()=>shared;const getAnnotationGroup=c=>c.shared;const getAnnotationInfo=c=>({color:c.color});'+
 block('const summaryCache=','function canvas(')+block('const sourcePartitionCache=','function crossSelectedDatasets')+
 block('const foldedSourceLookups=','async function crossPanelSummaries(')+block('const singleColorCache=','function compareClusterColors(')+
 'return {orderedPrefetch,geneWindow,summarize,summaryCounts,selectedSourceSamples,singleClusterColors,setShared:x=>shared=x}'
)();
const delay=ms=>new Promise(r=>setTimeout(r,ms));
const oldSummary=(ids,v)=>{let sum=0,pos=0;for(const i of ids){sum+=v[i];pos+=v[i]>0}return {n:ids.length,mean:sum/ids.length,pct:100*pos/ids.length}};
const source={sourceDataset:'mouse',genes:['Drd1','DRD1','Gad2'],cells:[{sample:'A',cluster:'z',shared:'GABA',color:'pink'},{sample:' ',cluster:'a',shared:'Glut',color:'blue'},{sample:'B',cluster:'z',shared:'GABA',color:'pink'},{sample:null,cluster:'a',shared:'Glut',color:'blue'}]};
const rat={sourceDataset:'ottenheimer_rat',genes:['Gad2'],cells:[{sample:'1'},{sample:'2'},{sample:null}]};
const d={cells:[...source.cells.map(c=>({...c,sourceDataset:'mouse'})),...rat.cells.map(c=>({...c,sourceDataset:'ottenheimer_rat'}))],parts:[{id:'mouse',offset:0,d:source},{id:'ottenheimer_rat',offset:4,d:rat}]};
const ids=[0,1,2,3,4,5,6];const s=selectedSourceSamples(d,ids,'mouse');
assert.deepEqual([...s.groups],[['A',[0]],['B',[2]]]);
assert.equal(s.species,'mouse');assert.deepEqual(s.selected,[0,1,2,3]);
assert.equal(s.lookup.get('drd1'),-1);assert.equal(s.lookup.get('gad2'),2);
assert.equal(s,selectedSourceSamples(d,ids,'mouse'));
const ratSamples=selectedSourceSamples(d,ids,'ottenheimer_rat');
assert.deepEqual([...ratSamples.groups],[['Pooled rat sample',[0,1]]]);
assert.equal(ratSamples.species,'rat');assert.deepEqual(ratSamples.selected,[0,1,2]);
assert.deepEqual([...selectedSourceSamples(d,[2,5],'mouse').groups],[['B',[2]]]);
assert.deepEqual([...selectedSourceSamples(source,[2,0],'mouse').groups],[['B',[2]],['A',[0]]]);
for(const shared of [false,true,false]){
 setShared(shared);const expected=shared?new Map(source.cells.map(c=>[c.shared,c.color])):new Map(['a','z'].map((g,i)=>[g,'hsl('+((i*137.508)%360)+' 65% 48%)']));
 assert.deepEqual(singleClusterColors(source),expected);assert.equal(singleClusterColors(source),singleClusterColors(source));
}
const v=new Float64Array([0,1,0,4,5,0,1]);for(const slice of [ids,[1,5,4],[],[6,2,0]]){assert.deepEqual(summarize(slice,v),oldSummary(slice,v));assert.equal(summaryCounts(slice,v).detected,slice.reduce((n,i)=>n+Number(v[i]>0),0));assert.equal(summarize(slice,v),summarize(slice,v));assert.deepEqual(summarize(slice,v.slice().reverse()),oldSummary(slice,v.slice().reverse()));}
async function main(){
 const items=Array.from({length:12},(_,i)=>i);let active=0,max=0,started=0;
 const work=async i=>{active++;started++;max=Math.max(max,active);await delay(18+(i%3)*5);active--;return i*2};
 let t=performance.now(),serial=[];for(const i of items)serial.push([i,await work(i)]);const old=performance.now()-t;
 max=0;started=0;let results=[];t=performance.now();for await(const item of orderedPrefetch(items,geneWindow(4),work))results.push(item);const elapsed=performance.now()-t;
 assert.deepEqual(results,serial);assert.equal(max,4);assert.equal(started,12);
 console.log('Mock four-source gene latency (12 jobs, 18–28 ms each): '+old.toFixed(1)+' ms → '+elapsed.toFixed(1)+' ms ('+(old/elapsed).toFixed(2)+'x)');
 let current=true;started=0;results=[];const job=orderedPrefetch(items,3,async i=>{started++;await delay(8);return i},()=>current);for await(const item of job){results.push(item);current=false;}assert.deepEqual(results,[[0,0]]);assert(started<=4);
 await assert.rejects(async()=>{for await(const _ of orderedPrefetch(items,4,async i=>{await delay(i?1:10);throw Error('gene '+i)})){}},/gene 0/);
 assert.equal(geneWindow(11),2);assert.equal(geneWindow(1),4);
 const n=192443,inds=Array.from({length:n},(_,i)=>i),vec=Float64Array.from(inds,i=>i%3?0:Math.log1p(i%17));assert.deepEqual(summarize(inds,vec),oldSummary(inds,vec));
 function bench(fn){let a=[];for(let i=0;i<25;i++){const t=performance.now();fn();a.push(performance.now()-t)}return a.sort((a,b)=>a-b)[12]}
 const before=bench(()=>oldSummary(inds,vec)),after=bench(()=>summarize(inds,vec));console.log('Repeated summary (192443 synthetic indices): '+before.toFixed(3)+' ms → '+after.toFixed(3)+' ms');
 console.log('Prefetch order, bounds, cancellation, rejection, summary and color/sample cache checks passed');
}

function testEvolution(){
 const E=require('../assets/evolution.js'),sp=Object.keys(E.brainMass);
 const near=(a,b)=>assert(Math.abs(a-b)<1e-9,`${a} vs ${b}`);
 assert.equal(new Set(sp.map(s=>E.axisValue(s,'brainMass'))).size,6);
 near(E.axisValue('mouse','brainMass'),Math.log10(.416));
 const increasing=sp.map(species=>({species,id:species,value:10+2*E.axisValue(species,'brainMass')}));
 near(E.combine(increasing,6,'brainMass').r,1);
 assert.equal(E.combine(increasing.slice(0,3),3,'rank'),null);
 assert(E.combine(increasing.slice(0,3),3,'brainMass'));
 const values=[...increasing,{...increasing[0],value:0},{...increasing[0],value:2*increasing[0].value}];
 const means=E.combine(values,6,'brainMass','species'),weighted=E.combine(values,6,'brainMass','datasets');
 near(means.r,1);assert(weighted.r>0&&weighted.r<means.r);
 const weights=values.map(v=>1/values.filter(x=>x.species===v.species).length),x=values.map(v=>E.axisValue(v.species,'brainMass')),y=values.map(v=>v.value),m=v=>v.reduce((s,a,i)=>s+a*weights[i],0)/6,mx=m(x),my=m(y);
 const cov=(a,b,am,bm)=>m(a.map((v,i)=>(v-am)*(b[i]-bm)));
 near(weighted.r,cov(x,y,mx,my)/Math.sqrt(cov(x,x,mx,mx)*cov(y,y,my,my)));
 near(E.combine([...values,...values],6,'brainMass','datasets').r,weighted.r);
 const constant=sp.map(species=>({species,value:2}));
 assert.equal(E.combine(constant,6,'brainMass','species'),null);
 near(E.combine([...constant,{species:sp[0],value:1},{species:sp[0],value:3}],6,'brainMass','datasets').r,0);
 const row=E.combine(increasing.slice(0,4).map((v,i)=>({...v,value:[.37,.81,.44,.5][i]})),4,'brainMass');
 function perms(xs){if(!xs.length)return [[]];return xs.flatMap((v,i)=>perms(xs.filter((_,j)=>i!==j)).map(p=>[v,...p]))}
 const reference=Array(40).fill(0),all=perms(row.points.map(p=>p.x));for(const xs of all){const r=E.pearson(row.points.map((p,i)=>({...p,x:xs[i]})));reference[Math.min(39,Math.max(0,Math.floor((r+1)*20)))]+=1/all.length;}
 E.permutationHistogram([row]).forEach((v,i)=>near(v,reference[i]));
 near(E.permutationHistogram([row,means,weighted,E.combine(increasing.slice(0,3),3,'brainMass')]).reduce((a,b)=>a+b,0),4);
 const s={id:'mouse',species:'mouse',source:{cells:[{sample:'A'},{sample:'A'},{sample:'B'},{sample:null}],totals:[4,4,4,4]},selected:[0,1,2,3],depthTotals:[4,4,4,4]},v=[Math.log1p(5000),0,Math.log1p(2500),0];
 const b=E.samplePoints(s,v,'detection','background',10);
 assert.deepEqual(b.map(p=>[p.sample,p.n,p.observed,p.value]),[['A',2,50,5],['B',1,100,10]]);
 const d=E.samplePoints(s,v,'detection','depth',1,2);near(d[0].value,100*5/6/2);near(d[1].value,50);
 assert.equal(E.samplePoints({...s,id:'ottenheimer_rat'},v,'detection','observed').length,1);
 const rows=Array.from({length:15068},(_,i)=>E.combine(increasing.map((v,j)=>({...v,value:Math.sin(i*1.29+j*.38)+j*.14})),6,'brainMass'));
 const t=performance.now();const bins=E.permutationHistogram(rows);assert(Math.abs(bins.reduce((a,b)=>a+b,0)-rows.length)<1e-6);console.log('Evolution: exact six-species permutation reference (15,068 genes): '+(performance.now()-t).toFixed(1)+' ms; weighted R, coverage and sample normalization passed');
}
testEvolution();

main().catch(e=>{console.error(e);process.exitCode=1});
