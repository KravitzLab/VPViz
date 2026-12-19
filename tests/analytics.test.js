const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {randomUUID}=require('node:crypto');
const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../assets/analytics.js'),'utf8');
function setup({location={origin:'https://kravitzlab.github.io',pathname:'/VPViz/'},navigator={},optout=false}={}){
 const data=new Map(),sent=[],queue=[],elements={usageDialog:{showModal(){}},usageConsent:{},usageStatus:{},openUsage:{},vpVersion:{textContent:'v0.17.1'}};
 if(optout)data.set('vpviz-analytics-choice-v1','no');
 vm.runInNewContext(source,{location,navigator,window:{},document:{getElementById:id=>elements[id]},crypto:{randomUUID},localStorage:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)},fetch:(url,opts)=>{sent.push({url,opts,payload:JSON.parse(opts.body)});return Promise.resolve()},setTimeout:fn=>queue.push(fn)});
 return {data,sent,flush:()=>{while(queue.length)queue.shift()()},toggle:v=>{elements.usageConsent.checked=v;elements.usageConsent.onchange()}};
}
test('visit only with no analytical data',()=>{const a=setup();a.flush();assert.equal(a.sent.length,1);const {payload,opts}=a.sent[0];assert.equal(payload.app,'VPViz');assert.equal(payload.event,'visit');assert.equal(payload.recordings,0);assert.equal(payload.recording_hours,0);assert.equal(payload.session_type,null);assert.equal(opts.referrerPolicy,'no-referrer');assert.deepEqual(Object.keys(payload).sort(),['app','event','event_id','recording_hours','recordings','session_id','session_type','version','visitor_id'].sort());});
test('privacy settings and opt-out disable visits',()=>{for(const opts of [{navigator:{globalPrivacyControl:true}},{navigator:{doNotTrack:'1'}},{optout:true},{location:{origin:'http://localhost',pathname:'/VPViz/'}},{location:{origin:'https://kravitzlab.github.io',pathname:'/FEDViz/'}}]){const a=setup(opts);a.flush();assert.equal(a.sent.length,0)}});
test('opting out cancels queued visits',()=>{const a=setup();const id=a.data.get('vpviz-analytics-visitor-v1');a.toggle(false);a.flush();assert.equal(a.sent.length,0);assert(!a.data.has('vpviz-analytics-visitor-v1'));a.toggle(true);a.flush();assert.equal(a.sent.length,1);assert.notEqual(a.sent[0].payload.visitor_id,id)});
