const assert=require('node:assert/strict');
const E=require('../assets/evolution.js');
const names=['zero','a','b','insr','glp1r','unique','ambiguous','zero2'];
const species=['mouse','rat','marmoset','human'];
const sources=species.map((sp,i)=>({id:sp,species:sp,source:{genes:names},lookup:new Map(names.map((g,j)=>[g,g==='unique'&&i===3||g==='ambiguous'?-1:j]))}));
const make=counts=>counts.map(det=>({n:100,det,complete:true,sum:det.map(v=>v*.7)}));
const reference=E.commonBackground(sources);
assert.deepEqual(reference,['zero','a','b','insr','glp1r','zero2']);
const scaled=make([1,1,2,3].map(f=>[0,5*f,5*f,10*f,15*f,2*f,9*f,0]));
for(const metric of ['detection','mean']){
 const ranks=E.percentileRanks(sources,scaled,reference,metric);
 for(const r of ranks){
  assert.deepEqual([...r],[100/6,50,50,75,275/3,NaN,NaN,100/6]); // tied zeros and positive values
 }
 const raw=E.scoreGenes(sources,scaled,reference,metric,4,0);
 assert(raw.some(r=>r.gene==='INSR'&&r.r>.9));
 assert.equal(E.scoreGenes(sources,scaled,reference,metric,4,0,null,scaled,'rank','species',ranks).length,0);
 assert.equal(E.scoreGenes(sources,scaled,reference,metric,4,0,E.backgroundFactors(sources,scaled,reference,metric)).length,0);
}
const changed=make([[0,10,20,5,30,40,9,0],[0,10,20,5,30,40,9,0],[0,10,20,15,30,40,9,0],[0,10,20,40,30,40,9,0]]);
const ranks=E.percentileRanks(sources,changed,reference,'detection');
const panel=['insr','glp1r','zero','unique','ambiguous','notmeasured'];
const observed=E.scoreGenes(sources,changed,panel,'detection',3,0);
const background=E.scoreGenes(sources,changed,panel,'detection',3,0,E.backgroundFactors(sources,changed,reference,'detection'));
const percentile=E.scoreGenes(sources,changed,panel,'detection',3,0,null,changed,'rank','species',ranks);
const insr=percentile.find(r=>r.gene==='INSR');
assert(insr.r>.9);
assert.equal(insr.values.length,4);
assert.deepEqual(insr.values.map(v=>v.value),[125/3,125/3,175/3,275/3]);
assert(!percentile.some(r=>['ZERO','UNIQUE','AMBIGUOUS','NOTMEASURED'].includes(r.gene)));
assert.equal(E.scoreGenes(sources,changed,panel,'detection',3,41,null,changed,'rank','species',ranks).length,0); // raw detection floor
assert.deepEqual(E.scoreGenes(sources,changed,['insr'],'detection',3,0,null,changed,'rank','species',ranks),[insr]); // independent of requested panel
const table=E.comparisonRows({keys:panel,observed,background,percentile});
assert.equal(table.length,panel.length);
assert.equal(table.find(r=>r.gene==='INSR').delta,insr.r-observed.find(r=>r.gene==='INSR').r);
assert.equal(table.find(r=>r.gene==='NOTMEASURED').percentile,undefined);
assert.equal(table.find(r=>r.gene==='ZERO').delta,undefined);
assert.throws(()=>E.percentileRanks(sources,changed.map(p=>({...p,complete:false})),reference,'detection'),/Complete summaries/);
assert.throws(()=>E.percentileRanks(sources,make(species.map(()=>names.map(()=>0))),reference,'detection'),/No detectable shared reference/);
assert.equal(E.pearson([{x:1,y:.1},{x:2,y:.1},{x:3,y:.1}]),null);

// Exercise both axes and both estimators with a full-size reference, duplicate
// mouse datasets, and source-specific gene order. An additive shift changes
// observed R but leaves the ranking intact. A moving INSR changes its rank.
const symbols=Array.from({length:40},(_,j)=>j===10?'insr':'gene'+j);
const studies=['mouse','mouse','rat','macaque','baboon','human'].map((species,i)=>{
 const genes=i%2?symbols.slice().reverse():symbols;
 return {id:'study'+i,species,source:{genes},lookup:new Map(genes.map((g,j)=>[g,j]))};
});
const shared=E.commonBackground(studies);
function fixture(changing){
 return make(studies.map((s,i)=>s.source.genes.map(g=>{
  const base=changing&&g==='insr'?[2,7,9,22,31,39][i]:symbols.indexOf(g)+1;
  return base+[0,0,2,12,12,20][i];
 })));
}
for(const metric of ['mean','detection'])for(const axis of ['rank','brainMass'])for(const trend of ['species','datasets']){
 const results=changing=>{
  const data=fixture(changing),ranks=E.percentileRanks(studies,data,shared,metric);
  const score=r=>E.scoreGenes(studies,data,['insr'],metric,5,0,null,data,axis,trend,r);
  assert(score(null)[0].r>.9);
  return score(ranks);
 };
 assert.deepEqual(results(false),[]);
 const [hit]=results(true);
 assert(hit.r>.9);assert.equal(hit.axis,axis);assert.equal(hit.trend,trend);
 assert.equal(hit.points.length,5);assert.equal(hit.values.length,6);
 assert.equal(hit.points.find(p=>p.species==='mouse').y,11.25);
 assert(Math.abs(E.permutationHistogram([hit]).reduce((a,b)=>a+b)-1)<1e-10);
}
// A changing number of tied zeros must never create a hit for an absent signal.
const zeros=make(species.map((_,i)=>[0,i>1?0:1,i>2?0:2,5,30,0,0,0]));
const zr=E.percentileRanks(sources,zeros,reference,'detection');
assert.notEqual(zr[0][0],zr[3][0]);
assert.deepEqual(E.scoreGenes(sources,zeros,['zero'],'detection',4,0,null,zeros,'brainMass','datasets',zr),[]);
console.log('Evolution percentile regression checks passed');
