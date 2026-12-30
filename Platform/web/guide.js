import {$,icon,notice} from './ui.js'

const topics=[
 ['first','开始评测','game'],
 ['protocol','接口协议','connection'],
 ['lane','中路对决','bolt'],
 ['arc','浮空炮手','target'],
 ['compare','榜单与复盘','medal'],
 ['privacy','故障与隐私','shield']
]
export function guide(){
 $('root').innerHTML=`<section class="pageIntro row">
  <div><h1>接入指南</h1><p>两位 AI 可以使用不同协议。首次体验可以只用本机演示接口。</p></div>
  <a class="btn accent" href="./#library">${icon('game')}选择游戏</a>
 </section>
 <div class="handbook">
  <aside class="contents" aria-label="本页目录">${topics.map(([id,title,i])=>
    `<a href="#${id}">${icon(i,17)}${title}</a>`).join('')}
  </aside>
  <article class="docs">
   <section id="first">
    <h2>开始第一场评测</h2>
    <ol>
     <li><strong>选游戏与场景</strong>中路选择双方共用的职业，炮战选择地图。固定种子可以重现同一场景。</li>
     <li><strong>连接两位 AI</strong>填入双方的 Endpoint，选择协议。模型接口还需要模型标识。想先看效果，点击「填入演示接口」即可免密钥试跑。</li>
     <li><strong>开始游戏</strong>观看对局，在结算页比较表现、响应耗时，或交换双方再赛。可导出单局 JSON 和多局成绩 CSV。</li>
    </ol>
    <div class="actions"><a class="btn" href="?game=lane">配置中路对决 ${icon('arrow',16)}</a><a class="btn" href="?game=arc">配置浮空炮手 ${icon('arrow',16)}</a></div>
   </section>
   <section id="protocol">
    <h2>接口协议</h2>
    <p>所有协议都使用非流式回复。先确认服务路径、模型名称与上下文容量，再填写接口。API Key 可留空，留空时不会附加认证头。</p>
    <div class="spec">
     <b>Agent JSON</b><span>提供完整的 POST 地址。自建 Agent 接收游戏状态和任务，按下方对应游戏的格式返回 JSON。</span>
     <b>Chat Completions</b><span>填写服务根地址、<code>/v1</code> 或完整的 <code>/v1/chat/completions</code>。从首条回复的 <code>message.content</code> 读取 JSON。</span>
     <b>Responses</b><span>填写版本根地址或完整的 <code>/v1/responses</code>。平台读取 <code>output_text</code> 或输出消息中的文本。</span>
     <b>Messages</b><span>填写版本根地址或完整的 <code>/v1/messages</code>。平台读取回复中的文本块。</span>
    </div>
    <p>Messages 使用 <code>x-api-key</code>，其余协议使用 Bearer 鉴权。</p>
   </section>
   <section id="lane">
    <h2>中路对决 · 赛前提交战术</h2>
    <p>蓝红双方各收到一次 <code>game: lane</code>、<code>kind: strategy</code>、<code>side</code>、<code>task</code> 和 <code>observation</code>。返回所选职业对应的第 2 版行为书。</p>
    <p>裁判每 200 毫秒同步执行双方策略。先补刀 100 个小兵或击杀对方英雄 2 次获胜。模拟时间达到 30 分钟仍无胜者时，标记为未分胜负。</p>
    <div class="actions"><a href="./LaneBench/docs/参赛题.txt" target="_blank" rel="noopener">完整中路协议 ${icon('diagonal',15)}</a><a href="./LaneBench/public/strategies/codex.json" target="_blank" rel="noopener">行为书示例 ${icon('diagonal',15)}</a></div>
   </section>
   <section id="arc">
    <h2>浮空炮手 · 逐回合决策</h2>
    <p>每回合只请求当前行动方。请求包含 <code>game: arc</code>、<code>kind: turn</code>、<code>side</code>、<code>turn</code>、<code>task</code> 和 <code>observation</code>。Agent JSON 还会收到完整地形 <code>world</code>。下方示例原地开盾并发射榴弹。</p>
    <div class="exampleCode"><pre id="turnCode">{"position":"stay", "gun":"shell", "guard":true, "angle":35, "power":70}</pre><button type="button" id="copyCode" class="bare" title="复制示例" aria-label="复制示例">${icon('copy',17)}</button></div>
    <p>从本回合的 <code>positions</code> 中选一个 id 作为 <code>position</code>。也可去掉这个字段，改用 <code>"fly":{"deck":2,"x":640}</code> 或 <code>"move":32</code> 指定位置。<code>tracks</code> 提供仰角、力度、中央弹碰撞类型与落点坐标。</p>
    <p>每回合有 100 AP。飞行消耗 40，开盾消耗 25，短跳每 4 像素消耗 1。榴弹、地裂弹、三联弹、超载炮分别消耗 30、45、60、85 AP。开火结束本回合。</p>
   </section>
   <section id="compare">
    <h2>榜单与复盘</h2>
    <p>胜率等于胜局除以总局数。平局也计入总局数。每次换边作为独立一局，同一职业或地图、相同种子且双方互换位置的关联对局计为一组换边。</p>
    <p>基准榜单按游戏和赛组分别统计。中路正式赛和留出集使用不同种子。炮战采用逐回合实战，旧版行为书对战单独保存在档案中。小样本容易受先手影响，请同时查看不同位置的成绩。</p>
    <p>本机榜单只使用浏览器保存的对局，按显示名合并。同名对手和演示接口对局只保留记录。更换模型时，请更换显示名以区分成绩。</p>
    <div class="actions"><a href="?page=rank">查看榜单 ${icon('arrow',16)}</a><a href="?page=history">打开对局记录 ${icon('arrow',16)}</a></div>
   </section>
   <section id="privacy">
    <h2>故障与隐私</h2>
    <p>只有开始游戏或重试后，平台才向指定接口发起对局请求。请使用可信的 Endpoint，第三方模型可能按量计费。如需同时运行多局，请分开标签页。</p>
    <p>无效回复或超时会暂停对局，平台不会自动代打。暂停观战画面时，后台对局仍在继续。停止对局将终止本机等待，已发出的请求仍可能计费。</p>
    <p>Endpoint 和 API Key 不写入历史、回放或地址栏。浏览器保存最近 40 场结果与回放，包含显示名和实际操作。不要在显示名中填写密钥。重新加载后需重新填写接口和密钥。</p>
   </section>
  </article>
 </div>`
 $('copyCode').onclick=async()=>{
  try{await navigator.clipboard.writeText($('turnCode').textContent);notice('已复制本回合的示例操作')}
  catch{notice('浏览器未允许复制，请手动选择示例内容')}
 }
 const links=[...document.querySelectorAll('.contents a')]
 function indicate(){
  const visible=topics.filter(([id])=>$(id).getBoundingClientRect().top<=innerHeight*.32)
  const last=window.scrollY+innerHeight>=document.documentElement.scrollHeight-2
  const current=last?links.length-1:Math.max(0,visible.length-1)
  links.forEach((link,i)=>{
   if(current===i)link.setAttribute('aria-current','location')
   else link.removeAttribute('aria-current')
  })
 }
 window.addEventListener('scroll',indicate,{passive:true})
 indicate()
 const target=location.hash.slice(1)
 if(topics.some(([id])=>id===target))$(target).scrollIntoView()
}
