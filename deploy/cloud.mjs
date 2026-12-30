import {buildLobby} from './lobby.mjs'
import {createApp} from '../LaneBench/server.mjs'
import {app as artillery} from '../ArcBench/server.mjs'
import {dashboard} from '../评测资料/本机展台.mjs'
import {requestBudget,cloudOrigin} from '../Platform/cloud.mjs'
import {isIPv4} from 'node:net'
import {once} from 'node:events'
import {basename} from 'node:path'
import {pathToFileURL} from 'node:url'

export async function serve(lanePort,arcPort){
 if(!cloudOrigin||new URL(cloudOrigin).origin!==cloudOrigin||!cloudOrigin.startsWith('https://')||
    !isIPv4(process.env.GAMEBENCH_PUBLIC_IP))throw Error('Missing or invalid public origin / address')

 const revision=basename(process.cwd())
 const allowPractice=requestBudget(24)
 const lobby=buildLobby()
 function beforeRequest(req,res,path){
  if(path==='/healthz'&&['GET','HEAD'].includes(req.method)){
   res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'})
   res.end(JSON.stringify({ok:true,revision}))
   return true
  }
  if(req.method==='POST'&&path==='/api/rooms'&&!allowPractice(req.headers['x-real-ip']||req.socket.remoteAddress)){
   res.writeHead(429,{'Content-Type':'application/json'})
   res.end(JSON.stringify({error:'创建过于频繁，请稍后再试'}))
   return true
  }
  return lobby(req,res,path)
 }
 const lane=createApp({archive:null,dashboard,beforeRequest}),arc=artillery()
 function close(){
  lane.close()
  arc.close()
  arc.closeAllConnections()
 }
 try{
  const url=await lane.listen(lanePort)
  arc.listen(arcPort,'127.0.0.1')
  await once(arc,'listening')
  return {url,arc:'http://127.0.0.1:'+arc.address().port,close}
 }catch(e){close();throw e}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const server=await serve(4180,4181)
 for(const sig of ['SIGINT','SIGTERM'])process.once(sig,()=>{server.close();process.exit(0)})
}
