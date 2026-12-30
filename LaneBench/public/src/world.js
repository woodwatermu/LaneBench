import * as T from '../vendor/three.module.min.js'
import {Sculpt,group,team,shadow,flare} from './sculpt.js'

export function buildWorld(scene,renderer){
  const root=group(scene)
  const texture=new T.TextureLoader().load('./art/arena.webp')
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
  texture.wrapS=texture.wrapT=T.MirroredRepeatWrapping
  texture.repeat.set(2,2.4);texture.offset.set(-.5,-.72)
  const plane=new T.Mesh(new T.PlaneGeometry(94,52),new T.MeshLambertMaterial({map:texture,color:0xe2ede1,emissiveMap:texture,emissive:0x5a6670}))
  plane.rotation.x=-Math.PI/2;plane.receiveShadow=true
  root.add(plane)
  let seed=5493
  const rand=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296}
  const choose=a=>a[Math.floor(rand()*a.length)]
  const stone=new Sculpt(),leaves=new Sculpt(),trim=new Sculpt(),lit=new Sculpt()
  const rocks=[0x485e5e,0x425664,0x627a7f,0x4a6867,0x617d77]
  const grass=[0x50843d,0x688c3c,0x275940,0x498343,0x9ab539,0x82ba49]
  const white=0xb7c4ab,dark=0x435a55,gold=0xc59d52
  function shrub(x,y,z,scale,palette,count){
    for(let i=0;i<count;i++){
      const a=i*2.4+rand()*.5,r=scale*Math.sqrt(rand()),cs=Math.cos(a),sn=Math.sin(a)
      const h=scale*(.67+rand()*.45)-r*.5
      const mid=[x+cs*r*.44,y+h*.62,z+sn*r*.44]
      const top=[x+cs*r,y+h,z+sn*r],bottom=[x,y,z]
      const l=[mid[0]+sn*.13*scale,mid[1]-.025,mid[2]-cs*.13*scale]
      const right=[mid[0]-sn*.13*scale,mid[1]-.025,mid[2]+cs*.13*scale]
      const col=choose(palette)
      leaves.tri(col,bottom,mid,l).tri(col,bottom,right,mid).tri(col,top,l,mid).tri(col,top,mid,right)
    }
  }
  function tree(x,z,h){
    const y=h*.65,tone=rand()
    const palette=tone<.11?[0xb55d56,0xe08f62,0xa44853,0xf5b376]:
      tone<.45?[0x336d45,0x438243,0x739a3a,0x9bb745]:[0x215449,0x306453,0x498449,0x689a43]
    stone.beam(0x40352a,[x,0,z],[x+.24,y,z+.25],h*.104,h*.044)
    for(let i=0;i<7;i++){
      const a=i*2.39,r=h*.225*Math.sqrt(rand()),px=x+Math.cos(a)*r,pz=z+Math.sin(a)*r
      const py=y+h*.125-r*.32+rand()*.17
      stone.beam(0x473a2a,[x,h*.16,z],[px,py,pz],h*.058,h*.014)
      leaves.orb(palette[0],px,py-.22,pz,h*.23,h*.157,h*.22,[a,0,0],0)
      leaves.orb(choose(palette),px,py,pz,h*.222,h*.169,h*.23,[a,0,0],1)
      for(let k=0;k<6;k++){
        const tx=px+Math.sin(k)*h*.15,tz=pz+Math.cos(k)*h*.15
        leaves.orb(choose(palette),tx,py+h*.107,tz,h*.115,h*.076,h*.133,[.18,a+.22*k,-.15],0)
      }
    }
  }
  const fires=[]
  for(const k of [-1,1]){
    const c=team(k===-1?'blue':'red')
    const x=k*16.5
    stone.cyl(0x536369,x,.035,0,2.68,2.8,.07,24)
    stone.cyl(0x708689,x,.076,0,2.42,2.51,.075,24)
    trim.ring(gold,x,.108,0,2.43,.049)
    lit.ring(c.light,x,.128,0,2.23,.024,Math.PI/2,0,0,50)
    lit.ring(c.mid,x,.132,0,1.81,.043)
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      trim.box(gold,x+Math.cos(a)*1.99,.11,Math.sin(a)*1.99,.24,.073,.24,[0,-a+.785,0])
      trim.box(c.deep,x+Math.cos(a)*1.29,.111,Math.sin(a)*1.29,.85,.04,.104,[0,-a,0])
    }
    for(const k2 of [-1,1]){
      for(let i=0;i<=9;i++){
        const tx=k*(3.73+i*1.75),tz=5.35*k2
        if(rand()<.14&&i!==4)continue
        const ht=.32+rand()*.3
        stone.box(dark,tx,ht*.5,tz,1.71,ht,1.03)
        stone.box(0x819083,tx,ht+.061,tz,1.73,.147,1.04,[0,0,(rand()-.5)*.06])
        stone.box(0x54695b,tx,ht*.63,tz-.52*k2,1.42,.156,.074)
        trim.box(gold,tx,ht*.67,tz-.558*k2,.24,.13,.049)
        if(rand()>.35)shrub(tx+.61,ht+.056,tz,.28+rand()*.46,grass,12)
      }
      for(const base of [4.38,11.64,17.8]){
        const tx=base*k,tz=5.44*k2
        stone.box(0x344c50,tx,.57,tz,1.08,1.14,1.15)
        stone.box(0x77887a,tx,.2,tz,1.27,.32,1.33)
        stone.box(0x627567,tx,1.21,tz,1.18,.23,1.2)
        trim.box(0xb49259,tx,1.09,tz,1.2,.08,1.21)
        stone.box(white,tx,1.38,tz,1.23,.16,1.27)
        if(base!==11.64){
          trim.cyl(0x473f35,tx,1.57,tz,.52,.34,.29,8)
          trim.cyl(gold,tx,1.685,tz,.546,.49,.069,8)
          lit.orb(0xffcb53,tx,1.895,tz,.236,.43,.23,[-.4,.2,.12],0)
          lit.orb(0xffee87,tx,1.823,tz,.247,.23,.269,[],0)
          const glow=flare(root,0xff962e,tx,2,tz,2.9,.75)
          fires.push({glow,size:2.45})
        }else{
          trim.cyl(brass,tx,2.77,tz,.043,.084,2.75)
          trim.orb(gold,tx,4.15,tz,.121,.266,.121,[],0)
          trim.beam(gold,[tx,3.87,tz],[tx+1.31*k,3.87,tz],.037)
          const p=(i,j)=>[tx+k*(.11+i/7+Math.sin(j)*.071),3.85-j*.71,tz+Math.sin(i*.82+j*.1)*.094]
          for(let i=0;i<7;i++){
            const tone=i===0||i===6?gold:i%3===0?c.deep:c.mid
            trim.tri(tone,p(i,0),p(i,2),p(i+1,2)).tri(tone,p(i,0),p(i+1,2),p(i+1,0))
            trim.tri(tone,p(i,2),p(i+1,2),[tx+.755*k,1.9,tz])
          }
          trim.box(0xffeaab,tx+.67*k,3.1,tz,.34,.34,.19,[0,0,.785])
        }
        shrub(tx+.33,0,tz-.71*k2,.55,grass,18)
      }
    }
  }
  for(const side of [-1,1]){
    for(let i=0;i<98;i++){
      const x=(rand()-.5)*48,z=side*(5.03+rand()*6.05)
      if(Math.abs(x)<(Math.abs(z)-4.7)*.37+1.54)continue
      const r=.46+rand()*1.14
      stone.orb(choose(rocks),x,.1,z,r,.3+r*.67,r*.86,[rand()*.4,rand()*2.4,rand()*.14],0)
      shrub(x-.26,.46,z+.128*r,.48+rand(),grass,14)
    }
    for(let i=0;i<127;i++){
      const x=rand()*44-22,z=(4.46+rand()*.71)*side
      if(Math.abs(x)<2.35)continue
      shrub(x,.013,z,.14+rand()*.48,grass,8)
      if(i%2===0){
        const col=choose([0xffdf69,0xeeb0ea,0x8eafff,0xf68caf,0xfdf9fe])
        for(let j=0;j<6;j++){
          leaves.orb(col,x+(rand()-.5)*.54,.17+rand()*.29,z+rand()*.31,.061,.063,.07,[],0)
        }
      }
    }
    for(let i=-7;i<=7;i++){
      if(!i)continue
      const x=i*3.04+rand()*1.5,z=(8.52+rand()*3.3)*side
      if(Math.abs(x)>4.1)tree(x,z,2.8+rand()*2.86)
      if(Math.abs(x)>3.1)tree(x+1.86,z+side*4,4+rand()*3.25)
    }
    for(let i=0;i<33;i++){
      const x=(rand()-.5)*4.6,z=side*(5.65+rand()*8.6)
      lit.box(choose([0x71b6ad,0x87cac8,0xe0fff7]),x,.044,z,.018,.016,.07+rand()*.33,[0,rand()-.5,0])
    }
  }
  stone.bake(root,'matte')
  trim.bake(root)
  leaves.bake(root,'matte')
  lit.bake(root,'glow',false)
  // Drifting motes, kept close to the riverbank.
  const specks=new Float32Array(120*3),points=[]
  for(let i=0;i<specks.length;i+=3){
    specks[i]=(rand()-.5)*39;specks[i+1]=rand()*2.44;specks[i+2]=(rand()>.5?1:-1)*(3.9+rand()*5.6)
    points.push(specks[i],specks[i+1],specks[i+2])
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(specks,3))
  root.add(new T.Points(geo,new T.PointsMaterial({color:0xffea7e,transparent:true,opacity:.82,size:2.2,sizeAttenuation:false})))
  return time=>{
    for(let i=0;i<specks.length;i+=3){
      specks[i]=points[i]+.58*Math.sin(time*.5+i)
      specks[i+1]=points[i+1]+.44*Math.cos(time*.74+i)
    }
    geo.attributes.position.needsUpdate=true
    fires.forEach(({glow,size},i)=>{glow.scale.setScalar(size+.25*Math.sin(time*6.7+i)+.12*Math.sin(time*11+i))})
  }
}
const brass=0x7f5b31
