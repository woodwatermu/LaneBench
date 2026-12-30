import {grid,rng} from './core.js'
export const W=88,H=56
const east=(x,i)=>i===0?x:W-x
export const berths={
 hq:[10.5,25.5],reactor:[5.5,30.5],refinery:[8.5,18.5],barracks:[16.5,20.5],
 factory:[16.5,27.5],hangar:[10.5,32.5],dock:[18.5,37.5],radar:[4.5,23.5],
 lab:[4.5,14.5],coil:[21.5,24.5],flak:[21.5,30.5],battery:[15.5,14.5],
 reserve:[4.5,34.5],beacon:[4.5,19.5],silo:[21.5,18.5],gate:[25.5,22.5],
 shore:[24.5,32.5],post:[22.5,12.5]
}
export const location=(side,kind)=>{
 const [x,z]=berths[kind]
 return {x:side==='blue'?x:W-x,z}
}
export const coasts={delta:'双潮海峡',fjord:'霜岬水道',ember:'赤岩浅湾'}
export const coastTheme={
 delta:{land:[0xfd9868,0xfd9868,0xff9e6b,0xff9e6b],road:0xfa875d,cliff:[0x976190,0x764872,0x956187],sand:0xffbd74,tree:[0x8dce08,0xb5e911,0x69ad06],water:[0x00c5c7,0x00c9c8,0x0ad0ca,0x35dacc]},
 fjord:{land:[0xc6e5fc,0xdaf2fb,0xdaf2fb,0xc6e5fc],road:0xa1c3e9,cliff:[0x7753b6,0x5250ad,0x806ac7],sand:0xfffcff,tree:[0x327ad8,0x33c9c5,0xbffcf5],water:[0x248dd6,0x219ae5,0x49c6f1,0x70f1ff]},
 ember:{land:[0xed8056,0xef8455,0xef8455,0xed8056],road:0xe46941,cliff:[0xb83049,0xbe3c50,0xa63147],sand:0xffca6e,tree:[0xb5e108,0xdbf116,0x77d340],water:[0x00b5bd,0x00b8bf,0x21d1c7,0x61e9d7]}
}
export const LAND=1,SEA=0,ROCK=2,SPAN=3
export function archipelago(map,seed){
 const r=rng(seed^1843221),angle=r()*6.28
 const mid=map==='fjord'?29.5:map==='ember'?22.5:25.5,pass=map==='ember'?12.5:10.5
 const shore=z=>28+1.1*Math.sin(.52*z+angle)+Math.sin(.94*z)
 const ore=[],ridges=[],links=[],reefs=[],hubs=[]
 for(let i=0;i<2;i++){
   const pt=(x,z)=>({x:east(x,i),z})
   ore.push({...pt(11.5,11.5),id:ore.length,amount:19600},{...pt(24.5,16.5),id:ore.length+1,amount:13400})
   links.push({...pt(31.5,mid),size:map==='ember'?4:6,length:12})
   if(map!=='fjord')links.push({...pt(31.5,pass),length:13,size:3.6})
   ridges.push({...pt(17,7),rx:4.8,rz:3.5},{...pt(6,6),rx:3.8,rz:3.6},{...pt(25,6),rx:3.4,rz:2.5})
   if(map==='fjord')ridges.push({...pt(30,17),rx:3.4,rz:2.2})
   if(map!=='ember')ridges.push({...pt(25.5,27.6),rx:1.5,rz:1.75})
   if(map==='ember')ridges.push({...pt(25.5,19),rx:1.5,rz:1.3})
   reefs.push({...pt(5,46),rx:3.4,rz:2.5},{...pt(map==='fjord'?29:32,42),rx:4.4,rz:2.9})
   if(map!=='ember')reefs.push({...pt(15,53.5),rx:3.8,rz:2.3})
 }
 ridges.push({x:44,z:17,rx:4.4,rz:2.2},{x:44,z:5,rx:6,rz:2.8})
 if(map==='fjord')links.push({x:44,z:10.5,size:3.2,length:40})
 if(map==='ember')reefs.push({x:44,z:40,rx:3.4,rz:4.5})
 else reefs.push({x:44,z:53,rx:5.3,rz:2.4})
 hubs.push({id:0,x:44,z:pass,name:'北线油井',type:'oil'},{id:1,x:44,z:mid,name:'中继站',type:'signal'},{id:2,x:44,z:map==='ember'?47:44,name:'海上井架',type:'rig'})
 ore.push({id:4,x:38.5,z:map==='ember'?28.5:31.5,amount:10500},{id:5,x:49.5,z:map==='ember'?28.5:31.5,amount:10500})
 const inside=(x,z,c)=>((x-c.x)/c.rx)**2+((z-c.z)/c.rz)**2<=1
 const land=(x,z)=>{
   const q=Math.min(x,W-x)
   return (q<shore(z)&&z<(q>13?35.5:36.8)+.36*Math.sin(q*.73+angle)&&z>2+Math.sin(q*.56))||
     (Math.abs(x-44)<9.5+Math.sin(z*.45+angle)&&z>=3.5&&z<34+Math.sin(x*.54))
 }
 const natural=(x,z)=>{
   if(reefs.some(c=>inside(x,z,c)))return ROCK
   if(land(x,z)){
     if(ridges.some(c=>inside(x,z,c)))return ROCK
     return LAND
   }
   if(links.some(b=>Math.abs(x-b.x)<b.length/2&&Math.abs(z-b.z)<=b.size/2))return SPAN
   return SEA
 }
 const data=Uint8Array.from({length:W*H},(_,i)=>natural(i%W+.5,(i/W|0)+.5))
 const at=(x,z)=>x>=0&&z>=0&&x<W&&z<H?data[Math.floor(x)+Math.floor(z)*W]:SEA
 const road=(x,z)=>Math.min(x,W-x)>14&&Math.abs(z-mid)<2.1||Math.min(x,W-x)>21&&Math.abs(z-pass)<1.6||Math.abs(Math.min(x,W-x)-20)<1.25&&z>pass&&z<35||Math.abs(x-44)<1.8&&z>pass&&z<mid&&Math.abs(z-17)>3
 const sites=Object.values(berths)
 const open=c=>(at(c.x,c.z)===LAND||at(c.x,c.z)===SPAN)&&!sites.some(([x,z])=>Math.abs(x-Math.min(c.x,W-c.x))<1.55&&Math.abs(z-c.z)<1.4)
 const ground=grid(W,H,1,c=>open(c)&&c.x>=1&&c.x<W-1&&c.z>=1)
 const sea=grid(W,H,1,c=>at(c.x,c.z)===SEA&&c.z>32&&c.z<H-1&&c.x>1&&c.x<W-1)
 const paths={ground,sea}
 const route=(side,k)=>{
    const i=side==='blue'?0:1,back=east(17.5,i),forward=east(70.5,i)
    return {
     middle:[{x:back,z:mid},{x:east(32.5,i),z:mid},{x:44,z:mid},{x:forward,z:mid}],
     north:[{x:east(24.5,i),z:pass},{x:44,z:pass},{x:east(64.5,i),z:pass},{x:forward,z:19.5}],
     sea:[{x:east(25.5,i),z:38.5},{x:44,z:hubs[2].z},{x:east(64.5,i),z:39.5},{x:east(74.5,i),z:38.5}]
    }[k]
 }
 return {data,map,at,ore,links,road,ridges,reefs,hubs,ground,sea,paths,pass,mid,route}
}
