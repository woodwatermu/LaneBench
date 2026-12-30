import test from 'node:test'
import assert from 'node:assert/strict'
import {provider,socketLookup,requestBudget,archiveLinks} from '../cloud.mjs'

const origin='https://gamebench.example.org'
test('托管版只接受本站演示接口或标准 HTTPS 域名',()=>{
 const check=text=>provider(new URL(text),origin)
 assert.equal(check(origin+'/bench/agents/alpha'),0)
 assert.equal(check(origin+'/bench/agents/beta'),1)
 assert.equal(check('https://agent.example.org:443/act'),-1)
 for(const target of [origin+'/',origin+'/bench/agents/alpha?key=x','http://example.org','https://agent.example.org:81',
    'https://127.0.0.1','https://[::1]/','https://metadata.google.internal','https://localhost','https://key@example.org/']){
   assert.throws(()=>check(target))
 }
})

test('在建立 TLS 连接时检查 DNS 的所有返回地址，限制内网、保留地址和本站',async()=>{
 const resolve=(rows,all=false)=>new Promise((ok,fail)=>{
  const fn=socketLookup((_,options,cb)=>{
   assert.deepEqual(options,{all:true,family:4})
   cb(null,rows.map(address=>({address,family:4})))
  },'9.9.9.9')
  fn('agent.example.org',{all},(e,ip)=>e?fail(e):ok(ip))
 })
 assert.equal(await resolve(['8.8.8.8']),'8.8.8.8')
 assert.deepEqual(await resolve(['8.8.8.8'],true),[{address:'8.8.8.8',family:4}])
 for(const ip of ['169.254.169.254','127.2.2.2','10.3.2.1','192.168.0.1','172.21.3.2','100.95.0.1','0.0.0.0','192.0.2.2','9.9.9.9','224.0.0.1','::1']){
   await assert.rejects(resolve(['8.8.8.8',ip]))
 }
 await assert.rejects(resolve([]))
})

test('新建对局限额按来源统计并按时间重置',()=>{
 const allow=requestBudget(2,500)
 assert.equal(allow('a',1),true)
 assert.equal(allow('a',20),true)
 assert.equal(allow('a',33),false)
 assert.equal(allow('b',34),true)
 assert.equal(allow('a',501),true)
})

test('云端旧版档案跳转到对应游戏，保留回放参数和本地原件',()=>{
 const source='"http://127.0.0.1:4180/" "http://127.0.0.1:4180/?match=1" "http://127.0.0.1:4181/?flight=1"'
 assert.equal(archiveLinks(source,origin),'"'+origin+'/?lane=1" "'+origin+'/?match=1" "https://arc.gamebench.example.org/?flight=1"')
})
