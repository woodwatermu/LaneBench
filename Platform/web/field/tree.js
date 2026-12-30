// Each channel is a priority selector. Its children are sequences of
// comparisons followed by one action. Parsed once, never evaluated as JS.
const tests={
 '<':(a,b)=>a<b,'>':(a,b)=>a>b,'<=':(a,b)=>a<=b,'>=':(a,b)=>a>=b,
 '==':(a,b)=>a===b,'!=':(a,b)=>a!==b
}
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const fail=message=>{throw Error(message)}
function expect(x,keys,where){
 if(!obj(x)||Object.keys(x).some(k=>!keys.includes(k)))fail(where+' 需要对象，请检查字段')
}
function condition(text,vars,name){
 if(typeof text!=='string'||text.length>64)fail(name+' 条件应是短字符串')
 const m=/^([a-zA-Z]\w*)\s*(>=|<=|==|!=|>|<)\s*(-?\d{1,7}(?:\.\d{1,5})?|[a-zA-Z]\w*)$/.exec(text.trim())
 if(!m)fail(name+' 条件格式应为 变量 比较符 数值，如 time>15')
 const [,lhs,op,rhs]=m,ref=/^[A-Za-z]/.test(rhs)
 if(!vars.has(lhs)||ref&&!vars.has(rhs))fail(name+' 存在未知变量，见规则中的状态表')
 const cmp=tests[op],value=+rhs
 return {key:lhs,other:ref?rhs:null,ok:ref?s=>cmp(s[lhs],s[rhs]):s=>cmp(s[lhs],value)}
}
export const rule=(when,action,label)=>({when:typeof when==='string'?(when?[when]:[]):when,do:action,...(label?{label}:{})})
export function compile(spec,raw){
 const data=raw?.book??raw?.tree??raw
 expect(data,['title','version','branches'],'行为树')
 if(data.version!==1)fail('行为树 version 应为 1')
 if(data.title!=null&&(typeof data.title!=='string'||data.title.length>60))fail('title 需要不超过 60 字的文本')
 const vars=new Set(Object.keys(spec.variables)),parts=Object.keys(spec.channels)
 expect(data.branches,parts,'branches')
 const plan={},branches={}
 for(const name of parts){
   const src=data.branches[name],allowed=Object.keys(spec.channels[name].actions)
   if(!Array.isArray(src)||!src.length||src.length>32)fail(name+' 应包含 1 到 32 条分支')
   plan[name]=src.map((item,i)=>{
     expect(item,['when','do','label'],name+' 第 '+(i+1)+' 条')
     if(!Array.isArray(item.when)||item.when.length>8)fail(name+' 每条 when 是最多 8 个条件的数组')
     if((i===src.length-1)!==!item.when.length)fail(name+' 仅最后一条规则使用空数组兜底')
     if(item.label!=null&&(typeof item.label!=='string'||item.label.length>64))fail(name+' label 请用 64 字以内的字符串')
     if(!allowed.includes(item.do))fail(name+' 未知动作，可选 '+allowed.join('、'))
     const c=item.when.map(t=>condition(t,vars,name))
     return {c,index:i,action:item.do}
   })
   branches[name]=src.map(({when,do:action,label})=>({when:when.map(t=>t.trim()),do:action,...(label?{label}:{})}))
 }
 const book={version:1,title:data.title?.trim()||'自定义战术',branches}
 return {
  book,
  pick(name,state,log){
    for(const {c,index,action} of plan[name]){
      let yes=true
      for(const check of c)if(!check.ok(state)){yes=false;break}
      if(!yes)continue
      if(log){
        const seen={}
        for(const check of c){
          seen[check.key]=state[check.key]
          if(check.other)seen[check.other]=state[check.other]
        }
        log[name]={index,action,seen}
      }
      return action
    }
    throw Error('没有匹配的分支')
  }
 }
}
export function briefing(spec){
 const lines=[
  '你是一名独立参赛的游戏智能体。请根据以下规则写一份用于全局的行为树。只输出单个合法 JSON 对象，无解释，不执行代码，不使用外部工具。请独立选择战术。游戏中的地点、角色和装备均是虚构的。',
  spec.name+' · '+spec.mode,
  ...spec.goal,
  '行为树每次根据当下观察从根运行。branches 下每个通道都是一个独立的优先选择器。每个通道必填，通道内逐条匹配，when 数组中所有条件满足后执行 do 然后停止匹配该通道。每通道 1 到 32 条，每条最多 8 个条件，且仅最后一条的 when 必须为空数组。label 是可选的简短中文说明。',
  '条件必须是字符串，格式为 变量 比较符 常数或另一变量，如 "time>=10"。只用 < <= > >= == !=，所有数值均为数字，布尔量用 1 和 0。不能使用表达式、代码或额外字段。title 最多 60 字，label 最多 64 字。',
  '状态变量（名称区分大小写）',Object.entries(spec.variables).map(([k,v])=>k+' '+v).join('，'),
  '动作通道'
 ]
 const demo={}
 for(const [k,c] of Object.entries(spec.channels)){
   lines.push(k+'（'+c.description+'） '+Object.entries(c.actions).map(([id,label])=>id+' '+label).join('，'))
   demo[k]=[rule('time<2',Object.keys(c.actions)[0]),rule('',Object.keys(c.actions).at(-1))]
 }
 lines.push(...spec.extra,'以下只演示最小 JSON 结构。请据战况扩充各通道。',JSON.stringify({version:1,title:'战术名',branches:demo}))
 return lines.join('\n')
}
