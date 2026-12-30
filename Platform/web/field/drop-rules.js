import {tactics,visionVars} from './deck-rules.js'
import {gunTable,gunNames} from './weapons.js'
import {rule} from './tree.js'
export const preserves={cove:'薄荷海湾',mesa:'赤沙峡谷',frost:'霜松高地'}
export const dropSpec={
 name:'终圈猎场',code:'Last Ring',mode:'大逃杀',map:preserves,def:'cove',seed:8201,hz:30,duration:191,maxSeats:10,
 desc:'2–10 人独立空降。搜枪、抢补给、躲避风暴，生存到最后。',tag:'空降 · 搜集 · 缩圈',
 goal:[
  '2 到 10 名选手各自为战。7 秒空降后同时落地，初始生命 100、护甲 0、一把火花 P 和少量备弹。有 2 个枪位，最多带 3 个医疗包和 1 件投掷物。最后幸存者胜出。同时出局先按淘汰数、伤害、上秒生命排序，完全相同时并列。',
  '大逃杀武器和冲击弹最终伤害按面板基础值的 52% 结算，护甲另外减伤。普通观察距离 29 米，瞄准时 35 米，狙击枪 39 米。枪声最远 28 米。每人起始扇区由种子抽签分配。开局读一次 land 选择落点。其余通道每 0.2 秒重新选。地图 160 × 160，空降后按第 20–44、54–76、84–104、111–128、134–149、154–166 秒六次收缩，目标圈位置永远在上一圈内，圈外每秒分别受 2、4、7、11、17、26 点伤害，最终圈消失。停在圈边可能被风暴追上。',
  '地图有连续起伏的丘陵、山谷、高架、两面开门的房屋和室内楼梯。通过门洞进入。二楼有高价值物资，直线距离很近也必须走楼梯才能拿到。墙壁、楼板和斜坡阻挡视线和子弹。窗户双向透明，完整玻璃挡住第一发子弹，碎裂后可穿过射线。遇到可见目标时常规射击会打碎挡路的玻璃，breach 会优先打碎近处可射的窗户。house 搜索最近的室内，loft 通过楼梯登上最近的二楼，ridge 占领附近高地。只有亲眼发现或带位置标记的空投才会成为拾取目标。',
  'movement 控制走位。zone 进下一圈偏中，edge 靠下一圈边缘，loot 寻找附近有价值的补给，supply 追逐带信标的高级空投，patrol 在圈内换搜索区，push 接近最后已知敌位，未知时搜索，dodge 可见敌人时横移，evade 后撤找掩体，back 后退，anchor 站定并在接敌时蹲下。目标由可见敌人、最近目击、听到的模糊方向给出；交战必须有视线。烟幕和建筑会阻挡视线。交火全自动时移动会增大散布，focus 或 head 放慢移动瞄准，后者瞄准头部。空弹匣自动换弹。',
  'pick 控制取物偏好，在 2.6 米内且无遮挡时拾取符合偏好的武器、护甲、子弹、医疗包和投掷物。选择特定枪型时也会捡明显更好的武器。自动保留一把备用枪，每把枪独立计弹，换枪不补弹。action 中 heal 使用医疗包，需 2.4 秒，恢复 55 点生命，受击或冲刺会中断，期间不能开火；swap 交换主副枪。投掷物为冲击弹、烟幕罐或闪光球。战败者留下装备箱。降落后第 27、62、96、124 秒有带信标的空投箱。'
 ],
 variables:{
  time:'本场秒',...visionVars,roundTime:'落地后秒',alive:'含自己在内的剩余人数',kills:'淘汰数',
  sector:'随机分配的落点序号 1–10',stage:'安全区轮次 1–6',safe:'在当前圈内',inside:'在下一圈内',
  outside:'距当前安全区最近边界的圈外距离，圈内为 0',margin:'到圈边的剩余距离，圈外为负',
  ring:'当前半径',nextRadius:'下一圈半径',distance:'到下一圈中心距离',shrinking:'正在缩圈',until:'离缩圈开始或结束秒数',
  indoors:'身处室内',floor:'所在楼层，0 户外、1 一楼、2 二楼',elevation:'海拔米',uphill:'目标比自己高 2 米以上',overlook:'比目标高 2 米以上',
  homeRange:'最近房屋距离',loftRange:'距双层房距离',window:'附近有完整窗户',screened:'可见敌人隔着玻璃',explored:'进入不同建筑数',climbed:'登上二楼的建筑数',
  worth:'持有枪的参考分，见武器表价格',backup:'存在副枪',secondWorth:'备用枪参考分',secondAmmo:'备用枪总弹量',
  kits:'医疗包数',healing:'正在使用医疗包',supplies:'发现可拾取物品',lootRange:'到已知有用物品距离，未知 999',
  upgrade:'有可替换的枪',nearby:'2.6 米内有物品',airdrop:'有带信标的空投箱',airRange:'到最近空投距离，未知 999',
  ...Object.fromEntries(Object.entries(gunNames).map(([k,name])=>['loot_'+k,'目标物资含'+name]))
 },
 channels:{
  land:{description:'空降选点',actions:{rim:'外侧海岸',village:'近处村落',rare:'争夺稀有物资',ridge:'高台附近',middle:'中央热区'}},
  movement:{description:'移动',actions:{house:'进屋搜索',loft:'登上二楼',ridge:'占领高地',zone:'进入下一圈',edge:'沿圈边转移',loot:'搜索可用物资',supply:'追踪空投',patrol:'圈内巡逻',push:'追击敌踪',dodge:'交火横移',evade:'撤到掩体',back:'拉开距离',anchor:'停留架枪'}},
  pick:{description:'搜集偏好',actions:{best:'综合升级',rifle:'优先步枪',rush:'优先冲锋枪',scope:'优先远射',close:'优先近战',heavy:'优先支援机枪',items:'仅搜耗材',skip:'暂停拾取'}},
  action:{description:'背包',actions:{heal:'治疗',swap:'切换副枪',keep:'保持当前'}},
  trigger:{...tactics.trigger,actions:{...tactics.trigger.actions,breach:'击碎玻璃'}},utility:tactics.utility
 },
 extra:['枪械代号/名称/类型/参考分/伤害/单发弹丸/间隔秒/弹匣/换弹秒/有效距离/瞄准倍数',gunTable]
}
const names=['海风斥候','钴蓝猎手','暖流信使','远山之眼','流星突袭','白鹭卫队','日落游侠','松林先锋','荒漠灯塔','潮线追踪']
export function dropBook(index){
 const i=index%10,style=i%5,pref=['rifle','heavy','best','scope','rush','close','best','rifle','scope','heavy'][i]
 const near=pref==='rush'||pref==='close',far=pref==='scope'
 const landing=['village','rare','rim','ridge','middle','rare','village','rim','village','ridge'][i]
 const action=(...xs)=>xs.map(x=>Array.isArray(x)?rule(...x):rule('',x))
 return {title:names[i],version:1,branches:{
  land:action(landing),
  pick:action([['alive<4','range<11'],'close'],pref),
  movement:action(
   [['safe==0','outside>1'],'zone'],[['shrinking==1','inside==0','margin<9'],'zone'],['blind==1','evade'],
   [['healing==1','visible==0'],'anchor'],[['healing==1','visible==1'],'evade'],
   [['loading==1','visible==1'],'evade'],[['range<10','scoped==1'],'back'],
   [['visible==1','range>optimal'],near?'push':far?'anchor':'dodge'],['visible==1',far?'anchor':'dodge'],
   [['nearby==1','upgrade==1'],'loot'],
   [['floor==2','nearby==1'],'loot'],['lastSeen<3',far?'anchor':'push'],
   [['inside==0','until<'+(9+style*2)],style%2?'edge':'zone'],[['loftRange<27','climbed==0','roundTime<25','inside==1'],[0,3,4,8].includes(i)?'loft':'house'],
   [['homeRange<22','explored==0','roundTime<24'],'house'],[['lootRange<26','worth<2000'],'loot'],
   [['airRange<'+(24+style*9),'shield<75'],'supply'],['heard==1','push'],[['lootRange<22','kits<2'],'loot'],
   ['inside==0',far?'edge':'zone'],[['lootRange<17','upgrade==1'],'loot'],
   ['alive<3','patrol'],[['elevation<7','roundTime<45','inside==1'],i%2?'ridge':'patrol'],style===3?'edge':'patrol'),
  action:action([['life<67','kits>=1','visible==0','safe==1'],'heal'],[['ammo==0','reserve==0','secondAmmo>0'],'swap'],[['scoped==1','range<10','secondAmmo>4'],'swap'],'keep'),
  trigger:action([['ammo<6','visible==0','reserve>0'],'reload'],['screened==1','breach'],['visible==0','hold'],['scoped==1','focus'],
    ['range<11',style===4?'head':'auto'],['range>21',far?'head':'focus'],style===2?'burst':'head'),
  utility:action([['tool==1','visible==1','range<19'],'throw'],'save')
 }}
}
