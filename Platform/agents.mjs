// An endpoint receives only its own request. Keys and addresses never enter a tape.
import {cloudOrigin,provider,socketLookup} from './cloud.mjs'
import {readFileSync} from 'node:fs'
import {request as httpRequest} from 'node:http'
import {request as httpsRequest} from 'node:https'
import {demoTree,isField} from './web/field/catalog.js'
import {AP} from '../ArcBench/public/src/engine.js'
import {HEROES} from '../LaneBench/public/src/rules.js'
import {compileBook} from '../LaneBench/public/src/strategy.js'

export const arcTask=[
 '你在一场 1v1 回合制炮战中亲自控制自己的炮车。只为当前回合决定一次操作，目标是击败敌方。仅返回一个 JSON 对象，无解释，不调用任何工具。',
 '格式 {"position":"stay","gun":"shell","guard":false,"angle":35,"power":70}。position 是你选择的 positions 中一个 id。每回合根据当时局面重新选择位置、武器、护盾、仰角和力度。也可省略 position，在同级字段给出 move 整数（正向敌人，负向后，-88 到 88），或 fly 对象 {"x":640,"deck":2} 指定其他合法落点。三者互斥。',
 '每人 1000 HP，轮到自己时 AP 刷新 100，不能累积。先移动，再选择防御并打一发。位置的 cost 是移动费用（飞行 40，短跳每 4 像素 1），refund 是可立即抵扣的补给返还，实际可用 AP 为 100-cost+refund。补给还会立即回血最多 90。飞行需离对方至少 110，落点有支撑。guard=true 用 25 AP 抵挡下次攻击的 125 点爆炸，不防坠落。总消耗不能超出预算。',
 '弹种 gun 与 AP/最大伤害/挖坑半径：shell 30/256/50，drill 45/183/91，split 60/3×124/41（仰角及±3°同时射击），nova 85/428/82。每次射击可破坏地形，击穿脚下会掉层，落差超过 38 扣血，坠入深渊直接出局。击破对方也能获胜。24 回合后比剩余 HP。',
 'x 向右、y 向下。地面层 deck 为 0/1/2。rock 是脚下厚度，cover 是头顶掩体厚度，abyss 表示下方无底层，flank 表示绕后。炮口自动朝向敌方。风 wind 正向右。angle 为 8–82 整数，power 为 16–100 整数。每个候选点的 tracks 是相同物理引擎的瞄准参考，每行 [仰角,力度,中央弹碰撞类型,落点x,落点y]。direct 命中车体，land 撞岩石。可自由另选参数。history 是已执行的历史动作。只提交你这一次操作。'
].join('\n')
const laneSpec=readFileSync(new URL('../LaneBench/docs/参赛题.txt',import.meta.url),'utf8')
export function laneTask(role){
 return '你是 1v1 中路对局参赛者。只为本局使用的 '+role+'（'+HEROES[role].role+'）生成 JSON 行为书，roles 仅需包含该角色。只返回 JSON，不运行程序。其他规则如下。\n'+laneSpec.slice(laneSpec.indexOf('# LaneBench'))
  .replace(/必须另外补齐法师与射手/g,'本局仅需填充 '+role).replace(/三种职业分别写。/g,'')
  .replace('"warrior":','"'+role+'":').replace('战士策略说明',HEROES[role].role+'策略说明')
}
export function laneBook(data,role){
 const d=data?.book??data,body=d?.roles?.[role]??d
 if(!body||!Array.isArray(body.rules)||!Array.isArray(body.build))throw Error('缺少选定职业的 build 或 rules')
 const selected={plan:typeof body.plan==='string'?body.plan.slice(0,160):'本局战术',build:body.build,rules:body.rules}
 if(selected.rules.some(r=>!r||typeof r.label!=='string'||r.label.length>128||!Array.isArray(r.when)||r.when.some(q=>typeof q!=='string'||q.length>100)))throw Error('无法识别中路战术标签或条件')
 if(d.version!=null&&d.version!==2)throw Error('中路行为书版本应为 2')
 const book={version:2,title:typeof d.title==='string'&&d.title.trim()?d.title.trim().slice(0,80):'本局战术',
   doctrine:Array.isArray(d.doctrine)?d.doctrine.filter(x=>typeof x==='string').slice(0,12).map(x=>x.slice(0,160)):[],
   roles:{[role]:selected}}
 compileBook(book,role)
 return book
}
const profiles=['agent','chat','responses','messages']
export function profile(input,side){
 const p=input||{},protocol=p.protocol||'agent'
 if(!profiles.includes(protocol))throw Error('接口类型无效')
 let url
 try{url=new URL(p.endpoint)}catch{throw Error('请填写完整的 HTTP 或 HTTPS Endpoint')}
 if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.hash||url.href.length>2048)
   throw Error('Endpoint 只能使用 HTTP 或 HTTPS，请在密钥栏填写凭证')
 if(cloudOrigin&&provider(url)>=0&&(protocol!=='agent'||p.key))throw Error('演示接口只接受免密钥 Agent JSON')
 const path=url.pathname.replace(/\/+$/,'')
 const suffix={chat:'/chat/completions',messages:'/messages',responses:'/responses'}[protocol]
 if(suffix&&(!path||/\/v\d+(?:beta)?$/i.test(path)))url.pathname=(path||'/v1')+suffix
 const key=String(p.key||'').trim(),model=String(p.model||'').trim()
 if(key.length>4096||/[^\x21-\x7e]/.test(key))throw Error('密钥含空格或无效字符')
 if(model.length>160||/[\x00-\x1f]/.test(model))throw Error('模型名称过长或含无效字符')
 if(protocol!=='agent'&&!model)throw Error('请填写模型名称')
 const name=String(p.name||model||(side==='blue'?'蓝方':side==='red'?'红方':'选手 '+side.slice(1))).replace(/[\x00-\x1f]/g,'').trim().slice(0,28)
 const timeout=Number(p.timeout??180)
 if(!Number.isInteger(timeout)||timeout<5||timeout>900)throw Error('响应期限为 5 到 900 秒')
 return {name:name||side,endpoint:url.href,model,key,protocol,timeout}
}
export function payload(profile,job){
 const {protocol,model,key}=profile
 const headers={'Content-Type':'application/json','Accept':'application/json'}
 if(key)headers[protocol==='messages'?'x-api-key':'Authorization']=protocol==='messages'?key:'Bearer '+key
 const native={...job}
 if(model)native.model=model
 if(protocol==='agent')return {headers,body:native}
 const {task,observation,correction}=job
 const text=task+'\n'+JSON.stringify(observation)+(correction?'\n上一次的操作未通过，请修改。'+correction:'')
 if(protocol==='responses')return {headers,body:{model,input:text,stream:false}}
 const body={model,messages:[{role:'user',content:text}],stream:false}
 if(protocol==='messages'){
   headers['anthropic-version']='2023-06-01'
   body.max_tokens=job.game==='arc'?1024:8192
 }
 return {headers,body}
}
function decode(text){
 const clean=String(text??'').trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'')
 try{return JSON.parse(clean)}catch{throw new ReplyError('请让接口返回单个 JSON 对象')}
}
export class ReplyError extends Error{}
export function readAnswer(v,protocol){
 if(protocol==='agent')return v?.action??v
 let text
 if(protocol==='chat')text=v?.choices?.[0]?.message?.content
 if(protocol==='responses')text=v?.output_text??v?.output?.flatMap(x=>x.content||[]).filter(x=>x.type==='output_text').map(x=>x.text).join('')
 if(protocol==='messages')text=v?.content
 if(Array.isArray(text))text=text.filter(x=>x.type==='text').map(x=>x.text).join('')
 const d=text&&typeof text==='object'?text:decode(text)
 return d?.action??d
}
const hint={401:'认证失败，请检查 API Key',403:'访问被拒绝',404:'接口地址或模型不存在',408:'接口响应超时',413:'接口不接受此长度的请求',429:'请求受限或额度不足',502:'网关不可用',503:'服务暂不可用'}
export async function contact(p,job,signal){
 if(signal.aborted)throw Error('对局已停止')
 if(cloudOrigin){
   const demo=provider(new URL(p.endpoint))
   if(demo>=0)return readAnswer(example(demo,job),p.protocol)
 }
 const {headers,body}=payload(p,job)
 const abort=new AbortController()
 const cancel=()=>abort.abort()
 signal.addEventListener('abort',cancel,{once:true})
 const timer=setTimeout(cancel,p.timeout*1000)
 try{
   // Let the configured deadline apply even if a long inference takes over five minutes to send headers.
   const send=p.endpoint.startsWith('https:')?httpsRequest:httpRequest
   const data=JSON.stringify(body)
   headers['Content-Length']=Buffer.byteLength(data)
   const res=await new Promise((resolve,reject)=>{
     const network=cloudOrigin?{lookup:socketLookup(),family:4,agent:false}:{}
     const req=send(p.endpoint,{...network,method:'POST',headers,signal:abort.signal},resolve)
     req.once('error',reject)
     req.end(data)
   })
   const status=res.statusCode
   if(status<200||status>=300){
     res.destroy()
     throw new ReplyError('HTTP '+status+' · '+(hint[status]||(status<400?'请填写重定向后的最终地址':'接口未接受请求，请检查协议或模型')))
   }
   const chunks=[]
   let bytes=0
   for await(const chunk of res){
     if((bytes+=chunk.length)>512*1024)throw new ReplyError('接口返回内容超过 512 KB')
     chunks.push(chunk)
   }
   const json=decode(Buffer.concat(chunks).toString('utf8'))
   return readAnswer(json,p.protocol)
 }catch(e){
   if(signal.aborted)throw Error('对局已停止')
   if(abort.signal.aborted)throw new ReplyError('已等待 '+p.timeout+' 秒，请重试或延长响应期限')
   if(e instanceof ReplyError)throw e
   throw new ReplyError('连接失败，请检查 Endpoint、网络与服务状态')
 }finally{
   clearTimeout(timer);signal.removeEventListener('abort',cancel)
 }
}

// Public, zero-key examples for exercising the same HTTP path as a user-supplied endpoint.
const demos=['codex','neon'].map(k=>JSON.parse(readFileSync(new URL('../LaneBench/public/strategies/'+k+'.json',import.meta.url))))
export function example(i,job){
 if(isField(job?.game)){
   const n=Number(/^p([3-9]|10)$/.exec(job.side)?.[1])
   return {book:demoTree(job.game,n?n-1:i)}
 }
 if(job.game==='lane')return {book:demos[i]}
 const o=job.observation,positions=o?.positions
 if(!Array.isArray(positions)||positions.length>40||!o.enemy)throw Error('无效的战场')
 let max=-Infinity,chosen
 for(const p of positions){
   if(!Array.isArray(p.tracks)||p.tracks.length>4)continue
   for(const [angle,power,kind,x,y] of p.tracks)for(const gun of ['shell','drill','split','nova'])for(const guard of [false,true]){
     if(AP[gun]+(guard?AP.guard:0)>o.ap-p.cost+p.refund)continue
     const direct=kind==='direct',offset=Math.hypot(x-o.enemy.x,y-o.enemy.y+34)
     const dmg={shell:256,drill:183,split:348,nova:428}[gun]*Math.max(0,1-Math.max(0,offset-27)/65)
     const score=dmg+guard*(i?130:50)+p.rock*.14+direct*30+(p.pickup?Math.min(90,1000-o.me.hp):0)
       +(gun==='drill'?Math.max(0,100-o.enemy.rock):0)-offset*.07
     if(score>max){max=score;chosen={gun,guard,angle,power,position:p.id}}
   }
 }
 return {action:chosen||{position:'stay',gun:'shell',angle:52,power:70,guard:true}}
}
