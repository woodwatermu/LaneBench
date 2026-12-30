import {createApp} from './LaneBench/server.mjs'
import {app as arcApp} from './ArcBench/server.mjs'
import {fileURLToPath} from 'node:url'
import {spawn} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {dashboard} from './评测资料/本机展台.mjs'
if(+process.versions.node.split('.')[0]<20)throw Error('需要 Node.js 20 或更高版本')
const close=[]
const requested=process.argv.find(arg=>arg.startsWith('--port='))
const firstPort=requested?Number(requested.slice(7)):4180
if(!Number.isInteger(firstPort)||firstPort<1||firstPort>65534)throw Error('起始端口必须为 1 到 65534 的整数')
const absolute=name=>fileURLToPath(new URL(name,import.meta.url))
const listenArc=async port=>{
 const svc=arcApp()
 await new Promise((ok,fail)=>{svc.once('error',fail);svc.listen(port,'127.0.0.1',ok)})
 close.push(()=>{svc.close();svc.closeAllConnections()})
}
const listenLane=async port=>{
 const svc=createApp({dashboard})
 try{await svc.listen(port);close.push(()=>svc.close())}
 catch(e){svc.close();throw e}
}
async function start(name,port,startFn){
 const url='http://127.0.0.1:'+port+'/'
 try{
   await startFn(port)
   return name+' 已启动　'+url
 }catch(e){
   if(e.code!=='EADDRINUSE')throw e
   const home=await fetch(url,{signal:AbortSignal.timeout(2200),redirect:'error'})
   if(!home.ok||!(await home.text()).includes('<title>'+name+' · '))throw Error('端口 '+port+' 正由另一个应用使用')
   if(name==='LaneBench'){
     // A second checkout may be running on the usual port. Don't open an
     // older game's lobby when this package contains a newer season.
     const index=JSON.parse(readFileSync(new URL('./Platform/league/data/index.json',import.meta.url)))
     const current=await fetch(url+'bench/league/preview.json',{signal:AbortSignal.timeout(2200),redirect:'error'})
     if(!current.ok||(await current.json()).id!==index.id)
       throw Object.assign(Error('端口 '+port+' 正在运行其他版本的 GameBench'),{otherSeason:true})
   }
   return name+' 正在运行　'+url
 }
}
try{
 let port=firstPort,main
 for(;;){
   try{main=await start('LaneBench',port,listenLane);break}
   catch(e){
     if(requested||!e.otherSeason||port>=firstPort+10)throw e
     console.log(e.message+'，保留该服务并尝试下一对端口。')
     port+=2
   }
 }
 const arc=await start('ArcBench',port+1,listenArc)
 console.log(main)
 console.log(arc)
 const url='http://127.0.0.1:'+port+'/bench/'
 const online=await fetch(url,{method:'HEAD',signal:AbortSignal.timeout(2200),redirect:'error'}).then(r=>r.ok).catch(()=>false)
 const home=online?url:absolute('./对战台.html')
 console.log('GameBench 游戏评测平台　'+home)
 if(process.platform==='darwin'&&!process.argv.includes('--no-open')){
   const p=spawn('/usr/bin/open',[home],{stdio:'ignore',detached:true})
   p.unref()
 }
 if(close.length)console.log('保持此窗口打开即可对局。按 Ctrl+C 可停止本次启动的服务。')
}catch(e){
 console.error('启动异常，'+e.message)
 for(const quit of close)quit()
 process.exitCode=1
}
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>{for(const quit of close)quit();process.exit(0)})
