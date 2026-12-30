import {coasts} from './coast.js'
import {rule as r} from './tree.js'
const b=(name,price,seconds,hp,power,needs,extra={})=>({name,price,seconds,hp,power,needs,domain:'base',speed:0,radius:1.8,armor:5,...extra})
const gun=(range,damage,period,speed,targets='gvbs',splash=0,color='shell')=>({range,damage,period,shot:speed,targets,splash,color})
export const buildings={
 hq:b('指挥部',0,0,2260,34,'',{radius:2.3,armor:8,...gun(8,21,1.1,19,'gvsa',.3,'pulse')}),
 reactor:b('聚能电站',350,4,540,86,'hq'),
 refinery:b('晶矿精炼厂',650,6,760,-15,'hq'),
 barracks:b('步兵营',360,4,630,-10,'hq'),
 factory:b('重装工厂',740,7,910,-22,'refinery'),
 dock:b('远洋船厂',680,6,870,-18,'refinery',{radius:2.25}),
 hangar:b('飞行基地',780,8,740,-26,'radar',{radius:2.1}),
 radar:b('预警雷达',400,5,510,-10,'reactor'),
 lab:b('联合研究所',690,7,580,-24,'radar'),
 coil:b('磁轨炮塔',480,5,525,-14,'factory',{...gun(10,72,1.8,24,'gvbs',1.3),radius:1.1}),
 flak:b('防空阵列',360,4,495,-9,'radar',{...gun(15,50,1.15,30,'a',1.5,'missile'),radius:1.1}),
 battery:b('北线哨塔',310,4,460,-8,'barracks',{...gun(9,19,.7,30,'gv',.2,'pulse'),radius:1}),
 reserve:b('增压电站',490,6,625,126,'reactor'),
 beacon:b('整备中心',430,5,555,-8,'factory'),
 silo:b('风暴发生器',1450,12,680,-42,'lab'),
 gate:b('路障',120,2,920,0,'barracks',{radius:1.25,armor:12}),
 shore:b('岸防炮台',410,5,600,-11,'dock',{...gun(13,64,1.9,22,'sgv',1.2),radius:1.1}),
 post:b('前线补给所',340,4,500,-6,'refinery')
}
const u=(name,domain,price,seconds,hp,speed,needs,armor,weapon,extra={})=>({
 name,domain,price,seconds,hp,speed,needs,armor,radius:{g:.37,v:.78,a:.68,s:1.05}[domain],...weapon,...extra})
// g infantry, v vehicles, s ships, a aircraft, b buildings (target masks).
export const troops={
 rifle:u('突击兵','g',85,1.7,90,2.65,'barracks',0,gun(6,13,.68,32,'gvb',0,'pulse')),
 rocket:u('火箭兵','g',155,2.8,78,2.3,'barracks',0,gun(8.4,38,1.65,17,'gvbsa',.8,'missile'),{anti:'vsa'}),
 medic:u('工程师','g',175,2.6,85,2.65,'barracks',0,gun(4.4,7,.85,24,'g',0,'pulse'),{repair:22}),
 ranger:u('狙击手','g',245,3.1,82,2.7,'barracks',0,gun(12,68,2,42,'gvb',0,'pulse'),{unlock:'radar',anti:'g'}),
 miner:u('采矿车','v',320,4.5,255,3.4,'refinery',3,{}, {radius:.9}),
 scout:u('侦察车','v',200,3,166,5.6,'factory',2,gun(6.4,16,.48,26,'gvba',0,'pulse'),{anti:'g'}),
 tank:u('重型战车','v',345,4.3,370,3.05,'factory',5,gun(8.4,52,1.58,20,'gvbs',1.05)),
 cannon:u('长弓榴弹炮','v',445,5.8,192,2.5,'factory',2,gun(14.2,95,3.4,15,'gvbs',2.7,'mortar'),{anti:'b',unlock:'radar'}),
 aa:u('防空车','v',315,3.5,225,3.45,'factory',3,gun(11.5,28,.78,28,'agv',.8,'pulse'),{anti:'a'}),
 titan:u('双联装甲','v',718,8,610,2.6,'factory',8,gun(9.3,63,1.28,24,'gvbs',1.55),{unlock:'lab'}),
 cutter:u('猎潜艇','s',290,3.7,245,4.6,'dock',3,gun(10.4,32,.94,25,'svga',.6,'pulse'),{anti:'sa',sonar:14}),
 frigate:u('导弹护卫舰','s',480,5.5,390,3.9,'dock',4,gun(13.6,52,1.42,21,'savgb',1.4,'missile'),{sonar:9}),
 sub:u('潜航艇','s',420,5,255,3.8,'dock',4,gun(11.2,85,2.2,12,'sb',1.4,'torpedo'),{anti:'s',stealth:true,sonar:12,unlock:'radar'}),
 barge:u('登陆舰','s',510,6,370,3.6,'dock',4,gun(7,11,.75,24,'ga',0,'pulse'),{cargo:true}),
 cruiser:u('远程巡洋舰','s',850,9.2,630,2.9,'dock',6,gun(18.6,108,3.2,19,'svgb',2.2,'mortar'),{unlock:'lab',anti:'b'}),
 heli:u('武装旋翼机','a',430,5,207,5.4,'hangar',1,gun(9.2,28,.74,22,'gvbs',.85,'missile'),{ammo:12}),
 jet:u('截击机','a',470,5.3,206,8.6,'hangar',2,gun(11.4,45,1.02,29,'asv',.8,'missile'),{anti:'a',ammo:8}),
 bomber:u('重轰炸机','a',670,7.5,240,6.7,'hangar',2,gun(5.3,113,1.55,16,'bgvs',3.05,'bomb'),{ammo:3,unlock:'lab'})
}
export const table={...buildings,...troops}
const choices=needs=>Object.fromEntries(Object.entries(troops).filter(([,u])=>u.needs===needs).map(([k,u])=>[k,u.name]))
const make=(description,actions)=>({description,actions:{...actions,wait:'本次跳过'}})
export const tech={
  haul:{name:'富矿分选',effect:'每车额外 25% 收益'},
  plating:{name:'复合装甲',effect:'车辆与军舰减伤 18%'},
  engine:{name:'涡轮推进',effect:'飞机与军舰提速 19%'},
  shells:{name:'破阵弹头',effect:'对建筑额外 32% 伤害'},
  hangars:{name:'快速整备',effect:'飞机补给加快，载弹量增加'},
  drills:{name:'联合训练',effect:'所有训练时间缩短 18%'}
}
export const unlockTime={radar:55,hangar:115,lab:175,cannon:125,cruiser:294,titan:330,bomber:310,silo:600}
export const tideSpec={
 name:'潮汐前线',code:'Tide',mode:'即时战略',map:coasts,def:'delta',seed:7301,
 desc:'镜像基地，争夺陆桥与航道。第 15 分钟进入决战，至多 20 分钟。',tag:'海陆空 · 基地建设',hz:10,
 goal:[
  '双方均为曙光同盟镜像部队。整局 15 到 20 分钟。前 900 秒为纵深作战，击毁敌总部得 1500 分并打断生产，守方后备舰队在 27 秒后或决战开始时带增援重建，自动掩护总部附近 30 秒。第 900 秒起进入决战，摧毁敌指挥部或同时控制全部 3 个据点连续 75 秒获胜。同时倒下平局。1200 秒后比积分，包含指挥部血量、控制分、击毁与存活资产、护航分。初始 3000 资金，指挥部、电站、精炼厂、兵营、采矿车与警卫队。每秒基础收入 9，采矿车自动采集。地图中央北路油井和南部海上井架提供资金，中央中继站和占点持续得分。双方均可占领。视野外无法选定目标。',
  '每秒独立决策建造与各类生产，排队即扣款。各通道同时生产，缺钱、缺前置或队列忙时该通道等待下一次决策。每种建筑可建一座，船厂自动选岸边泊位，拓展电站需建基础电站。低电力会减慢生产并关闭防御塔和高级支援。总上限 38 支部队，工程师会自动修理。空军弹药耗尽回基地补给，登陆舰到敌岸部署人员。支援与建造共用资金。',
  '前线补给船从第 160 秒开始每 180 秒一艘穿越外海。用 escort 派军舰或飞机护航，靠近可累积护航时长，航行结束时领先一方获 1100 资金和 720 分。矿区每 210 秒发现新矿。第 300 秒起可在研究所消耗研发点选择最多三种永久强化，研发点每 240 秒补充 1。科技须达时间、建筑双重条件。',
  'orders 对每个作战单位每半秒执行。陆军可走中央陆桥、北路迂回或争夺站点，军舰自动走南线，飞机可直飞。移动时自动交战。raid 优先猎杀对方采矿车。skill 受自身冷却约束，repair 消耗资金修复受损建筑，scan 短时间打开全图，drop 消耗 320 资金在中线空投援兵，storm 由风暴发生器打击敌方集群。'
 ],
 variables:{
   time:'秒',phase:'1开拓 2研发 3攻坚 4决战，每300秒进阶',convoy:'补给船航行中',final:'已决战',ahead:'本方积分领先',rp:'可用研发点',...Object.fromEntries(Object.entries(tech).map(([k,u])=>[k,u.name+'已研究'])),cash:'资金',power:'电力盈余',hp:'总部血量百分比',foe:'已侦察敌人数',intruders:'基地附近敌军',enemyAir:'视野内敌机',enemySea:'视野内军舰',injured:'受损建筑数',
   count:'己方总兵力',land:'地面作战人员及车辆数',fleet:'军舰数',planes:'飞机数',holds:'控制点数',oil:'北油井归我',center:'中继站归我',rig:'海上井架归我',superReady:'风暴就绪',
   life:'该单位生命百分比',near:'到最近敌军距离，无为99',home:'距己方总部',isShip:'军舰',isAir:'飞机',isFoot:'步兵',isArmor:'战车',level:'老练等级',
   ...Object.fromEntries(Object.entries(table).map(([k,u])=>[k,u.name+'数量']))
 },
 channels:{
   construct:make('建造',[...Object.entries(buildings)].slice(1).reduce((a,[k,u])=>({...a,[k]:u.name}),{})),
   army:make('步兵',choices('barracks')),armor:make('车辆',{...choices('factory'),miner:'采矿车'}),
   navy:make('海军',choices('dock')),wing:make('空军',choices('hangar')),
   research:make('永久强化，每种限一次',Object.fromEntries(Object.entries(tech).map(([k,d])=>[k,d.name]))),
   orders:make('每单位指令',{escort:'护航补给船',advance:'主路进攻',north:'北路包抄',occupy:'占领最近控制点',raid:'突袭经济',defend:'保卫基地',retreat:'回撤修理',siege:'直击指挥部'}),
   skill:make('基地支援',{repair:'修复',scan:'雷达侦察',drop:'空投',storm:'风暴'})
 },
 extra:[
   '时间前置（秒） '+JSON.stringify(unlockTime),
   '强化效果 '+Object.entries(tech).map(([k,d])=>k+' '+d.effect).join('，'),
   '建筑 代号/名称/造价/秒/电力/前置',
   Object.entries(buildings).map(([k,b])=>[k,b.name,b.price,b.seconds,b.power,b.needs].join('/')).join(' '),
   '单位 代号/名称/造价/训练秒/生命/射程/单发伤害/前置/额外解锁',
   Object.entries(troops).map(([k,b])=>[k,b.name,b.price,b.seconds,b.hp,b.range||0,b.damage||0,b.needs,b.unlock||'-'].join('/')).join(' '),
   '采矿车自动采矿，不执行作战命令。armor 通道可在没有重装工厂时仅靠精炼厂造采矿车。防空车、火箭兵、侦察车、截击机、猎潜艇、导弹护卫舰和防空阵列可对空。'
 ]
}
export function tideBook(i=0){
 const rush=i%3===1,naval=i%3===0
 const reserve=[['lab>0','time>=595','time<688','silo==0','cash<1460'],'wait','为风暴发生器留资金']
 const branch=(...a)=>a.map(x=>Array.isArray(x)?r(...x):r('',x))
 return {version:1,title:['蓝水远征','钢铁先锋','云层突袭'][i%3],branches:{
  construct:branch(['reactor==0','reactor'],['refinery==0','refinery'],['barracks==0','barracks'],[['power<37','reserve==0'],'reserve'],
    ...((naval?['dock','factory','radar','hangar','flak','lab','shore','coil']:rush?['factory','radar','coil','dock','hangar','lab','battery','flak']:['radar','hangar','factory','dock','lab','coil','flak','shore']).map(k=>[[k+'==0','time>='+(unlockTime[k]||0)],k])),
    ['beacon==0','beacon'],['post==0','post'],[['silo==0','time>=600'],'silo'],['battery==0','battery'],['gate==0','gate'],'wait'),
  army:branch(reserve,[['time>117','hangar==0','cash<1020'],'wait'],[['lab==0','cash<835','time>175'],'wait'],['cash<375','wait'],['rocket<2','rocket'],['medic<2','medic'],['rifle<5','rifle'],['cash<740','wait'],['ranger<3','ranger'],'rocket'),
  armor:branch(['miner<2','miner'],['miner<3','miner'],reserve,['factory==0','wait'],[['time>112','hangar==0','cash<1190'],'wait'],[['lab==0','cash<1030','time>175'],'wait'],['aa<1','aa'],['tank<3','tank'],[['cannon<2','time>=125'],'cannon'],[['lab>0','time>=330','cash>760'],'titan'],['cash<530','wait'],'tank'),
  navy:branch(reserve,['dock==0','wait'],['cutter<1','cutter'],['frigate<1','frigate'],[['hangar==0','time>=112','cash<1250'],'wait'],[['lab==0','time>=171','cash<1120'],'wait'],['barge<1','barge'],[['lab>0','time>=294','cash>850'],'cruiser'],[['sub<1','radar>0'],'sub'],[naval?'cash<580':'cash<950','wait'],'frigate'),
  wing:branch(reserve,['hangar==0','wait'],['heli<1','heli'],[['lab==0','cash<1110'],'wait'],['jet<1','jet'],[['lab>0','time>=310','cash>=670'],'bomber'],['cash<740','wait'],'heli'),
  research:branch(...(rush?['plating','shells','drills']:naval?['haul','engine','shells']:['hangars','engine','plating']).map(k=>[k+'==0',k]),'wait'),
  orders:branch([['isShip==1','convoy==1','fleet>=2'],'escort'],[['isAir==1','convoy==1','planes>1'],'escort'],[['life<19','home<30'],'retreat'],[['intruders>=3','home<24'],'defend'],[['isShip==1','rig==0'],'occupy'],
   [['isShip==1','time>50'],'siege'],[['isAir==1','time<105'],'raid'],[['level>1','time>75'],'siege'],
   [['isFoot==1','center==0','time<56'],'occupy'],['time<19','occupy'],[['isFoot==1','holds<2','time<900'],'occupy'],[[rush?'isFoot==1':'isArmor==1','time<100'],'north'],['final==1','siege'],['time>335',rush?'north':'siege'],'advance'),
  skill:branch(['superReady==1','storm'],[['injured>=1','hp<98'],'repair'],[['hangar>0','cash>750'],'drop'],[['injured>=1','cash>495'],'repair'],'scan')
 }}
}
