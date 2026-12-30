import {cloudOrigin,requestBudget} from './cloud.mjs'
import {statSync,realpathSync,createReadStream} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {extname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {arena,fieldSeat} from './matches.mjs'
import {seasonReader} from './league/archive.mjs'
import {highlights} from './league/preview.mjs'
import {example} from './agents.mjs'
const root=fileURLToPath(new URL('../',import.meta.url))
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.webp':'image/webp','.wav':'audio/wav','.png':'image/png'}
function reply(res,status,body){
 if(res.destroyed||res.writableEnded)return
 res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'})
 res.end(JSON.stringify(body))
}
function failure(code,message){throw Object.assign(Error(message),{code})}
async function read(req){
 if(req.method!=='POST')failure(405,'请使用 POST')
 if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))failure(415,'仅支持 JSON')
 const parts=[]
 let length=0
 for await(const chunk of req){
   if((length+=chunk.length)>512*1024)failure(413,'请求过大')
   parts.push(chunk)
 }
 try{return JSON.parse(Buffer.concat(parts).toString('utf8')||'{}')}catch{failure(400,'JSON 格式错误')}
}
export function platform(){
 const matches=arena(),allowStart=requestBudget(12),allowRequest=requestBudget(90)
 const league=seasonReader()
 let index,preview
 function serveIndex(req,res,catalog){
   if(!index||index.id!==catalog.id){
     const body=Buffer.from(JSON.stringify(catalog))
     index={id:catalog.id,body,compressed:gzipSync(body)}
   }
   const encoded=/\bgzip\b(?!\s*;\s*q=0(?:\.0*)?(?:\s*,|$))/i.test(req.headers['accept-encoding']||'')
   const tag='W/"'+index.id+'"'
   const headers={'ETag':tag,'Cache-Control':'no-cache','Vary':'Accept-Encoding','Content-Type':'application/json; charset=utf-8'}
   if(req.headers['if-none-match']===tag){
     res.writeHead(304,headers)
     res.end()
     return
   }
   if(encoded)headers['Content-Encoding']='gzip'
   const body=encoded?index.compressed:index.body
   res.writeHead(200,{...headers,'Content-Length':body.length})
   res.end(req.method==='HEAD'?undefined:body)
 }
 async function api(req,res,name){
   try{
     if(req.headers['sec-fetch-site']==='cross-site')failure(403,'请从本机评测平台访问')
     if(cloudOrigin&&req.method==='POST'){
       const ip=req.headers['x-real-ip']||req.socket.remoteAddress
       if(!allowRequest(ip)||(name==='api/matches'&&!allowStart(ip)))
         failure(429,'发起对局过于频繁，请稍后再试')
     }
     if(name==='agents/alpha'||name==='agents/beta'){
       const input=await read(req)
       try{return reply(res,200,example(+(name==='agents/beta'),input))}
       catch{failure(422,'示例接口需要指定游戏和当前战场')}
     }
     if(name==='api/matches'){
       const body=await read(req)
       try{return reply(res,201,matches.create(body))}catch(e){failure(400,e.message)}
     }
     const path=/^api\/matches\/([0-9a-f]{24})(?:\/(tape|stop|retry|pause|resume))?$/.exec(name)
     if(!path)failure(404,'接口不存在')
     const m=matches.access(path[1],req.headers.authorization)
     if(!m)failure(404,'对局已过期或访问凭证不正确')
     if(req.method==='GET'&&!path[2])return reply(res,200,m.snapshot())
     if(req.method==='GET'&&path[2]==='tape'){
       if(!m.tape)failure(409,'本局尚未结算')
       return reply(res,200,m.tape)
     }
     const b=await read(req)
     if(path[2]==='stop')m.close('stopped')
     else if(path[2]==='retry'&&m.phase==='retry'&&!m.busy){
       // Reconnect only failed seats. No half-applied turn or call to a successful opponent.
       const replacements={}
       for(const k of m.ids)if(m.stats[k].error&&b?.[k]){
         try{replacements[k]=fieldSeat(m.game,{...b[k],name:m.players[k]},k)}catch(e){failure(400,e.message)}
       }
       Object.assign(m.seats,replacements)
       void m.run()
     }else if(path[2]==='pause'&&m.phase==='thinking'&&m.game==='arc')m.pause=true
     else if(path[2]==='resume'&&m.phase==='paused')void m.run()
     else failure(409,'此时不能执行该操作')
     reply(res,200,m.snapshot())
   }catch(e){reply(res,Number.isInteger(e.code)?e.code:400,{error:Number.isInteger(e.code)?e.message:'无法处理请求'})}
 }
 function handle(req,res,name){
   if(name.startsWith('api/')||name.startsWith('agents/')){void api(req,res,name);return true}
   if(!['GET','HEAD'].includes(req.method))return false
   if(name.startsWith('league/')){
     try{
       const batch=league()
       const key=/^league\/(s1-[a-z0-9-]+)\.json$/.exec(name)
       if(name==='league/index.json'&&batch){serveIndex(req,res,batch.catalog);return true}
       if(name==='league/preview.json'&&batch){
         if(preview?.id!==batch.catalog.id)preview=highlights(batch.catalog)
         reply(res,200,preview)
         return true
       }
       const data=key?batch?.get(key[1]):null
       if(data)reply(res,200,data)
       else reply(res,404,{error:'联赛记录不存在'})
     }catch{reply(res,500,{error:'联赛存档校验失败'})}
     return true
   }
   if(!name)name='index.html'
   let rel
   if(/^(index\.html|[a-zA-Z0-9_-]+\.(css|webp|js|svg)|showcase\/[\w-]+\.json)$/.test(name))rel='Platform/web/'+name
   else if(/^field\/[a-z0-9-]+\.(js|css|webp|svg)$/.test(name))rel='Platform/web/'+name
   else if(/^arc\/(src|art|sfx)\/[\w.-]+\.(js|webp|wav)$/.test(name))rel='ArcBench/public/'+name.slice(4)
   else if(/^arc\/src\/v1\/[a-z]+\.js$/.test(name))rel='ArcBench/public/'+name.slice(4)
   else if(name==='arc/shared/sculpt.js')rel='LaneBench/public/src/sculpt.js'
   else if(/^arc\/vendor\/three\.(module|core)\.min\.js$/.test(name))rel='LaneBench/public/'+name.slice(4)
   else if(/^art\/[\w-]+\.webp$/.test(name))rel='LaneBench/public/'+name
   else return false
   const f=join(root,rel),type=mime[extname(f)]
   // Even a publisher without per-turn telemetry can announce a new
   // index to a tab that still shows an incomplete round robin.
   if(name==='showcase/league-live.json'&&!statSync(f,{throwIfNoEntry:false})){
     try{reply(res,200,{id:league()?.catalog.id??null})}
     catch{reply(res,503,{error:'赛况暂时无法读取'})}
     return true
   }
   const fail=()=>{res.writeHead(404);res.end();return true}
   if(!type||!statSync(f,{throwIfNoEntry:false})?.isFile()||realpathSync(f)!==f)return fail()
   res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-cache'})
   if(req.method==='HEAD')res.end()
   else createReadStream(f).on('error',()=>res.destroy()).pipe(res)
   return true
 }
 handle.close=()=>matches.close()
 return handle
}
