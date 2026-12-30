// Only the exact public lobby document. Never intercept games, the API,
// agent endpoints, archives, query strings or requests with credentials.
const lobby=new URL('./',self.location.href).href
const name='gamebench-public-lobby-v1'

async function refresh(cache){
 const response=await fetch(lobby,{cache:'no-cache',credentials:'omit',redirect:'error'})
 if(response.ok&&response.headers.get('X-GameBench-Lobby')==='public'){
  await cache.put(lobby,response.clone()).catch(()=>{})
 }
 return response
}
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  // Reuse the fresh HTML the browser just downloaded, if it is still valid.
  const page=await fetch(lobby,{credentials:'omit',redirect:'error'})
  if(!page.ok||page.headers.get('X-GameBench-Lobby')!=='public')return
  const cache=await caches.open(name)
  await cache.put(lobby,page)
  await self.skipWaiting()
 })())
})
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()))
self.addEventListener('fetch',event=>{
 const r=event.request
 if(r.method!=='GET'||r.mode!=='navigate'||r.url!==lobby||r.headers.has('Authorization'))return
 const stored=caches.open(name).then(async cache=>{
  const page=await cache.match(lobby)
  const age=page?Date.now()-Date.parse(page.headers.get('Date')):Infinity
  return {cache,page,age:age>=0?age:Infinity}
 })
 // Keep repeated opens local. After a minute refresh in the background.
 // Never serve a document over five minutes old without checking the server.
 const updated=stored.then(({cache,page,age})=>age<60000?page:refresh(cache))
 event.waitUntil(updated.then(()=>{},()=>{}))
 event.respondWith(stored.then(({page,age})=>age<300000?page:updated).catch(()=>fetch(r)))
})
