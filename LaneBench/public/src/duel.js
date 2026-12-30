import {Game,observe} from './game.js'
import {HZ,SIDES} from './rules.js'
import {compileBook} from './strategy.js'
import {createTape,appendFrame} from './replay.js'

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

// Pure evaluator shared by the season runner and offline JSON imports.
// The live server additionally yields between batches to support cancellation.
export function playLane({map,seed,players,id},tactics){
 const choose=Object.fromEntries(SIDES.map(side=>[side,compileBook(tactics[side],map)]))
 const g=new Game({hero:map,seed,blue:'external',red:'external',decision:10,cs:100,kills:2})
 const tape=createTape(g,players,{id,tactics,onlyHero:map})
 while(!g.result&&g.tick<1800*HZ){
   const moves={}
   if(g.tick%g.config.decision===0){
     const state=g.state()
     for(const side of SIDES)moves[side]=choose[side](observe(state,side))
   }
   appendFrame(g,tape,moves)
 }
 if(!g.result)throw Error('中路对局超时，不能计分')
 return tape
}
