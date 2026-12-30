import {cards,isField} from './catalog.js'
import {simulate} from './engine.js'
import {merch} from './weapons.js'
import {sideKeys} from './core.js'

function check(condition){
 if(!condition)throw Error('战报包含不支持的字段或操作')
}
function fields(data,names){
 check(data&&typeof data==='object'&&!Array.isArray(data))
 check(Object.keys(data).every(k=>names.includes(k)))
}
const coords=(v,max)=>Number.isFinite(v)&&Math.abs(v)<=max
const actions=['ready','undo','fire','zoom','crouch','sprint','jump','reload','throw','pickup','heal','swap','use']
const serial=v=>Number.isSafeInteger(v)&&v>=0&&v<1e6
function manual(game,cmd){
 if(game==='tide'){
   fields(cmd,['actions'])
   check(Array.isArray(cmd.actions)&&cmd.actions.length<=256)
   for(const order of cmd.actions){
     fields(order,['ids','skill','research','build','cancel','order','x','z','target'])
     for(const [k,v]of Object.entries(order)){
       if(k==='ids')check(Array.isArray(v)&&v.length<=100&&v.every(serial))
       else if(k==='target')check(v===null||serial(v))
       else if(k==='x'||k==='z')check(coords(v,160))
       else if(k==='cancel')check(['construct','armor','army','navy','wing'].includes(v))
       else{
         const channels=k==='build'?['construct','armor','army','navy','wing']:[k==='order'?'orders':k]
         check(typeof v==='string'&&channels.some(c=>Object.hasOwn(cards.tide.channels[c].actions,v)))
       }
     }
   }
   return
 }
 fields(cmd,['yaw','pitch','r','f','landing','buy',...actions])
 for(const [k,v]of Object.entries(cmd)){
   if(k==='buy')check(game==='deck'&&typeof v==='string'&&Object.hasOwn(merch,v))
   else if(k==='landing'){
     fields(v,['x','z'])
     check(game==='drop'&&coords(v.x,160)&&coords(v.z,160))
   }else if(actions.includes(k))check(typeof v==='boolean')
   else check(coords(v,4))
 }
}
// Only store the re-simulated representation. Caller-supplied match IDs,
// endpoint settings, timings and attribution flags are never trusted.
export function verifyExport(input){
 if(input?.format!=='gamebench'||input.version!==1||!isField(input.game))
   throw Error('请选择潮汐前线、甲板交锋或终圈猎场结算页导出的完整 JSON 战报')
 fields(input,['format','version','game','map','seed','players','tactics','human','inputs','ticks','events','result','score'])
 const {game,players,ticks}=input
 const ids=sideKeys(cards[game].maxSeats||2)
 fields(players,ids)
 check(typeof input.map==='string'&&Number.isInteger(ticks)&&ticks>0&&ticks<=cards[game].hz*1200)
 for(const name of Object.values(players))check(typeof name==='string'&&name.length>0&&name.length<=64)
 if(input.human===true){
   check(Array.isArray(input.inputs)&&input.inputs.length<=ticks&&input.tactics.blue===null)
   let previous=0
   for(const row of input.inputs){
     check(Array.isArray(row)&&row.length===2&&Number.isInteger(row[0])&&row[0]>previous&&row[0]<=ticks)
     previous=row[0];manual(game,row[1])
   }
 }else check(!('human' in input)&&!('inputs' in input))
 return simulate(input)
}
