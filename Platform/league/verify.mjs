import {readFileSync} from 'node:fs'
import {season} from './archive.mjs'
import {inspect} from './audit.mjs'

const batch=season()
const receipts=JSON.parse(readFileSync(new URL('./data/requests.json',import.meta.url)))
const quick=process.argv.includes('--quick')
const {size,total,turns,attempts,books,recomputed}=inspect(batch,receipts,{quick})
console.log('赛季摘要',batch.catalog.id,'场次',batch.catalog.rows.length,size)
console.log('回放校验通过，裁判复算',recomputed,'局，固定策略',books.size,'份，逐回合行动',turns,'次，提交尝试',attempts,'次')
console.table(total.map(s=>({名次:s.rank||'—',模型:s.name,场次:s.played,综合得分率:s.rank?(100*s.rate).toFixed(2)+'%':'未参赛'})))
