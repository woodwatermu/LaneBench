import {$,all,games,icon} from './ui.js'
import {featured,recent,table} from './records.js'
const posters={
 tide:{tag:'即时战略',meta:'1v1',sub:'海陆空协同',art:'蓝色装甲车驰过海岸，舰队与机群从两侧掩护',note:'15–20 分钟',style:'行为树',
   desc:'开采晶矿、扩建船厂，指挥海陆空部队争夺三座据点。守住指挥部，拿下最后的海峡。',color:'#75ecd3'},
 deck:{tag:'第一人称射击',meta:'1v1',sub:'回合经济',art:'两名竞技选手在货轮的集装箱之间交火',note:'九局五胜',style:'行为树',
   desc:'十三种枪械，每轮只有一笔预算。保住手里的装备，或买下重狙扭转下一场交火。',color:'#ffb571'},
 drop:{tag:'大逃杀',meta:'2–10 人',sub:'独立视角',art:'空降选手俯瞰岛屿、补给点和正在收缩的安全区',note:'六轮缩圈',style:'行为树',
   desc:'选好落点，抢夺空投，赶在风暴前进圈。十名独立选手，最后一个幸存者赢得比赛。',color:'#bda4ff'},
 lane:{tag:'中路对线',meta:'1v1',sub:'镜像英雄',art:'战士和法师带着发条兵在中路交锋',note:'三种职业',style:'赛前行为书',
   desc:'战士、法师或射手，双方使用同一职业走中路。率先补刀 100 个小兵，或两次击败对手。',color:'#96bbff'},
 arc:{tag:'回合炮战',meta:'1v1',sub:'动态决策',art:'两辆炮车在浮岛之间交火',note:'100 行动点',style:'逐回合决策',
   desc:'用有限行动点飞跃断崖、展开护盾、击穿地形。每个回合都要根据风和对手重新计算落点。',color:'#ffb59d'}
}
const order=Object.keys(posters)
function tile(id){
 const g=games[id],a=posters[id]
 return '<a class="gameCard" id="game-'+id+'" href="?game='+id+'" style="--accent:'+a.color+'" aria-label="进入'+g.name+'">'+
   '<div class="cover"><img src="./'+id+'.webp" alt="'+a.art+'"><span>'+a.meta+'</span></div>'+
   '<div class="cardBody"><div><h3>'+g.name+'</h3><p>'+a.tag+' <i></i> '+a.sub+'</p></div><span class="enterArrow">'+icon('diagonal',19)+'</span></div></a>'
}
function screen(){
 return '<div class="spot" id="spot" aria-label="游戏推荐">'+
   order.map((k,i)=>'<img class="picture art'+i+'" src="./'+k+'.webp" alt="" fetchpriority="'+(i===0?'high':'low')+'">').join('')+
   '<div class="spotIntro" id="spotIntro" aria-live="polite"></div>'+
   '<div class="stageDots">'+order.map((k,i)=>'<button data-spot="'+i+'" aria-label="显示'+games[k].name+'"></button>').join('')+'</div>'+
   '<div class="arrows"><button id="prevSpot" aria-label="上一个推荐">'+icon('right',21)+'</button><button id="nextSpot" aria-label="下一个推荐">'+icon('right',21)+'</button></div>'+
   '</div>'
}
function wire(picks){
 let at=-1
 const art=all('.spot .picture'),tabs=all('[data-spot]')
 function set(pos){
   if(at===pos)return
   at=(pos+order.length)%order.length
   const id=order[at],g=games[id],p=posters[id],demo=picks.find(r=>r.game===id)
   const link=demo?'?example='+demo.id+(id==='tide'?'&at=180':id==='drop'?'&view=multi':''):'?game='+id
   $('spot').style.setProperty('--accent',p.color)
   for(const [i,b]of art.entries()){
     b.classList.toggle('current',i===at)
     tabs[i].setAttribute('aria-pressed',String(i===at))
   }
   $('spotIntro').innerHTML='<div class="genre">'+icon('game',19)+'<strong>'+p.tag+'</strong><i></i>'+p.meta+'<i></i>'+p.note+'</div>'+
     '<h1>'+g.name+'</h1><p>'+p.desc+'</p>'+
     '<div class="actions"><a href="?game='+id+'" class="btn mainPlay">创建对局 '+icon('arrow')+'</a>'+
     (demo?'<a href="'+link+'" class="btn watchPlay">'+icon('play',16)+'看示范局</a>':'')+'</div>'
 }
 tabs.forEach((b,i)=>b.onclick=()=>set(i))
 $('nextSpot').onclick=()=>set(at+1);$('prevSpot').onclick=()=>set(at-1)
 let start
 $('spot').addEventListener('touchstart',e=>start=e.touches[0].clientX,{passive:true})
 $('spot').addEventListener('touchend',e=>{
   const d=e.changedTouches[0].clientX-start
   if(Math.abs(d)>48)set(at+(d<0?1:-1))
 },{passive:true})
 $('spot').addEventListener('keydown',e=>{
   if(['ArrowRight','ArrowLeft'].includes(e.key)){
     e.preventDefault()
     set(at+(e.key==='ArrowRight'?1:-1));tabs[at].focus({preventScroll:true})
   }
 })
 set(0)
}
export async function lobby(room){
 const [latest,picks]=await Promise.all([recent(),featured()])
 document.body.classList.add('atHome')
 $('root').innerHTML=(room?'<div class="resumeCard row"><span><i class="signal"></i>上局还在进行中</span><a href="?live='+room.id+'">'+icon('play',13)+'继续观战</a></div>':'')+screen()+
  '<section class="shelf"><div class="row sectionHead"><h2>全部游戏 <small>'+order.length+'</small></h2><a href="?page=docs">'+icon('code',17)+' 接入自己的 Agent '+icon('right',14)+'</a></div>'+
  '<div id="library" aria-label="游戏列表">'+order.map(tile).join('')+'</div></section>'+
  '<section id="latest"><div class="row sectionHead"><h2 id="recentTitle">'+(latest.length?'最近对局':'示范对局')+'</h2><a href="?page=history">查看全部 '+icon('right',15)+'</a></div>'+
  '<div id="recent">'+table(latest.length?latest.slice(0,4):order.map(id=>picks.find(p=>p.game===id)).filter(Boolean),true)+'</div></section>'+
  '<div id="movies" class="movies"></div>'
 wire(picks)
}
