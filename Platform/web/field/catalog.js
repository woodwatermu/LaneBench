import {dropSpec,dropBook} from './drop-rules.js'
import {tideSpec,tideBook} from './arsenal.js'
import {deckSpec,deckBook} from './deck-rules.js'
import {briefing,compile} from './tree.js'
export const cards={tide:tideSpec,deck:deckSpec,drop:dropSpec}
export const isField=id=>typeof id==='string'&&Object.hasOwn(cards,id)
export const presets={tide:tideBook,deck:deckBook,drop:dropBook}
export const treeFor=(game,raw)=>compile(cards[game],raw)
const prompts=new Map()
export function instructions(game){
 if(!prompts.has(game))prompts.set(game,briefing(cards[game]))
 return prompts.get(game)
}
export const mission=({game,map,seed,players},side)=>({
 version:1,game,kind:'behavior',side,task:instructions(game),
 observation:{side,players:Object.keys(players),map,arena:cards[game].map[map],seed,clock:cards[game].hz,channels:Object.keys(cards[game].channels)}
})
export const demoTree=(game,i)=>presets[game](i)
export const competition={
 survival:'生存排名',series:'回合胜出',base:'摧毁指挥部',control:'控制全部据点',points:'战区积分'
}
export const metrics={
 drop:[['place','排名'],['kills','淘汰'],['damage','伤害'],['survival','生存秒数'],['pickups','拾取'],['weaponChanges','换枪'],['heals','治疗'],['houses','进入建筑'],['upstairs','登楼'],['windows','破窗'],['highKills','高处淘汰'],['storm','风暴伤害'],['accuracy','命中率 %'],['travel','移动距离']],
 deck:[['wins','获胜回合'],['kills','淘汰'],['deaths','阵亡'],['captures','占领信标'],['damage','总伤害'],['headshots','头部命中'],['accuracy','命中率 %'],['spent','购置开销'],['lostValue','损失枪械价值'],['cash','余款']],
 tide:[['points','战区积分'],['hq','总部生命'],['bases','攻破总部'],['kills','击毁部队'],['buildings','摧毁建筑'],['control','占领积分'],['escorts','成功护航'],['ore','矿产收入'],['spent','累计开支'],['ships','建造舰船'],['aircraft','生产飞机'],['upgrades','永久强化']]
}
