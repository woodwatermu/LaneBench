'use strict'
// Standard ZIP entries with UTF-8 names. All inputs are already local Blobs.
// Write one file at a time to keep peak memory low even with 600 replays.
window.exportSeries=async function(entries,onTick){
 const table=new Uint32Array(256)
 for(let i=0;i<256;i++){
  let c=i
  for(let n=0;n<8;n++)c=c&1?0xedb88320^(c>>>1):c>>>1
  table[i]=c>>>0
 }
 const crc32=bytes=>{
  let a=0xffffffff
  for(const value of bytes)a=table[(a^value)&255]^(a>>>8)
  return (a^0xffffffff)>>>0
 }
 let compress=false
 try{compress=!!new CompressionStream('deflate-raw')}catch{}
 const files=[],central=[],encoder=new TextEncoder(),now=new Date()
 const time=now.getHours()<<11|now.getMinutes()<<5|now.getSeconds()>>1
 const date=(now.getFullYear()-1980)<<9|(now.getMonth()+1)<<5|now.getDate()
 let offset=0,dirSize=0
 for(const [i,[name,blob]] of entries.entries()){
  const bytes=new Uint8Array(await blob.arrayBuffer()),path=encoder.encode(name),crc=crc32(bytes)
  const encoded=compress?await new Response(blob.stream().pipeThrough(new CompressionStream('deflate-raw'))).blob():blob
  const method=encoded.size<bytes.length?8:0,body=method?encoded:blob
  const local=new DataView(new ArrayBuffer(30))
  local.setUint32(0,0x04034b50,true)
  local.setUint16(4,20,true)
  local.setUint16(6,0x800,true)
  local.setUint16(8,method,true)
  local.setUint16(10,time,true)
  local.setUint16(12,date,true)
  local.setUint32(14,crc,true)
  local.setUint32(18,body.size,true)
  local.setUint32(22,bytes.length,true)
  local.setUint16(26,path.length,true)
  const dir=new DataView(new ArrayBuffer(46))
  dir.setUint32(0,0x02014b50,true)
  dir.setUint16(4,20,true)
  new Uint8Array(dir.buffer,6,26).set(new Uint8Array(local.buffer,4))
  dir.setUint32(42,offset,true)
  files.push(local.buffer,path,body)
  central.push(dir.buffer,path)
  offset+=30+path.length+body.size
  dirSize+=46+path.length
  if(i%4===0||i+1===entries.length)onTick(i+1,entries.length)
 }
 const end=new DataView(new ArrayBuffer(22))
 end.setUint32(0,0x06054b50,true)
 end.setUint16(8,entries.length,true);end.setUint16(10,entries.length,true)
 end.setUint32(12,dirSize,true);end.setUint32(16,offset,true)
 return new Blob([...files,...central,end.buffer],{type:'application/zip'})
}
