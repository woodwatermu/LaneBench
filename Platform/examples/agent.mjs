// A minimal local Agent JSON endpoint. Replace decide() with your own controller.
import {demoTree,isField} from '../web/field/catalog.js'
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
const sample=JSON.parse(readFileSync(new URL('../../LaneBench/public/strategies/codex.json',import.meta.url)))

export function decide(job){
 const {kind,game,observation:o}=job
 if(isField(game)&&kind==='behavior'){
   const i=o.players.indexOf(job.side)
   if(i<0)throw Error('Unknown seat')
   // Replace this sample with the tree produced by your model from job.task.
   return {book:demoTree(game,i)}
 }
 if(game==='lane'&&kind==='strategy'&&Object.hasOwn(sample.roles,o.hero)){
   return {book:{...sample,roles:{[o.hero]:sample.roles[o.hero]}}}
 }
 if(game==='arc'&&kind==='turn'&&o.turn===job.turn){
   // Prefer a direct shot. Break ties by the amount of AP left for this turn.
   const options=o.positions.flatMap(p=>p.tracks.map(([angle,power,hit,x,y])=>{
     const left=o.ap-p.cost+p.refund
     const distance=Math.hypot(o.enemy.x-x,o.enemy.y-34-y)
     return {p,angle,power,left,score:(hit==='direct'?1000:0)-distance+left/8}
   }))
   const best=options.sort((a,b)=>b.score-a.score)[0]
   if(!best)return {position:'stay',angle:42,power:70,gun:'shell',guard:false}
   const {p,angle,power,left}=best
   const gun=left>=o.prices.nova?'nova':'shell'
   return {turn:o.turn,position:p.id,gun,guard:left>=o.prices[gun]+o.prices.guard,angle,power}
 }
 throw Error('Unknown game or request')
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const port=Number(process.argv[2]||8000)
 createServer(async(req,res)=>{
   res.setHeader('Content-Type','application/json')
   if(req.method!=='POST'||req.url!=='/act'){res.writeHead(404);res.end('{}');return}
   if(!/^application\/json\b/i.test(req.headers['content-type']||'')){res.writeHead(415);res.end('{}');return}
   try{
     const chunks=[]
     let bytes=0
     for await(const data of req){
       if((bytes+=data.length)>256*1024)throw Error('body too large')
       chunks.push(data)
     }
     const job=JSON.parse(Buffer.concat(chunks))
     const answer=decide(job)
     res.end(JSON.stringify(answer))
     console.log(job.game,job.side,job.turn??job.kind)
   }catch{
     res.writeHead(422);res.end('{"error":"invalid job"}')
   }
 }).listen(port,'127.0.0.1',()=>console.log('Agent JSON · http://127.0.0.1:'+port+'/act'))
}
