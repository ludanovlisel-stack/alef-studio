// Usage (from the project folder): node docs/little-ember-review/12-final/rebuild-books-webp.cjs public/ember/book-stack.v2.glb <out.glb>
// Rewrites only the three textures of a GLB as WebP (EXT_texture_webp); geometry, UVs, material values stay byte-for-byte
const fs=require("fs"),path=require("path"),sharp=require(path.resolve("node_modules/sharp"));
const [,,inp,outp]=process.argv;const b=fs.readFileSync(inp);
const jl=b.readUInt32LE(12);const j=JSON.parse(b.slice(20,20+jl).toString());const binStart=20+jl+8;const binLen=b.readUInt32LE(20+jl);const bin=b.slice(binStart,binStart+binLen);
const opts=[{quality:95,effort:6},{lossless:true,effort:6},{nearLossless:true,quality:60,effort:6}];
(async()=>{
 const imgViews=new Set(j.images.map(i=>i.bufferView));
 const parts=[];let off=0;const pad=(n)=>(4-(n%4))%4;
 const newViews=[];
 const newImg=await Promise.all(j.images.map(async(im,i)=>{const bv=j.bufferViews[im.bufferView];return sharp(bin.slice(bv.byteOffset||0,(bv.byteOffset||0)+bv.byteLength)).webp(opts[i]).toBuffer()}));
 j.bufferViews.forEach((bv,k)=>{let data;const imgIdx=j.images.findIndex(im=>im.bufferView===k);
  data= imgIdx>=0? newImg[imgIdx] : bin.slice(bv.byteOffset||0,(bv.byteOffset||0)+bv.byteLength);
  const nb={...bv,byteOffset:off,byteLength:data.length};newViews.push(nb);parts.push(data);const p=pad(data.length);if(p)parts.push(Buffer.alloc(p));off+=data.length+p});
 j.bufferViews=newViews;j.buffers=[{byteLength:off}];
 j.images=j.images.map(im=>({...im,mimeType:"image/webp"}));
 j.textures=j.textures.map(t=>{const {source,...rest}=t;return {...rest,extensions:{...(t.extensions||{}),EXT_texture_webp:{source}}}});
 j.extensionsUsed=[...new Set([...(j.extensionsUsed||[]),"EXT_texture_webp"])];j.extensionsRequired=[...new Set([...(j.extensionsRequired||[]),"EXT_texture_webp"])];
 let js=Buffer.from(JSON.stringify(j));js=Buffer.concat([js,Buffer.alloc(pad(js.length),0x20)]);const binBuf=Buffer.concat(parts);
 const head=Buffer.alloc(12);head.writeUInt32LE(0x46546C67,0);head.writeUInt32LE(2,4);head.writeUInt32LE(12+8+js.length+8+binBuf.length,8);
 const jh=Buffer.alloc(8);jh.writeUInt32LE(js.length,0);jh.writeUInt32LE(0x4E4F534A,4);const bh=Buffer.alloc(8);bh.writeUInt32LE(binBuf.length,0);bh.writeUInt32LE(0x004E4942,4);
 fs.writeFileSync(outp,Buffer.concat([head,jh,js,bh,binBuf]));console.log("written",outp,(fs.statSync(outp).size/1024|0)+"KB", "images", newImg.map(x=>(x.length/1024|0)+"KB").join(", "));
})();
