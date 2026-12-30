import {rect,finishWorld} from './range.js'
import {rng} from './core.js'
export const ports={sol:'橘湾货轮',ice:'极夜补给舰',coral:'珊瑚灯塔'}
export function carrier(map,seed){
 const w=56,h=32,solid=[],raised=[],cover=[]
 const r=rng(seed+523)
 const flag=(x,z,width,depth,height,kind,color,base=0)=>{
   const u=rect(x,z,width,depth,height,kind,color,base)
   u.id=solid.length;solid.push(u)
   if(height>1.7&&width<12&&depth<12)for(const dir of [-1,1]){
     cover.push({x:x+dir*(width/2+1),z},{x,z:z+dir*(depth/2+1)})
   }
   return u
 }
 const height=2.53
 const high=(x,z,a,b,ramp=0,axis='x')=>{
   const q=rect(x,z,a,b,height,'raised')
   raised.push({...q,ramp,axis})
   if(!ramp)flag(x,z,a,b,height,'bridge',0)
 }
 // A high side deck with two walkable ramps, plus a lower sheltered flank.
 high(28,5.5,14,7)
 high(17,5.5,8,7,1)
 high(39,5.5,8,7,-1)
 flag(28,5.5,3.25,1.55,1.16,'case',2,height)
 flag(29,8.48,3,1,1.14,'case',1,height)
 for(const sign of [1,-1]){
   const a=x=>sign===1?x:w-x,b=z=>sign===1?z:h-z
   flag(a(1.3),16,2.6,9,5.6,'bridgehouse',0)
   flag(a(3),27.6,3,4.6,3,'cargo',sign>0?0:1)
   flag(a(6.2),7.1,4.6,2.1,2.55,'cargo',sign>0?3:1)
   flag(a(8.25),16,2.6,5.7,2.85,'cargo',sign>0?0:1)
   flag(a(8.1),16,2.52,5.54,2.65,'cargo',2,2.85)
   flag(a(12.4),3.4,1.2,1.6,1.3,'case',0)
   flag(a(13.5),12.1,4.6,2.4,2.73,'cargo',3)
   flag(a(14.3),22.3,2.6,5.65,2.72,'cargo',sign>0?4:3)
   if(map==='ice')flag(a(16),29.7,6.5,2.53,2.6,'cargo',1)
   else flag(a(18.6),28.7,4.5,2.7,2.73,'cargo',0)
   flag(a(18),16.8,1.59,1.57,1.39,'case',2)
   flag(a(21.3),12.45,2.56,6.64,2.67,'cargo',sign>0?1:0)
   if(map!=='coral')flag(a(22),21.64,5.8,2.7,2.73,'cargo',sign>0?0:1)
   else flag(a(21),22.1,2.6,6.1,2.69,'cargo',sign>0?2:4)
   flag(a(22.5),4,2.04,1.94,2.3,'case',3,height)
   flag(a(9.5),25.3,2.4,1.66,1.24,'case',2)
   if(r()>.5)flag(a(25.3),2.83,1.8,1.6,1.36,'case',2,height)
   flag(a(18.3),1,1.44,1.25,4.9,'crane',2)
   flag(a(24),30.8,1.29,1.23,6.72,'crane',2)
 }
 if(map==='sol'){
  flag(28,13,5.8,2.13,2.72,'cargo',2)
  flag(28,24.1,3.85,2.3,1.39,'case',0)
  flag(27,29.7,1.8,1.74,2.45,'case',1)
 }else if(map==='ice'){
  flag(28,14.3,3.2,4.31,2.69,'cargo',4)
  flag(28,27,2.23,6.31,2.69,'cargo',3)
  flag(28,27,2.21,6.31,2.68,'cargo',0,2.69)
 }else{
  flag(28,11.3,4.42,2.94,1.25,'case',3)
  high(28,26,5,9);high(28,18.5,5,6,1,'z')
  flag(28,27.2,2,2,1.5,'case',2,height)
 }
 for(const e of [-1,1])flag(28+e*2.2,18.4,1.41,1.53,1.05,'case',1)
 const world=finishWorld({map,seed,w,h,solid,raised,cover,
   spawn:[{x:4.55,z:16},{x:w-4.55,z:16}],
   objective:{x:28,z:18.6,r:3.45},
   routes:{high:[{x:11,z:5.5},{x:19,z:5.7},{x:25,z:6.35},{x:32.5,z:6.8},{x:40,z:5.7},{x:44.5,z:5.6}],
     mid:[{x:6.6,z:19.8},{x:12.25,z:16.88},{x:16.94,z:18.6},{x:24,z:17.65},{x:28,z:18.82}],
     low:[{x:10,z:23.66},{x:12.5,z:26.45},{x:19,z:25.41},...(map==='coral'?[{x:20,z:26.16},{x:23.72,z:26.16},{x:23.87,z:16.56},{x:28,z:16.75}]:[{x:25,z:25.65},{x:29,z:25.58}])]}
 },.8)
 return world
}
