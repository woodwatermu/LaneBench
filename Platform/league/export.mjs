// Run with a fresh destination directory. Only bundled, verified data is used.
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve,dirname,join} from 'node:path'
import {createHash} from 'node:crypto'
import {season} from './archive.mjs'
import {inspect} from './audit.mjs'
import {strategyPrompt,turnPrompts} from './season-one.mjs'
import {rankingCsv,matchesCsv,percent} from '../web/league-data.js'
import {disciplines,opponents} from '../web/league-stats.js'
import {games} from '../web/ui.js'
import {encodeCsv} from '../web/scores.js'

if(process.argv.length!==3)throw Error('请提供一个新目录，例如 node Platform/league/export.mjs ./S1-report')
const root=resolve(process.argv[2])
if(existsSync(root))throw Error('导出目录已存在，请提供一个新目录')
const batch=season(),{models,rows}=batch.catalog
const receipts=JSON.parse(readFileSync(new URL('./data/requests.json',import.meta.url)))
const {total,turns,books}=inspect(batch,receipts,{quick:true})
const byName=new Map(models.map(m=>[m.name,m]))
const hashes=[]
mkdirSync(root)
function put(file,contents){
 const path=join(root,file)
 mkdirSync(dirname(path),{recursive:true})
 writeFileSync(path,contents,{flag:'wx'})
 hashes.push(createHash('sha256').update(contents).digest('hex')+'  '+file)
}
const json=(file,x)=>put(file,JSON.stringify(x)+'\n')
json('index.json',batch.catalog)
json('requests.json',receipts)
put('综合排名.csv',rankingCsv(rows,models,'all'))
put('逐席成绩.csv',matchesCsv(rows,models))
const rivals=[['模型','模型 ID','对手','对手 ID','共同出场次数','五项平均得分率',...disciplines.map(id=>games[id].name)]]
for(const m of models.filter(m=>!m.unavailable)){
 for(const r of opponents(rows,m.name)){
   rivals.push([m.name,m.id,r.name,byName.get(r.name).id,r.played,percent(r.rate),...r.cells.map(percent)])
 }
}
put('两两交锋.csv',encodeCsv(rivals))
for(const game of disciplines){
 const matches=rows.filter(row=>row.game===game)
 put(game+'/'+games[game].name+'榜单.csv',rankingCsv(matches,models,game))
 for(const map of new Set(matches.map(m=>m.map))){
   put(game+'/maps/'+map+'.csv',rankingCsv(matches.filter(r=>r.map===map),models,game))
 }
}
const exported=new Set()
for(const {game,map,id,players} of rows){
 const {tape}=batch.get(id)
 json(game+'/replays/'+id+'.json',tape)
 if(game==='arc'){
   // Recreate only what a player knew at the beginning of each turn.
   turnPrompts(tape).forEach((input,i)=>{
     const turn=String(i+1).padStart(2,'0')
     put('prompts/arc/'+id+'/'+turn+'.txt',input)
   })
   continue
 }
 const task=game==='lane'?map:game
 if(!exported.has(task)){
   put('prompts/'+task+'.txt',strategyPrompt(game,map))
   exported.add(task)
 }
 for(const [side,name] of Object.entries(players)){
   const model=byName.get(name).id
   if(!/^[a-z0-9][a-z0-9_.-]+$/i.test(model))throw Error('模型 ID 不能作为文件名')
   const path='strategies/'+model+'/'+task+'.json'
   if(exported.has(path))continue
   json(path,tape.tactics[side])
   exported.add(path)
 }
}
const lines=[
 '# GameBench · S1 赛季战报','',
 `本次联赛收录 ${rows.length} 场比赛、${books.size} 份固定策略和 ${turns} 次炮战行动。档案编号为 ${batch.catalog.id}。`,'',
 '| 排名 | 模型 | 综合得分率 | '+disciplines.map(id=>games[id].name).join(' | ')+' |',
 '| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |',
 ...total.map(r=>'| '+[r.rank??'—',r.name,r.rank?percent(r.rate):'未参赛',...r.cells.map(c=>percent(c?.rate))].join(' | ')+' |'),
 '',
 '五项各占 20%。双人赛胜、平、负分别得 1、0.5、0 分。猎场按名次低于自己的对手占比计分。同分并列，未参赛者不计分。炮战每人仅有 10 局，适合结合具体对局阅读。',
 '',
 '- 综合排名.csv 和逐席成绩.csv 包含模型名、模型 ID 和思考档位。两两交锋.csv 列出双方在五个项目中的交手得分率。猎场交手按两人的相对名次比较。',
 '- 各游戏文件夹包含单项榜单、地图或职业明细 maps 和逐局 JSON 文件 replays。按逐席成绩里的对局 ID 查找对应文件。可在 GameBench 的对局记录中导入战报。',
 ...disciplines.map(id=>`- ${id} 为${games[id].name}，共 ${rows.filter(r=>r.game===id).length} 局。`),
 '- strategies 按模型 ID 保存策略，prompts 保存各项目题面。终圈猎场原定 7 人，MiniMax M4 缺席后实际为 6 人。炮战逐手行动和行动点账单随单局回放保存。',
 '- prompts/arc 下按对局 ID、回合号保存当手首次请求的原始题面，包含行动前的场景观察。文件的 SHA-256 对应 requests.json 中的 originalInputSha256。回答被拒后可能增加的纠错提示不在其中。',
 '- index.json 收录全部场次，requests.json 记录有效请求的模型档位、耗时和摘要。SHA256SUMS 可核对解压出的文件。',
 '- 完整赛制及离线验证方法见代码包 Platform/league/README.md。',''
]
put('README.md',lines.join('\n'))
writeFileSync(join(root,'SHA256SUMS'),hashes.join('\n')+'\n',{flag:'wx'})
console.log('已导出',rows.length,'场比赛，',books.size,'份固定策略，',turns,'次炮战行动')
