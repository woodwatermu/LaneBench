// Public mode is opt-in. Local agents keep their existing HTTP / loopback support.
import {lookup} from 'node:dns'
import {BlockList,isIP,isIPv4} from 'node:net'

const nonPublic=new BlockList()
for(const cidr of [
 '0.0.0.0/8','10.0.0.0/8','100.64.0.0/10','127.0.0.0/8','169.254.0.0/16',
 '172.16.0.0/12','192.0.0.0/24','192.0.2.0/24','192.88.99.0/24','192.168.0.0/16',
 '198.18.0.0/15','198.51.100.0/24','203.0.113.0/24','224.0.0.0/4','240.0.0.0/4'
]){
 const [ip,bits]=cidr.split('/')
 nonPublic.addSubnet(ip,+bits)
}
export const cloudOrigin=process.env.GAMEBENCH_PUBLIC_ORIGIN||''
export function provider(url,origin=cloudOrigin){
 if(url.protocol!=='https:'||url.port||url.username||url.password||url.hash)
   throw Error('云端只支持使用默认端口的 HTTPS Endpoint')
 if(url.origin===origin){
   const demo=['/bench/agents/alpha','/bench/agents/beta'].indexOf(url.pathname)
   if(demo!==-1&&!url.search)return demo
   throw Error('请选择内置演示接口，或填写外部模型服务地址')
 }
 const name=url.hostname
 if(isIP(name)||!/^([a-z0-9-]+\.)+[a-z][a-z0-9-]*$/.test(name)||/\.(?:internal|local|localhost|home|arpa)$/.test(name))
   throw Error('云端需要可公开访问的 HTTPS 域名。本机服务请用本地版')
 return -1
}

// Validate every answer in the lookup used by the actual TLS socket. Never
// perform a separate "preflight" resolution or follow provider redirects.
export function socketLookup(resolve=lookup,ownIP=process.env.GAMEBENCH_PUBLIC_IP){
 return (host,options,done)=>resolve(host,{all:true,family:4},(error,rows)=>{
   if(error)return done(error)
   if(!rows?.length||rows.some(r=>r.family!==4||!isIPv4(r.address)||nonPublic.check(r.address)||r.address===ownIP))
     return done(Error('Endpoint 未解析到公网 IPv4 地址'))
   if(options.all)return done(null,rows)
   done(null,rows[0].address,4)
 })
}

export function requestBudget(limit,windowMs=60000){
 const buckets=new Map()
 return (address,now=Date.now())=>{
  let entry=buckets.get(address)
  if(!entry||now>=entry.expires){
   if(buckets.size>=4096){
    for(const [key,item] of buckets)if(item.expires<=now)buckets.delete(key)
    if(buckets.size>=4096)return false
   }
   entry={expires:now+windowMs,count:0}
   buckets.set(address,entry)
  }
  return ++entry.count<=limit
 }
}

// Generated archive pages retain their original offline links in git.
export function archiveLinks(text,origin){
 const arc='https://arc.'+new URL(origin).host
 return text.replaceAll('http://127.0.0.1:4181/',arc+'/')
  .replaceAll('http://127.0.0.1:4180/"',origin+'/?lane=1"')
  .replaceAll('http://127.0.0.1:4180/',origin+'/')
}
