import {createApp} from './LaneBench/server.mjs'
import {app as arcApp} from './ArcBench/server.mjs'
import {fileURLToPath} from 'node:url'
import {spawn} from 'node:child_process'
import {dashboard} from './评测资料/本机展台.mjs'
if(+process.versions.node.split('.')[0]<20)throw Error('需要 Node.js 20 或更高版本')
const close=[]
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
   console.log(name+' 已启动　'+url)
 }catch(e){
   if(e.code!=='EADDRINUSE')throw e
   const home=await fetch(url,{signal:AbortSignal.timeout(2200),redirect:'error'})
   if(!home.ok||!(await home.text()).includes('<title>'+name+' · '))throw Error('端口 '+port+' 正由另一个应用使用')
   console.log(name+' 正在运行　'+url)
 }
}
try{
 await start('LaneBench',4180,listenLane)
 await start('ArcBench',4181,listenArc)
 const url='http://127.0.0.1:4180/bench/'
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
 if(!close.length)process.exitCode=1
}
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,()=>{for(const quit of close)quit();process.exit(0)})
