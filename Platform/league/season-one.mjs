// Frozen S1 tournament rules. IDs are roster seats, including withdrawn #5.
// A block uses one map and seed across its three disjoint pairings.
import {instructions} from '../web/field/catalog.js'
import {laneTask,arcTask} from '../agents.mjs'
import {observation} from '../../ArcBench/public/src/turn.js'
import {replay} from '../../ArcBench/public/src/engine.js'

const blocks=[
 [[1,4],[2,3],[6,7]],
 [[1,2],[3,6],[4,7]],
 [[1,3],[4,6],[2,7]],
 [[1,6],[2,4],[3,7]],
 [[1,7],[3,4],[2,6]]
]
export function liveSchedule(models){
 const result=[]
 for(const [block,pairs] of blocks.entries()){
   const map=['bastion','harbor','ridge','rift'][block%4],seed=732001+1009*block
   for(const [a,b] of pairs){
     const blue=models[a-1].name,red=models[b-1].name
     const base=`s1-arc-${a}-${b}-${String(block).padStart(2,'0')}-`
     result.push({id:base+'a',game:'arc',map,seed,players:{blue,red}},
       {id:base+'b',game:'arc',map,seed,players:{blue:red,red:blue}})
   }
 }
 return result
}

// Rebuild the original first request from the public rules and from the
// accepted actions up to (and excluding) each individual turn.
export function strategyPrompt(game,hero){
 const task=game==='lane'?laneTask(hero):instructions(game)
 const size=game==='drop'?'每局 7 人，人人为战。':game==='lane'?'同一职业镜像 1v1。':'每场 1v1。'
 return task+'\n本次为多模型循环赛。你的这份策略将封存，同一规则下在所有对应地图、多随机种子和不同阵营或出生位上复用，与每个对手公平对局。'+size+
   '禁止调用任何工具、读取文件、运行程序、修改文件或发送网络请求。不要写注释、思考过程、解释、代码围栏或额外前后缀。只返回可直接解析的单个合法 JSON 对象，务必逐项核对字段、作用域和条件语法，严格按规则设计你认为胜率最高的原创策略。'
}
export function turnPrompts(tape){
 const {rounds}=replay(tape)
 return rounds.map(({before},i)=>{
   const obs=observation(before,tape.decisions.slice(0,i))
   return arcTask+'\n请仅针对本回合观察独立作答，不调用工具、读取文件或运行代码。不得请求后续回合，不需要提交计划。只输出合法的单个 JSON 操作，不能使用代码围栏。\n'+JSON.stringify(obs)
 })
}
