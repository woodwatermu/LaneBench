import http from 'node:http'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath,pathToFileURL } from 'node:url'
import { Room,fault } from './bench/rooms.mjs'
import { HEROES,LANE,WAVE,ITEMS,VERSION,HZ } from './public/src/rules.js'

const project=path.dirname(fileURLToPath(import.meta.url))
const types={'.wav':'audio/wav','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.webp':'image/webp','.ico':'image/x-icon','.json':'application/json','.txt':'text/plain','.woff2':'font/woff2','.png':'image/png','.mp4':'video/mp4'}
function json(res,status,obj){
  if(!res.destroyed&&!res.writableEnded){
    res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'})
    res.end(JSON.stringify(obj))
  }
}
async function readBody(req){
  if(req.method!=='POST')throw fault('需要 POST',405)
  if(!req.headers['content-type']?.startsWith('application/json'))throw fault('需要 application/json',415)
  const parts=[]
  let size=0
  for await(const chunk of req){
    size+=chunk.length
    if(size>16384)throw fault('请求过大',413)
    parts.push(chunk)
  }
  try{
    const data=JSON.parse(Buffer.concat(parts))
    if(!data||typeof data!=='object'||Array.isArray(data))throw Error()
    return data
  }catch{throw fault('无效 JSON')}
}
function serve(root,pathname,res){
  const name=pathname==='/'?'index.html':pathname.replace(/^\//,'')
  if(!/^[\w./-]+$/.test(name)||name.split('/').some(k=>k.startsWith('.')))throw fault('路径无效',404)
  const type=types[path.extname(name)], file=path.join(root,name)
  if(!type||!fs.statSync(file,{throwIfNoEntry:false})?.isFile()||!fs.realpathSync(file).startsWith(root+path.sep))throw fault('文件不存在',404)
  res.writeHead(200,{'Content-Type':type,'Cache-Control':/webp|woff2|vendor/.test(name)?'public, max-age=3600':'no-cache'})
  fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res)
}
function historySummary(tape){
  const {id,created,config,ticks,players,result,score}=tape
  return {id,created,config,ticks,players,result,score}
}
export function createApp({fast=false,dashboard=null,beforeRequest=null,archive=path.join(project,'.matches')}={}){
  const rooms=new Map(), history=new Map()
  if(archive&&fs.existsSync(archive)){
    for(const name of fs.readdirSync(archive).filter(f=>/^[a-f0-9]{12}\.json$/.test(f)).slice(-500)){
      try{const t=JSON.parse(fs.readFileSync(path.join(archive,name),'utf8'));if(t.result)history.set(t.id,historySummary(t))}catch{}
    }
  }
  const server=http.createServer(async(req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self'; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'")
    try{
      const host=req.headers.host
      if(!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)||req.headers.origin&&req.headers.origin!=='http://'+host)
        throw fault('仅允许本机同源访问',403)
      const url=new URL(req.url,'http://'+host), p=url.pathname
      if(beforeRequest?.(req,res,p))return
      const get=req.method==='GET',key=req.headers.authorization?.replace(/^Bearer /,'')
      if(!p.startsWith('/api/')){
        if(dashboard&&(p==='/bench'||p.startsWith('/bench/')))return dashboard(req,res,p)
        if(!get&&req.method!=='HEAD')throw fault('方法无效',405)
        if(p==='/favicon.ico'){res.writeHead(204);res.end();return}
        serve(path.join(project,'public'),p,res);return
      }
      if(p==='/api/rules'&&get)return json(res,200,{version:VERSION,hz:HZ,heroes:HEROES,lane:LANE,minions:WAVE,items:ITEMS})
      if(p==='/api/history'&&get)return json(res,200,[...history.values()].sort((a,b)=>b.created-a.created).slice(0,100))
      if(p==='/api/rooms'){
        const opts=await readBody(req)
        if(rooms.size>=80){
          const expired=[...rooms.values()].find(r=>['closed','ended'].includes(r.phase)||!r.clients.size&&Date.now()-r.lastSeen>1800000)
          if(!expired)throw fault('房间已满',429)
          expired.close();rooms.delete(expired.id)
        }
        const room=new Room(opts,{fast})
        rooms.set(room.id,room)
        room.once('finish',tape=>{
          history.set(room.id,historySummary(tape))
          if(!archive)return
          try{
            fs.mkdirSync(archive,{recursive:true,mode:0o700})
            const file=path.join(archive,room.id+'.json')
            fs.writeFileSync(file+'.tmp',JSON.stringify(tape),{mode:0o600})
            fs.renameSync(file+'.tmp',file)
          }catch(err){console.error('对局已结束，写入历史失败',err.message)}
        })
        return json(res,201,{id:room.id,hostToken:room.host,keys:room.keys,state:room.state})
      }
      const m=/^\/api\/rooms\/([a-f\d]{12})(?:\/(\w+))?$/.exec(p)
      if(!m)throw fault('路径无效',404)
      const [,id,op]=m,room=rooms.get(id)
      if(!room&&op==='replay'&&get&&archive&&history.has(id)){
        serve(archive,id+'.json',res);return
      }
      if(!room)throw fault('未找到对局',404)
      if(!op&&get)return json(res,200,room.state)
      if(op==='replay'&&get){
        if(!room.game.result)room.hostCheck(key)
        return json(res,200,room.replay())
      }
      if(op==='stream'&&get){
        if(room.clients.size>24)throw fault('观战连接过多',429)
        res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store','Connection':'keep-alive'})
        res.write('retry: 1500\ndata: '+JSON.stringify(room.state)+'\n\n')
        room.clients.add(res)
        res.on('close',()=>room.clients.delete(res));return
      }
      if(op==='control'||op==='manual'){
        room.hostCheck(key)
        const data=await readBody(req)
        if(op==='control')room.control(data)
        else room.manual(data.side,data.action)
        return json(res,200,op==='control'?room.state:{ok:true})
      }
      const side=room.sideOf(key)
      if(op==='turn'&&get){
        const after=Number(url.searchParams.get('after')??-1)
        room.mark(side)
        const send=()=>json(res,200,room.turn(side,after))
        if(room.canPlay(side,after)||!url.searchParams.has('wait')||['ended','closed'].includes(room.phase))return send()
        if(room.listenerCount('change')>=8)throw fault('已有太多等待连接',429)
        const finish=()=>{cleanup();send()}
        const changed=()=>{if(room.canPlay(side,after)||['closed','ended'].includes(room.phase))finish()}
        const cancel=setTimeout(finish,15000)
        function cleanup(){room.off('change',changed);clearTimeout(cancel)}
        room.on('change',changed)
        res.on('close',cleanup)
        return
      }
      if(op==='action')return json(res,200,room.submit(side,await readBody(req)))
      throw fault('接口不存在',404)
    }catch(error){
      json(res,error.status||400,{error:error.message})
    }
  })
  server.on('clientError',(_,socket)=>socket.destroy())
  const clock=setInterval(()=>{
    const now=performance.now()
    for(const r of rooms.values()){
      if(r.phase!=='running')continue
      if(!fast&&Date.now()-r.lastSeen>60000&&!r.clients.size){r.control({op:'pause'});continue}
      r.pump(now)
    }
  },fast?20:8)
  const cleanup=setInterval(()=>{
    for(const [id,r] of rooms){
      if(r.clients.size){
        r.lastSeen=Date.now()
        for(const client of r.clients)if(!client.writableNeedDrain)client.write(': alive\n\n')
      }else if(Date.now()-r.lastSeen>1800000){
        r.close()
        rooms.delete(id)
      }
    }
  },15000)
  clock.unref();cleanup.unref()
  return {server,rooms,history,
    listen(port=0){return new Promise((resolve,reject)=>{
      server.once('error',reject)
      server.listen(port,'127.0.0.1',()=>{server.off('error',reject);resolve('http://127.0.0.1:'+server.address().port)})
    })},
    close(){clearInterval(clock);clearInterval(cleanup);for(const r of rooms.values())r.close();server.close();server.closeAllConnections()}
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const app=createApp()
  const port=Number(process.env.PORT||4180)
  try{
    const url=await app.listen(port)
    console.log('LaneBench  ·  '+url)
    console.log('仅限本机，按 Ctrl+C 停止。')
  }catch(e){console.error(e.code==='EADDRINUSE'?'端口已占用，换一个 PORT 再启动。':e.message);process.exit(1)}
  for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{app.close();process.exit(0)})
}
