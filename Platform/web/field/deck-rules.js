import {ports} from './freight.js'
import {gunNames,gunTable,tools} from './weapons.js'
import {rule} from './tree.js'
export const tactics={
 movement:{description:'移动',actions:{mid:'中线推进',high:'登高架',low:'低路迂回',push:'追踪位置',dodge:'侧移压枪',evade:'撤到掩体',secure:'争夺信标',anchor:'原地架枪',back:'后撤'}},
 trigger:{description:'射击',actions:{auto:'连续射击',burst:'短点射',focus:'瞄准射击',head:'瞄准头部',reload:'换弹',hold:'停火'}},
 utility:{description:'投掷',actions:{throw:'投掷道具',save:'保留'}}
}
export const visionVars={
 life:'生命 0–100',shield:'护甲 0–100',roundTime:'本回合战斗秒',visible:'看到敌人',range:'可见或记忆距离，未知为 999',
 lastSeen:'距目击敌人秒，未知 99',heard:'听到附近脚步或开枪',ammo:'弹匣剩余',reserve:'备弹',
 clip:'弹匣容量',optimal:'当前武器有效距离',loading:'换弹中',scoped:'当前武器可狙击开镜',auto:'全自动枪',
 underFire:'近两秒受击',blind:'受闪光影响',tool:'有投掷物',high:'站在高处',close:'10米内有已知敌人',
 ...Object.fromEntries(Object.entries(gunNames).map(([k,name])=>['has_'+k,'持有'+name]))
}
const options=(type)=>Object.fromEntries(Object.entries(tools).filter(([,v])=>!!v.armor===type).map(([k,v])=>[k,v.name]))
export const deckSpec={
 name:'甲板交锋',code:'Deck',mode:'第一人称射击',map:ports,def:'sol',seed:904,hz:30,duration:486,manualDuration:836,
 desc:'单人对抗，九局五胜。规划资金、选择枪械，夺取货轮信标。',tag:'回合经济 · 选枪',
 goal:[
  '一对一货轮竞技。九局五胜，每回合交换出生方向。可消灭对方，或战斗 14 秒后在中央占领信标 5 秒获胜。双方同时进入会争夺。45 秒后按占领进度、伤害、到信标距离依次判定。消灭对手后将继承当前装备；占点结束时存活者也保留装备。每局补满生命和弹药，护甲保留剩余值。阵亡丢失枪、护甲和投掷物，下局重置为免费手枪。初始 900 资金，上限 9500。获胜 2100，消灭对手额外 300，失败按当前连败次数获得 1350、1800、2250、2700。',
  '每局开始只执行一次 buy、protect、pack，按此顺序扣款。每通道选中的物品若不能购买则保留原装备。替换枪械无退款。重甲 760 提供 100，轻甲 390 提供 55，不叠加。每人仅一个投掷物，烟幕罐 190 遮挡视线，闪光球 260 短暂致盲，冲击弹 380 范围伤害。烟幕向自己与敌人的中间投放。可先保留资金用于下一回合。',
  '出生方向自动镜像，中央集装箱区有低掩体，北侧斜坡可上高台，南侧低路可绕行。每 0.2 秒独立选择一次 movement、trigger 和 utility。push 追击最近已知位置，未知时走中央。dodge 在可见时左右移动。evade 寻找视线外的掩体。focus 和 head 开镜放慢移动，后者瞄准头部，自动点射。空弹匣会自动换弹。敌方位置受视野、掩体和烟幕限制，可通过近处脚步或枪声判断大致方向。'
 ],
 variables:{
  time:'全场秒',round:'回合数 1–9',wins:'本方胜局',losses:'对方胜局',streak:'连败次数',cash:'当前资金',worth:'主武器价格',
  lastWin:'上回合胜利',capturing:'正在争夺信标',beacon:'信标激活',distance:'距信标',progress:'本方占领百分比',enemyProgress:'敌方占领百分比',
  ...visionVars
 },
 channels:{
   buy:{description:'主武器',actions:{...gunNames,keep:'保留武器'}},
   protect:{description:'护甲',actions:{...options(true),skip:'保留'}},
   pack:{description:'道具',actions:{...options(false),skip:'跳过'}},
   ...tactics
 },
 extra:['武器 代号/名称/类型/价格/伤害/每发弹丸/射击间隔秒/弹匣/装填秒/有效距离/瞄准倍数',gunTable]
}
export function deckBook(i=0){
 const style=i%3,angle=['high','mid','low'][style],sniper=!style
 const few=(...a)=>a.map(t=>Array.isArray(t)?rule(...t):rule('',t))
 return {title:['远镜守望','疾行突击','绕后先锋'][style],version:1,branches:{
   buy:few(['worth>=2550','keep'],['cash>5000',sniper?'eclipse':style===1?'anchor':'prism'],[['cash>=3240','wins<4'],sniper?'owl':style===1?'dusk':'comet'],['cash>=2670',sniper?'pine':'dusk'],['worth>1000','keep'],[['losses>=3','cash>=1420'],style===2?'wave':'mist'],['cash>2160','pine'],['round==1',style===1?'keep':'judge'],[['cash<1660','losses<4'],'keep'],['cash>1519','fox'],'keep'),
   protect:few(['shield>=47','skip'],['cash>=760','plate'],['cash>=390','vest'],'skip'),
   pack:few(['tool==1','skip'],['cash>=380',style===1?'frag':'flash'],['cash>=190','smoke'],'skip'),
   movement:few(['blind==1','evade'],[['loading==1','visible==1'],'evade'],['enemyProgress>10','secure'],[['range<9','scoped==1'],'back'],['visible==1',sniper?'anchor':'dodge'],['roundTime>12','secure'],['lastSeen<3','push'],['heard==1','push'],['roundTime>8','mid'],angle),
   trigger:few([['ammo<5','visible==0','clip>10'],'reload'],['visible==0','hold'],['scoped==1','focus'],['range<9','auto'],['range>19',sniper?'head':'focus'],style===2?'burst':'head'),
   utility:few([['range<21','visible==1','tool==1'],'throw'],'save')
 }}
}
