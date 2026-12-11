'use strict';
(function(root){
  async function decodeCounts(input,n){
    if(!Number.isSafeInteger(n)||n<=0)throw Error('Invalid cell count');
    let bytes=input instanceof Uint8Array?input:new Uint8Array(input);
    // HTTP may transparently decompress a file served with Content-Encoding.
    if(bytes[0]===31&&bytes[1]===139){
      if(typeof DecompressionStream==='undefined')throw Error('This dataset requires a modern browser with gzip support');
      bytes=new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    }
    if(bytes.length%8!==0)throw Error('Truncated gene file');
    const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),result=new Float64Array(n);
    let last=-1;
    for(let k=0;k<bytes.length;k+=8){
      const i=view.getUint32(k,true),count=view.getUint32(k+4,true);
      if(i<=last||i>=n||count===0)throw Error('Invalid sparse count record');
      result[i]=count;last=i;
    }
    return result;
  }
  const api={decodeCounts};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.VPVizGeneFormat=api;
})(globalThis);
