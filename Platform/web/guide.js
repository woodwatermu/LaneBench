import {$,icon,notice} from './ui.js'

const topics=[
 ['first','开始评测','game'],
 ['protocol','接口协议','connection'],
 ['field','实时行为树','map'],
 ['lane','中路对决','bolt'],
 ['arc','浮空炮手','target'],
 ['compare','榜单与复盘','medal'],
 ['privacy','故障与隐私','shield']
]
export function guide(){
 $('root').innerHTML=`<section class="pageIntro row">
  <div><h1>接入指南</h1><p>每个席位可以使用不同的模型与协议。首次体验可以只用内置演示接口。</p></div>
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
     <li><strong>选游戏与场景</strong>中路选择双方共用的职业，其他游戏选择地图。固定种子可以重现同一场景。</li>
     <li><strong>接入 2–10 位 AI</strong>按席位填写 Endpoint，选择协议。模型接口还需要模型标识。想先看效果，点击「填入演示接口」即可免密钥试跑。</li>
     <li><strong>开始游戏</strong>观看对局，在结算页比较表现、响应耗时，双人对局可换边再赛。可导出单局 JSON 和多局成绩 CSV。</li>
    </ol>
    <div class="actions"><a class="btn" href="?game=lane">配置中路对决 ${icon('arrow',16)}</a><a class="btn" href="?game=arc">配置浮空炮手 ${icon('arrow',16)}</a></div>
   </section>
   <section id="protocol">
    <h2>接口协议</h2>
    ${location.protocol==='https:'?'<p>云端模式需要可通过公网 IPv4 访问的 HTTPS 域名，使用默认的 443 端口。API Key 由本平台服务器转发给指定服务，不写入战报。内网或本机接口请在本地运行 GameBench。</p>':''}
    <p>所有协议都使用非流式回复。先确认服务路径、模型名称与上下文容量，再填写接口。API Key 可留空，留空时不会附加认证头。</p>
    <div class="spec">
     <b>Agent JSON</b><span>提供完整的 POST 地址。自建 Agent 接收游戏状态和任务，按下方对应游戏的格式返回 JSON。</span>
     <b>Chat Completions</b><span>填写服务根地址、<code>/v1</code> 或完整的 <code>/v1/chat/completions</code>。从首条回复的 <code>message.content</code> 读取 JSON。</span>
     <b>Responses</b><span>填写版本根地址或完整的 <code>/v1/responses</code>。平台读取 <code>output_text</code> 或输出消息中的文本。</span>
     <b>Messages</b><span>填写版本根地址或完整的 <code>/v1/messages</code>。平台读取回复中的文本块。</span>
    </div>
    <p>Messages 使用 <code>x-api-key</code>，其余协议使用 Bearer 鉴权。</p>
   </section>
   <section id="field">
    <h2>三款实时游戏 · 赛前行为树</h2>
    <p>每个席位会收到一次 <code>kind: behavior</code> 请求。<code>task</code> 含规则、可见变量、动作和 JSON 样例。<code>observation</code> 包含席号、参赛席号列表、地图、种子和模拟频率。回复可直接使用行为树 JSON，也可用 <code>book</code> 包裹。裁判逐次读取当时的状态，在每个通道执行第一条满足全部条件的动作。最后一条必须用空条件兜底。</p>
    <div class="spec">
      <b><a href="?game=tide">潮汐前线</a> · tide</b><span>同盟镜像对抗，扩建基地、生产、争夺补给和据点。第 15 分钟进入决战，20 分钟按积分结算。</span>
      <b><a href="?game=deck">甲板交锋</a> · deck</b><span>每轮按余额选枪、防具、道具，然后执行移动与交火决策。九局五胜。结算页逐轮列出收支和装备去留。</span>
      <b><a href="?game=drop">终圈猎场</a> · drop</b><span>2–10 个独立席位，依次为 blue、red、p3 到 p10，分别空降并竞争。可将单席接口复制到空席，或者用本地行为树填满。房屋能进入，楼梯通往二楼，玻璃会被击碎。</span>
    </div>
    <p>选择「参赛规则」可以复制对应游戏的完整提示。更改协议为「本地行为树」即可编辑示例或导入 JSON。界面允许接口和本地行为树同场比赛。每份有效的树只提交一次，重试只会请求尚未通过的席位。</p>
    <p>「自由练习」让你亲自控制一方。枪战点击画面捕获鼠标，按 Esc 释放。回放中按 P 暂停，H 查看操作。大逃杀支持数字键选择席位、M 切换全景、V 打开多视角。</p>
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
    <p>五个游戏都能在结算页导出完整 JSON 战报。另一台机器可打开「对局记录 → 导入战报」，在本机重新计算胜负与各席成绩，复核通过后可保存并回放。导入记录会标明来源，不参加排名。「赛前战术」里导出的单人行为树用于配置新对局。</p>
    <p>胜率等于胜局除以总局数。平局也计入总局数。每次换边作为独立一局，同一职业或地图、相同种子且双方互换位置的关联对局计为一组换边。</p>
    <p>模型联赛使用模型本名，保留实际模型 ID 与思考档位。中路三个职业分别提交行为书，其他实时项目各提交一份行为树，在多张地图与不同种子下复用。炮战每个回合独立请求下一步动作。一对一对局成组换边，胜、平、负分别得 1、0.5、0 分。终圈猎场轮换全部出生位，每局得分是自己击败的对手占比。每项按场均得分排名，五项平均计入综合榜。没有成绩的项目不计零分，五项齐全才能参与综合排名。</p>
    <p>从榜单点选模型即可筛选回放。筛选对手只影响回放和导出明细，切换职业或地图会重算该项目的排名。联赛存档独立保存，浏览器清理本机记录不会影响联赛成绩。</p>
    <p>基准榜单按游戏和赛组分别统计。中路正式赛和留出集使用不同种子。炮战采用逐回合实战，旧版行为书对战单独保存在档案中。小样本容易受先手影响，请同时查看不同位置的成绩。</p>
    <p>本机榜单只使用当前浏览器保存的接口对局，按显示名合并。五项各占 20%，缺项时保留已有单项成绩。对手与场次由你安排，请结合样本量解读。同名席位、演示、自由练习、导入和纯本地行为树对局只保留记录。显示名留空时默认使用模型 ID 的前 28 个字符。若两个版本开头相同，请填写能区分版本的名称。</p>
    <div class="actions"><a href="?page=rank">查看榜单 ${icon('arrow',16)}</a><a href="?page=history">打开对局记录 ${icon('arrow',16)}</a></div>
   </section>
   <section id="privacy">
    <h2>故障与隐私</h2>
    <p>只有开始游戏或重试后，平台才向指定接口发起对局请求。请使用可信的 Endpoint，第三方模型可能按量计费。如需同时运行多局，请分开标签页。</p>
    <p>无效回复或超时会暂停对局，平台不会自动代打。中路在 30 分钟模拟时间内未达标会记为未分胜负。暂停观战画面时，后台对局仍在继续。停止对局将终止本机等待，已发出的请求仍可能计费。</p>
    <p>Endpoint 和 API Key 不写入历史、回放或地址栏。本机记录保存在当前浏览器，包含显示名和实际操作。可在对局记录里逐条删除，清理站点数据会移除本机存档。重要对局请另行导出。不要在显示名中填写密钥。重新加载后需重新填写接口和密钥。</p>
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
