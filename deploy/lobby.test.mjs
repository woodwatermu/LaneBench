import {after,before,test} from 'node:test'
import assert from 'node:assert/strict'
import {gzipSync} from 'node:zlib'
import {existsSync,readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

let app,site
before(async()=>{
 process.env.GAMEBENCH_PUBLIC_ORIGIN='https://gamebench.example.org'
 process.env.GAMEBENCH_PUBLIC_IP='192.0.2.1'
 const {serve}=await import('./cloud.mjs')
 app=await serve(0,0)
 site=app.url+'/bench/'
})
after(()=>app?.close())

test('the first HTML response contains real navigation, artwork, standings and samples',async()=>{
 const res=await fetch(site,{headers:{'Accept-Encoding':'identity'}}),page=await res.text()
 assert.equal(res.headers.get('x-gamebench-lobby'),'public')
 assert.match(res.headers.get('cache-control'),/max-age=60/)
 assert.match(res.headers.get('content-security-policy'),/script-src 'self';/)
 assert.doesNotMatch(page,/正在打开评测平台|rel="stylesheet"|<script[^>]*>[^<]+<\/script>/)
 assert.match(page,/云端服务在线/)
 assert.equal((page.match(/class="game gameCard"/g)||[]).length,5)
 assert.equal((page.match(/class="summaryModel"/g)||[]).length,2)
 assert.equal((page.match(/class="clip"/g)||[]).length,2)
 assert.match(page,/联赛回放/)
 assert.match(page,/\?example=s1-arc-/)
 assert.doesNotMatch(page,/league\/index\.json|inputSha256|<template[^>]*>.{5000,}<\/template>/)
 for(const game of ['lane','arc','tide','deck','drop'])assert.ok(page.includes('href="?game='+game+'"'))
 const head=await fetch(site,{method:'HEAD',headers:{'Accept-Encoding':'identity'}})
 assert.equal(Number(head.headers.get('content-length')),Buffer.byteLength(page))
 assert.equal(await head.text(),'')
 const images=new Set([...page.matchAll(/<img [^>]*?src="([^"]+)"/g)].map(m=>m[1]).filter(url=>!url.startsWith('data:')))
 const style=page.match(/id="fullStyle" href="([^"]+)"/)[1]
 assert.match(page,/<style id="lobbyStyle">[\s\S]*\.gameCard/)
 assert.doesNotMatch(page,/\.fieldMode|\.rosterConfig|\.scoreHud\{|\.rankFilters\{/)
 assert.match(style,/\/theme\.css$/)
 const modules=[...page.matchAll(/rel="modulepreload" href="([^"]+)"/g)].map(m=>m[1])
 assert.equal(images.size,8)
 assert.ok(modules.length>=1&&modules.length<=3)
 assert.equal(new Set(modules).size,modules.length)
 let bytes=gzipSync(page).length
 for(const url of [...images,...modules,style]){
  assert.match(url,/^\/bench\/assets\/[\da-f]{40}\/[\w.-]+$/)
  const file=await fetch(new URL(url,site))
  assert.equal(file.status,200,url)
  assert.match(file.headers.get('cache-control'),/immutable/)
  const data=Buffer.from(await file.arrayBuffer())
  assert.ok(data.length>100)
  bytes+=url.endsWith('.webp')?data.length:gzipSync(data).length
 }
 const bundled=existsSync(new URL('./.client/meta.json',import.meta.url))
 if(process.env.CI)assert.ok(bundled,'CI must exercise the split production build')
 if(bundled){
  assert.ok(bytes<245*1024,'1x desktop shell, art, styles and initial JS exceed 245 KiB')
  const {outputs}=JSON.parse(readFileSync(new URL('./.client/meta.json',import.meta.url)))
  for(const path of modules){
   const record=outputs['deploy/.client/'+path.split('/').at(-1)]
   assert.ok(record)
   for(const source of Object.keys(record.inputs))assert.doesNotMatch(source,/\/(watch|viewers|player|gfx|mesh|engine)\.js$/)
  }
 }
})

test('Brotli fits the initial HTML in 13 KiB and preserves the identity response',async()=>{
 const get=encoding=>fetch(site,{headers:{'Accept-Encoding':encoding}})
 const [raw,compressed,disabled]=await Promise.all([get('identity'),get('gzip, br, zstd'),get('br;q=0')])
 assert.equal(compressed.headers.get('content-encoding'),'br')
 assert.match(compressed.headers.get('vary'),/Accept-Encoding/i)
 assert.ok(Number(compressed.headers.get('content-length'))<13*1024)
 assert.equal(disabled.headers.get('content-encoding'),null)
 assert.equal(await compressed.text(),await raw.text())
})

test('query routes, matches, credentials and unknown files are never served as public snapshots',async()=>{
 for(const query of ['?game=arc','?page=rank','?live=fake','?example=mage-223-A','?saved=local']){
  const res=await fetch(site+query)
  assert.equal(res.headers.get('x-gamebench-lobby'),null)
  assert.equal(res.headers.get('cache-control'),'no-store')
  assert.doesNotMatch(await res.text(),/id="lobbyData"|class="game gameCard"/)
 }
 const api=await fetch(site+'api/matches/'+'0'.repeat(24),{headers:{Authorization:'Bearer test'}})
 assert.equal(api.status,404)
 assert.equal(api.headers.get('cache-control'),'no-store')
 const page=await (await fetch(site)).text()
 const prefix=page.match(/\/bench\/assets\/[\da-f]{40}\//)[0]
 for(const name of ['meta.json','server.mjs','index.html','field/invalid.js','%2e%2e%2fcloud.mjs']){
  const res=await fetch(app.url+prefix+name)
  assert.equal(res.status,404,name)
 }
 const worker=await fetch(site+'lobby-worker.js')
 assert.equal(worker.headers.get('cache-control'),'no-cache')
 assert.match(worker.headers.get('content-type'),/^text\/javascript/)
})

test('the worker only handles the exact lobby navigation and expires an old document',async()=>{
 const listeners={},base='https://gamebench.example.org/bench/'
 let cached,requests=0
 const cache={match:async url=>{assert.equal(url,base);return cached?.clone()},
  put:async(url,res)=>{assert.equal(url,base);cached=res}}
 const self={location:{href:base+'lobby-worker.js'},clients:{claim(){}},skipWaiting(){},addEventListener:(name,fn)=>listeners[name]=fn}
 function page(body,age=0){return new Response(body,{headers:{'X-GameBench-Lobby':'public',Date:new Date(Date.now()-age).toUTCString()}})}
 runInNewContext(readFileSync(new URL('./lobby-worker.js',import.meta.url),'utf8'),{
  self,URL,caches:{open:async()=>cache},fetch:async(url,options)=>{
   assert.equal(url,base)
   assert.equal(options.credentials,'omit')
   return page(String(++requests))
  }
 })
 let work,answer
 const event={waitUntil:p=>work=p,respondWith:p=>answer=p}
 const nav={method:'GET',mode:'navigate',url:base,headers:new Headers()}
 listeners.install(event)
 await work
 for(const extra of [{method:'POST'},{mode:'cors'},{headers:new Headers({Authorization:'Bearer fake'})},
  {url:base+'?game=lane'},{url:base+'api/matches'},{url:base+'agents/alpha'},{url:base+'?live=fake'}]){
  listeners.fetch({...event,request:{...nav,...extra}})
  assert.equal(answer,undefined)
 }
 listeners.fetch({...event,request:nav})
 assert.equal(await (await answer).text(),'1')
 assert.equal(requests,1)
 cached=page('cached',90000)
 listeners.fetch({...event,request:nav})
 assert.equal(await (await answer).text(),'cached')
 await work
 assert.equal(requests,2)
 cached=page('expired',301000)
 listeners.fetch({...event,request:nav})
 assert.equal(await (await answer).text(),'3')
})
