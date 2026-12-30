// Short in-game Foley transients. No music or network audio.
import {clamp,rng} from './core.js'
export function foley(){
 let audio,master,noise,enabled=true,gate=0
 function activate(){
   const C=window.AudioContext||window.webkitAudioContext
   if(!C)return
   try{
     if(!audio){
       audio=new C()
       master=audio.createGain();master.gain.value=.48
       const limiter=audio.createDynamicsCompressor()
       limiter.threshold.value=-14;limiter.ratio.value=8;limiter.attack.value=.004
       master.connect(limiter);limiter.connect(audio.destination)
       noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate)
       const data=noise.getChannelData(0),rand=rng(139)
       for(let i=0;i<data.length;i++)data[i]=rand()*2-1
     }
     if(audio.state==='suspended')void audio.resume().catch(()=>{})
   }catch{enabled=false}
 }
 const wake=()=>{if(enabled)activate()}
 window.addEventListener('pointerdown',wake)
 function hit(type,pan=0,volume=1){
   if(!enabled||!audio||audio.state!=='running')return
   const now=audio.currentTime
   if(type==='pulse'&&gate>now)return
   if(type==='pulse')gate=now+.069
   const channel=audio.createStereoPanner()
   channel.pan.value=clamp(pan,-1,1);channel.connect(master)
   function impulse(time,length,f0,f1,gain,style='noise'){
     const at=now+time
     const env=audio.createGain(),src=style==='noise'?audio.createBufferSource():audio.createOscillator()
     env.connect(channel)
     env.gain.setValueAtTime(.0001,at)
     env.gain.exponentialRampToValueAtTime(Math.max(.0002,gain*volume),at+.004)
     env.gain.exponentialRampToValueAtTime(.0001,at+length)
     let freq
     if(style==='noise'){
       src.buffer=noise
       const hp=audio.createBiquadFilter();hp.type='lowpass';hp.Q.value=.8
       src.connect(hp);hp.connect(env);freq=hp.frequency
     }else{src.type=style;src.connect(env);freq=src.frequency}
     freq.setValueAtTime(f0,at);freq.exponentialRampToValueAtTime(f1,at+length*.85)
     src.start(at);src.stop(at+length+.01)
   }
   switch(type){
     case 'blast':impulse(0,.38,150,36,.72,'sine');impulse(0,.82,2400,96,1.4);impulse(.067,.55,490,110,1.65);break
     case 'shot':impulse(0,.15,210,42,.7,'triangle');impulse(0,.113,10100,500,.92);impulse(.013,.32,1160,196,.89);impulse(.075,.08,7800,4900,.12);break
     case 'pulse':impulse(0,.08,3900,700,.44);impulse(0,.11,203,43,.33,'triangle');break
     case 'coin':impulse(0,.14,1280,2020,.16,'sine');impulse(.02,.15,3600,6700,.076);break
     case 'ping':impulse(0,.23,990,740,.18,'sine');break
     case 'tap':impulse(0,.063,700,310,.14,'triangle');break
     case 'glass':
       impulse(0,.153,11900,4200,.82)
       for(let i=0;i<7;i++)impulse(i*.027,.089+i*.013,2300+(i*783)%3800,1610+(i*1134)%3200,.091/(1+i*.13),'sine')
       impulse(.14,.31,8700,1700,.24)
       break
     case 'metal':impulse(0,.089,4700,2100,.5);impulse(.12,.086,2800,1300,.36);impulse(.14,.064,380,96,.18,'triangle');break
     case 'hit':impulse(0,.15,497,102,.57,'triangle');impulse(.018,.11,1900,4300,.19);break
     case 'foot':impulse(0,.15,690,238,.49);impulse(.01,.065,4300,1200,.075);break
     case 'ring':impulse(0,.51,550,192,.3,'triangle');break
   }
 }
 return {activate,hit,get enabled(){return enabled},toggle(){enabled=!enabled;if(enabled){activate();hit('tap')}return enabled},
  dispose(){window.removeEventListener('pointerdown',wake);if(audio&&audio.state!=='closed')void audio.close()}}
}
