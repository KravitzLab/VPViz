// Informational profiling, not a timing gate. Uses the same data server as
// the browser validation suite. Chromium CPU emulation is not real hardware.
'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true});
  const cdp=await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  const begin=Date.now();
  await page.goto('http://127.0.0.1:8000/#view=1&datasets=mouse,macaque,baboon&studies=yang&tab=UMAP&gene=Drd2&annotationScheme=shared',{timeout:120000});
  await page.waitForFunction(()=>typeof lastSlice!=='undefined'&&lastSlice?.d?.parts?.length===3&&document.querySelectorAll('#output canvas').length===6,{},{timeout:120000});
  console.log('Mobile emulation initial 3-source UMAP: '+(Date.now()-begin)+' ms');
  const timings=await page.evaluate(async()=>{
   const measure=async fn=>{const t=performance.now();await fn();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return Math.round(performance.now()-t)};
   const gene=resolve('Drd1');if(!gene)throw Error('Missing benchmark gene');$('gene').value=gene;
   const changed=await measure(()=>render()),warm=await measure(()=>render());
   if(out.querySelectorAll('canvas').length!==6)throw Error('Expected six UMAP canvases');
   tab='Cross-species';
   const panel=[...$('panel').options].find(o=>o.value.split(',').length>=3&&o.value.split(',').length<=12);
   if(!panel)throw Error('No benchmark marker panel');$('panel').value=panel.value;
   const panelFirst=await measure(()=>render()),panelRepeat=await measure(()=>render());
   const genes=out.querySelectorAll('.cross-panel-gene').length;
   return {profiles:lastSlice.ids.length,changed,warm,panelFirst,panelRepeat,genes};
  });
  assert(timings.profiles>0&&timings.genes>=3);
  console.log('Mobile-sized Chromium, 4x CPU throttle (ms): '+JSON.stringify(timings));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
