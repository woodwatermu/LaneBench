export class Effects{
 constructor(){this.enabled=false;this.samples={};this.last={}}
 async enable(on=true){
   if(!on){this.enabled=false;return this.ctx?.suspend()}
   const ctx=this.ctx??=new AudioContext({latencyHint:'interactive'})
   await ctx.resume()
   if(!this.mix){
     const bus=this.mix=ctx.createDynamicsCompressor()
     bus.threshold.value=-11;bus.ratio.value=5;bus.knee.value=10
     bus.attack.value=.002;bus.release.value=.18
     bus.connect(ctx.destination)
   }
   await (this.loading??=Promise.all(['latch','fire','flight','blast','boom','shield','win'].map(async id=>{
     this.samples[id]=await ctx.decodeAudioData(await (await fetch(new URL('../sfx/'+id+'.wav',import.meta.url))).arrayBuffer())
   })))
   this.enabled=true
 }
 cue(id,gain=1,rate=1,pan=0){
   if(!this.enabled)return
   const ctx=this.ctx
   if(ctx.currentTime-(this.last[id]??-1)<.065)return
   this.last[id]=ctx.currentTime
   const osc=ctx.createBufferSource(),g=ctx.createGain(),p=ctx.createStereoPanner()
   osc.buffer=this.samples[id];osc.playbackRate.value=rate
   g.gain.value=gain*.77;p.pan.value=pan
   osc.connect(g);g.connect(p);p.connect(this.mix);osc.start()
 }
}
