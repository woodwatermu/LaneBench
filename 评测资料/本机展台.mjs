import {cloudOrigin,archiveLinks} from '../Platform/cloud.mjs'
import {platform} from '../Platform/server.mjs'
const lobby=platform()
import {createReadStream,realpathSync,statSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {join,extname,sep} from 'node:path'
const root=realpathSync(fileURLToPath(new URL('../',import.meta.url)))
const allowed=[
 /^(对战台\.html|使用说明\.md|42秒实录\.mp4)$/,
 /^(中路|炮战|全流程|新游戏)录像\/(index\.html|acceptance\.mp4|chapters\.json)$/,
 /^评测资料\/(评测报告\.(html|md)|分组统计\.json|对战台\.css|(对战台|对局数据|战局曲线|本机引擎|新建评测|导出整批)\.js|(中路|炮战)逐局成绩\.csv|插图\/(中路\.jpg|炮战\.webp))$/,
 /^NeonConnect\/说明\.md$/,
 /^(LaneBench|ArcBench)\/(README\.md|docs\/(参赛题\.txt|(行为书实录|行为书协议|初版行为书实录|初版行为书协议|移动对照|美术素材|智能体接入|实战参考)\.md))$/,
 /^(LaneBench|ArcBench)\/public\/(strategies\/(codex|neon)|(matches|holdout|challenge)\/(?:warrior|ranger|mage|harbor|rift|ridge|bastion)-\d+-[AB])\.json$/
]
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.md':'text/plain','.txt':'text/plain','.csv':'text/csv','.json':'application/json','.webp':'image/webp','.jpg':'image/jpeg','.mp4':'video/mp4'}
const invalid=(res,code)=>{res.writeHead(code);res.end()}
function range(value,size){
 if(!value)return [0,size-1]
 const m=/^bytes=(\d*)-(\d*)$/.exec(value)
 if(!m||(!m[1]&&!m[2]))return
 const start=m[1]?Number(m[1]):Math.max(0,size-Number(m[2]))
 const end=m[1]&&m[2]?Math.min(Number(m[2]),size-1):size-1
 if(start>end||!Number.isSafeInteger(start)||!Number.isSafeInteger(end))return
 return [start,end]
}
export function dashboard(req,res,pathname){
 if(pathname==='/bench'){res.writeHead(302,{Location:'/bench/'});res.end();return}
 let name
 try{name=decodeURIComponent(pathname.slice(7))}catch{return invalid(res,400)}
 if(lobby(req,res,name))return
 if(req.method!=='GET'&&req.method!=='HEAD')return invalid(res,405)
 // Public clones serve playable replays. Only offer local movies if bundled.
 if(name==='media.json'){
  const has=rel=>statSync(join(root,rel),{throwIfNoEntry:false})?.isFile()===true
  const ids=['中路','炮战','全流程','新游戏'].filter(id=>has(id+'录像/acceptance.mp4')&&has(id+'录像/index.html'))
  if(has('42秒实录.mp4'))ids.push('short')
  if(has('NeonConnect/说明.md'))ids.push('route')
  res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'})
  res.end(req.method==='HEAD'?'':JSON.stringify(ids));return
 }
 if(!allowed.some(re=>re.test(name)))return invalid(res,404)
 const src=join(root,name)
 const info=statSync(src,{throwIfNoEntry:false})
 if(!info?.isFile()||!realpathSync(src).startsWith(root+sep)||realpathSync(src)!==src)return invalid(res,404)
 const ext=extname(src),type=mime[ext]
 // Only allow the built-in chapter player's own inline code. The dashboard worker is a local Blob.
 let grant=''
 if(ext==='.html'&&name.endsWith('录像/index.html')){
  const code=readFileSync(src,'utf8').match(/<script>([\s\S]*?)<\/script>/)?.[1]
  if(code)grant=" 'sha256-"+createHash('sha256').update(code.replaceAll('\r\n','\n')).digest('base64')+"'"
 }
 res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'"+grant+"; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; connect-src 'self' blob:; media-src 'self' blob:; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
 res.setHeader('Content-Type',type+(/^(text\/|application\/)/.test(type)?'; charset=utf-8':''))
 res.setHeader('Cache-Control','no-cache')
 if(cloudOrigin&&['对战台.html','评测资料/评测报告.html','评测资料/对局数据.js'].includes(name)){
   const data=Buffer.from(archiveLinks(readFileSync(src,'utf8'),cloudOrigin))
   res.setHeader('Content-Length',data.length)
   return res.end(req.method==='HEAD'?'':data)
 }
 res.setHeader('Accept-Ranges','bytes')
 const span=range(req.headers.range,info.size)
 if(!span){res.setHeader('Content-Range','bytes */'+info.size);return invalid(res,416)}
 const [start,end]=span
 if(req.headers.range)res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+info.size)
 res.setHeader('Content-Length',end-start+1)
 res.writeHead(req.headers.range?206:200)
 if(req.method==='HEAD'){res.end();return}
 const f=createReadStream(src,{start,end})
 res.once('close',()=>f.destroy())
 f.on('error',()=>res.destroy()).pipe(res)
}
