// Build once per immutable release. Keep the desktop app's file server intact.
import {existsSync,readFileSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {posix} from 'node:path'
import {createHash} from 'node:crypto'
import {brotliCompressSync,constants} from 'node:zlib'
import {heroArt,lobbyMarkup} from '../Platform/web/lobby.js'
import {laneIndex} from '../Platform/web/benchmarks.js'
import {icon} from '../Platform/web/ui.js'

const root=new URL('../Platform/web/',import.meta.url)
const read=file=>readFileSync(new URL(file,root),'utf8')
const json=file=>JSON.parse(read(file))
const types={js:'text/javascript; charset=utf-8',webp:'image/webp',svg:'image/svg+xml',css:'text/css; charset=utf-8'}
const html='text/html; charset=utf-8'

const release=fileURLToPath(new URL('../',import.meta.url)).match(/^\/opt\/gamebench\/releases\/([0-9a-f]{40})\/$/)?.[1]
const client=new URL('./.client/',import.meta.url)
const bundle=/^(platform|part-[A-Z0-9]+)\.js$/

// Follow the compiler's static edges only. Practice, replay and renderer
// chunks are separate downloads initiated by the corresponding page.
function entryFiles(files){
 const manifest=new URL('meta.json',client)
 if(!existsSync(manifest))return ['platform.js']
 const {outputs}=JSON.parse(readFileSync(manifest,'utf8'))
 for(const path of Object.keys(outputs)){
  const name=posix.basename(path)
  if(!bundle.test(name))throw Error('Unexpected client output')
  files.set(name,readFileSync(new URL(name,client)))
 }
 const preload=new Set()
 function visit(path){
  const name=posix.basename(path)
  if(preload.has(name))return
  preload.add(name)
  for(const item of outputs[path].imports){
   if(item.kind==='import-statement'&&!item.external)visit(item.path)
  }
 }
 visit('deploy/.client/platform.js')
 return [...preload]
}

export function buildLobby(){
 const files=new Map(),hash=createHash('sha256')
 for(const folder of ['','field/']){
  for(const item of readdirSync(new URL(folder,root),{withFileTypes:true})){
   if(!item.isFile()||!/^[\w-]+\.(js|css|webp|svg)$/.test(item.name))continue
   const name=folder+item.name,data=readFileSync(new URL(name,root))
   files.set(name,data)
  }
 }
 const entry=entryFiles(files)
 const source=read('index.html')
 const styleLinks=/<link rel="stylesheet" href="\.\/([\w/-]+\.css)">/g
 const sheets=[...source.matchAll(styleLinks)].map(([,name])=>name)
 const css=sheets.map(name=>files.get(name).toString()).join('\n')
 const critical=[...css.matchAll(/\/\* lobby:start \*\/([\s\S]*?)\/\* lobby:end \*\//g)].map(m=>m[1]).join('\n')
 files.set('theme.css',Buffer.from(css))
 if(!release)for(const [name,data] of files)hash.update(name).update(data)
 const version=release||hash.digest('hex').slice(0,40)
 const base='/bench/assets/'+version+'/'
 const links=entry.map(name=>'<link rel="modulepreload" href="'+base+name+'">').join('\n')
 const snapshot={
  examples:[...json('showcase/fields.json'),...json('showcase/index.json')],
  holdout:laneIndex('holdout',json('../../LaneBench/public/holdout/index.json'))
 }
 const template=source.replace(styleLinks,'')
  .replace('本机服务在线','云端服务在线')
  .replace(/<i data-icon="(\w+)"><\/i>/g,(_,id)=>'<i>'+icon(id,id==='diagonal'?14:19)+'</i>')
  .replaceAll('./mark.svg','data:image/svg+xml;base64,'+files.get('mark.svg').toString('base64'))
  .replace('./platform.js',base+'platform.js')
 function document(home){
  let page=template
  if(home){
   page=page.replace('id="games"','id="games" class="active" aria-current="page"')
    .replace(/<div class="pending">[^<]*<\/div>/,()=>lobbyMarkup(snapshot,base))
  }
  // Discover scripts and responsive hero art before parsing the stylesheet.
  const {srcset,sizes}=heroArt(base)
  const hint=home?'<link rel="preload" as="image" fetchpriority="high" imagesrcset="'+srcset+'" imagesizes="'+sizes+'">':''
  const style=home?
   '<style id="lobbyStyle">'+critical+'</style><link rel="preload" as="style" id="fullStyle" href="'+base+'theme.css">':
   '<link rel="stylesheet" href="'+base+'theme.css">'
  return Buffer.from(page.replace('</head>',()=>hint+'\n'+links+'\n'+style+'\n</head>'))
 }
 const home=document(true),app=document(false)
 const worker=readFileSync(new URL('./lobby-worker.js',import.meta.url))
 // Compress once, not in the request path. Caddy handles other encodings.
 const compressed=new Map()
 for(const body of [home,app,files.get('theme.css'),...entry.map(name=>files.get(name))]){
  compressed.set(body,brotliCompressSync(body,{params:{[constants.BROTLI_PARAM_QUALITY]:10}}))
 }
 function send(req,res,body,type,control){
  if(compressed.has(body)){
   res.setHeader('Vary','Accept-Encoding')
   if((req.headers['accept-encoding']||'').split(',').some(token=>token.trim().toLowerCase()==='br')){
    res.setHeader('Content-Encoding','br')
    body=compressed.get(body)
   }
  }
  res.writeHead(200,{'Content-Type':type,'Content-Length':body.length,'Cache-Control':control})
  res.end(req.method==='HEAD'?undefined:body)
  return true
 }
 return function lobby(req,res,path){
  if(req.method!=='GET'&&req.method!=='HEAD')return false
  if(path==='/bench/lobby-worker.js')return send(req,res,worker,types.js,'no-cache')
  if(path==='/bench/'||path==='/bench/index.html'){
   const plain=!req.url.includes('?')
   if(plain)res.setHeader('X-GameBench-Lobby','public')
   return send(req,res,plain?home:app,html,plain?'public, max-age=60':'no-store')
  }
  if(!path.startsWith('/bench/assets/'))return false
  const match=/^\/bench\/assets\/([a-f0-9]{40})\/((?:field\/)?[\w-]+\.(js|css|webp|svg))$/.exec(path)
  if(!match)return false
  const [,id,name,ext]=match
  let data=files.get(name)
  if(id!==version){
   // A tab opened immediately before a rollout can still load its own lazy
   // chunks from an immutable, root-owned release kept by the rollback policy.
   if(!release||(!data&&!bundle.test(name)))return false
   const dir='/opt/gamebench/releases/'+id+'/'
   const paths=name==='theme.css'?sheets.map(file=>dir+'Platform/web/'+file):
    [dir+(bundle.test(name)?'deploy/.client/':'Platform/web/')+name]
   if(!paths.every(file=>existsSync(file)))return false
   data=paths.length===1?readFileSync(paths[0]):Buffer.from(paths.map(file=>readFileSync(file,'utf8')).join('\n'))
  }
  if(!data)return false
  return send(req,res,data,types[ext],'public, max-age=31536000, immutable')
 }
}
