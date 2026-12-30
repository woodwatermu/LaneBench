// A local trial passes a compressed replay in the URL fragment. The server
// receives only GET /. The fragment is removed as soon as it is read.
export async function linkedReplay(limit){
 const data=location.hash.slice('#duel='.length)
 history.replaceState(null,'',location.pathname+location.search)
 if(typeof DecompressionStream!=='function')throw Error('请在对局记录中手动导入 JSON 回放')
 if(!data.length||data.length>870000||!/^[a-zA-Z0-9+/]+={0,2}$/.test(data))throw Error('本机对局数据无效')
 const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0))
 const source=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader()
 const chunks=[]
 let n=0
 for(;;){
  const {value,done}=await source.read()
  if(done)break
  n+=value.length
  if(n>limit){await source.cancel();throw Error('本机对局文件过大')}
  chunks.push(value)
 }
 return JSON.parse(await new Blob(chunks).text())
}
export function attachedBooks(tape,validate){
 if(!tape?.tactics)return
 const q=tape.tactics
 if(Object.keys(q).length!==2||!q.blue||!q.red)throw Error('行为书不完整')
 const role=tape.onlyHero
 if(role!==undefined&&role!==tape.config?.hero)throw Error('行为书与回放职业不一致')
 validate(q.blue,role);validate(q.red,role)
}
export function saveBook(book,label){
 const url=URL.createObjectURL(new Blob([JSON.stringify(book,null,2)],{type:'application/json'}))
 const a=document.createElement('a')
 a.href=url;a.download=label+'.json';a.click()
 setTimeout(()=>URL.revokeObjectURL(url),4000)
}
