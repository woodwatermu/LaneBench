import {createServer} from 'node:http'
import {createReadStream,realpathSync,statSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {join,extname,sep} from 'node:path'
const root=realpathSync(fileURLToPath(new URL('./public',import.meta.url)))
const shared=realpathSync(fileURLToPath(new URL('../LaneBench/public',import.meta.url)))
const types={'.css':'text/css','.html':'text/html','.js':'text/javascript','.svg':'image/svg+xml','.webp':'image/webp','.json':'application/json','.wav':'audio/wav'}
export function app(){
 return createServer((req,res)=>{
  const fail=code=>{res.writeHead(code);res.end()}
  try{
   const host=req.headers.host
   if(!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)||req.headers.origin&&req.headers.origin!=='http://'+host)return fail(403)
   if(!['GET','HEAD'].includes(req.method))return fail(405)
   const {pathname:p}=new URL(req.url,'http://'+host)
   const name=p==='/'?'index.html':p.slice(1)
   if(!/^[\w./-]+$/.test(name)||name.split('/').some(q=>q.startsWith('.')))return fail(404)
   const base=/^(vendor\/three\.(core|module)\.min\.js|src\/sculpt\.js|arena\.css)$/.test(name)?shared:root
   const type=types[extname(name)],file=join(base,name)
   if(!type||!statSync(file,{throwIfNoEntry:false})?.isFile()||!realpathSync(file).startsWith(base+sep))return fail(404)
   res.writeHead(200,{'X-Content-Type-Options':'nosniff','Content-Type':type,'Cache-Control':name.startsWith('art/')?'public,max-age=3600':'no-cache',
    'Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; connect-src 'self'; worker-src 'self'; media-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'"})
   if(req.method==='HEAD')return res.end()
   createReadStream(file).on('error',()=>res.destroy()).pipe(res)
  }catch{return fail(400)}
 })
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const server=app()
 server.listen(Number(process.env.PORT)||4181,'127.0.0.1',()=>console.log('ArcBench · http://127.0.0.1:'+server.address().port+'/'))
}
