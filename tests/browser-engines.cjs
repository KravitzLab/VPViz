'use strict';
const {chromium,firefox}=require('playwright');
const requested=process.env.VPVIZ_TEST_BROWSER;
if(requested&&!['chromium','firefox'].includes(requested))throw Error('Unknown VPVIZ_TEST_BROWSER: '+requested);
const engines=[chromium,firefox].filter(engine=>!requested||engine.name()===requested).map(engine=>({
 name:()=>engine.name(),
 launch:options=>engine.launch({...options,...(engine.name()==='chromium'&&process.env.VPVIZ_CHROMIUM_EXECUTABLE?
  {executablePath:process.env.VPVIZ_CHROMIUM_EXECUTABLE}:{})})
}));
module.exports={engines};
