import * as T from '../vendor/three.module.min.js'
import {Sculpt,group,team,ivory} from './sculpt.js'
import {LANE,forward,SIDES} from './rules.js'

const pi=Math.PI
const sand=0xff9968,shade=0xad4560
const point=(x,z)=>new T.Vector2(x,z)

// A single continuous sand lane. Pools, shrubs and bricks stay outside the
// referee's rectangle. Only the two real sanctuaries are marked on the floor.
function pool(root,x,z,angle,scale){
  const patch=group(root,x,0,z)
  patch.rotation.y=angle
  patch.scale.set(scale,1,scale)
  const corners=[[-3,-1.9],[2.33,-1.9],[2.33,-.48],[3.07,-.48],[3.07,1.88],[-1.91,1.88],[-1.91,.71],[-3,.71]]
  for(const [size,y,shift,color] of [[1.07,.008,0,0xffc183],[1,.012,0,0xd66b48],[.972,.016,.165,0x70fbea],[.955,.02,.232,0x05c6c8]]){
    const path=new T.Shape()
    for(let i=0;i<corners.length;i++){
      const p=point(...corners[i]),prev=point(...corners[(i+corners.length-1)%corners.length]),next=point(...corners[(i+1)%corners.length])
      const a=p.clone().lerp(prev,Math.min(.65/p.distanceTo(prev),.5))
      const b=p.clone().lerp(next,Math.min(.65/p.distanceTo(next),.5))
      if(i===0)path.moveTo(a.x,a.y)
      else path.lineTo(a.x,a.y)
      path.quadraticCurveTo(p.x,p.y,b.x,b.y)
    }
    path.closePath()
    const face=new T.Mesh(new T.ShapeGeometry(path,6),new T.MeshBasicMaterial({color,side:T.DoubleSide}))
    face.rotation.x=pi/2
    face.position.set(0,y,shift);face.scale.setScalar(size)
    patch.add(face)
  }
  const glints=new Sculpt()
  for(const [dx,dz,w] of [[-2.1,-.74,.68],[-1.3,-.31,1.04],[.332,.73,.941],[1.58,.228,.85],[2.13,1.09,.514]]){
    glints.round(0x54e8df,dx,0,dz,w,.169,.211,.083)
  }
  return glints.bake(patch,'flat')
}

function masonry(s,base,x,z,count,edge,rng){
  for(let i=0;i<count;i++){
    const bx=x+(i-(count-1)/2)*1.34,bz=z+Math.sin(i*1.5)*.107
    const h=edge*(.616+.513*rng())
    base.round(shade,bx+.063,-.158,bz+.18,1.526,.447,1.603,.214)
    s.round(0xcb313f,bx,.241,bz,1.37,.492,1.37,.155)
    s.round(i%2?0xeb4245:0xec474b,bx,h/2+.208,bz,1.358,h,1.36,.154)
    s.round(0xff7d2e,bx,h+.166,bz,1.369,.183,1.375,.09)
    s.round(0xffb653,bx,h+.309,bz,1.396,.287,1.39,.134)
  }
}

function thicket(s,base,x,z,cols,rows,h,rng){
  base.round(shade,x+.046,-.221,z+.202,cols*.507+.26,.556,rows*.457+.275,.27)
  s.round(0x649914,x,.214,z,cols*.5,.522,rows*.448,.206)
  for(let j=0;j<rows;j++){
    for(let i=0;i<cols;i++){
      const bx=x+(i-(cols-1)/2)*.492+.101*rng(),bz=z+(j-(rows-1)/2)*.456
      const tilt=(i/(cols-1)-.5)*.457+.26*(rng()-.42)
      const top=h*(.81+.291*rng()),r=.303+.101*rng()
      const color=[0x9ed704,0xbaef07,0xa9e101,0x9ed606][Math.floor(rng()*4)]
      s.orb(color,bx+tilt*.49,top*.431,bz,r*.842,top*.595,r*.826,[-.14,0,-tilt*.78],9)
    }
  }
}

function rock(s,base,x,z,r,angle){
  base.cyl(shade,x+.101*r,.032,z+.127*r,r*1.1,r*1.1,.028,10,undefined,.891)
  s.round(0x986081,x,r*.329,z,1.874*r,1.063*r,1.67*r,r*.45,[.131,angle,-.126],1)
  s.round(0xb27595,x-.059*r,r*.674,z,1.516*r,.714*r,1.397*r,r*.329,[.125,angle,.067],1)
}
function cactus(s,base,x,z,r){
  base.cyl(shade,x+.105*r,.036,z+.124*r,.74*r,.74*r,.02,16)
  for(let j=0;j<8;j++){
    const a=j*pi/4
    s.orb(j%2?0x7cb307:0x98c811,x+.438*r*Math.sin(a),.788*r,z+.438*r*Math.cos(a),r*.278,r*.821,r*.287,undefined,9)
    if(j%3===0)s.orb(0xeaf336,x+.707*r*Math.sin(a),.918*r,z+.707*r*Math.cos(a),.09*r,undefined,undefined,undefined,8)
  }
  for(let i=0;i<5;i++){
    const a=i*pi*2/5
    s.orb(0xff3478,x+.259*r*Math.sin(a),1.586*r,z+.259*r*Math.cos(a),r*.217,r*.144,r*.229,undefined,9)
  }
  s.orb(0xffda16,x,1.681*r,z,.215*r,.146*r,.212*r,undefined,10)
}

export function buildWorld(scene){
  const root=group(scene),base=new Sculpt()
  let seed=94814
  const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const sandPlane=new T.Mesh(new T.PlaneGeometry(180,180),new T.MeshBasicMaterial({color:sand}))
  sandPlane.rotation.x=-pi/2
  root.add(sandPlane)
  const ripples=[]
  for(const side of SIDES){
    const d=forward(side),rear=d===1,p=team(side)
    const X=-d*LANE.fountain
    base.cyl(0xffc686,X,.008,0,LANE.sanctuary,LANE.sanctuary,.013,48)
    base.cyl(p.mid,X,.013,0,2.391,2.391,.011,48)
    base.cyl(p.light,X,.021,0,2.257,2.257,.009,48)
    base.box(ivory,X,.03,0,.331,.006,1.334)
    base.box(ivory,X,.03,0,1.333,.006,.331)
    // Rotate the two banks half a turn so both teams get the same landmarks.
    const bank=group(root)
    if(!rear)bank.rotation.y=pi
    const items=new Sculpt(),foot=new Sculpt()
    ripples.push(pool(bank,7.046,-6.978,0,1.138),pool(bank,-16.57,-7.493,pi,1.191))
    masonry(items,foot,-2.552,-5.583,2,1.307,rng)
    masonry(items,foot,1.938,-5.622,3,1.24,rng)
    masonry(items,foot,14.36,-5.726,2,.984,rng)
    masonry(items,foot,20.97,-2.83,3,1.21,rng)
    thicket(items,foot,-6.755,-5.924,10,5,1.496,rng)
    thicket(items,foot,16.929,-6.182,5,4,1.336,rng)
    thicket(items,foot,-13.207,-6.388,3,5,1.341,rng)
    cactus(items,foot,-10.23,-5.612,1.038)
    cactus(items,foot,11.436,-5.712,1.181)
    cactus(items,foot,20.209,-.568,1.028)
    for(const [x,z,r] of [[-11.77,-6.624,1.091],[-11.465,-5.25,.462],[-1.682,-7.724,.739],[2.501,-7.333,.567],[12.334,-5.166,.428],[12.797,-6.826,1.096],[19.073,-6.336,.882],[20.162,1.201,.812],[21.412,.336,.624]]){
      rock(items,foot,x,z,r,rng()*.934)
    }
    // A second, quieter band fills the edges when zooming out or rotating.
    for(let i=-27;i<=27;i+=3){
      const z=-10.339-rng()*1.713
      if(i%4===0)thicket(items,foot,i,z,6,4,1.577,rng)
      else rock(items,foot,i,z,.877+.779*rng(),rng()*1.607)
    }
    for(let i=0;i<63;i++){
      const x=(rng()-.5)*46,z=-4.139-rng()*7.885,r=.066+rng()*.106
      foot.cyl(0xffb27b,x,.006,z,r,r,.009,8,undefined,.713)
    }
    items.bake(bank);foot.bake(bank,'flat')
    // Small, recessed pips mark the playable bank without filling the lane.
    for(let i=-18;i<=18;i++){
      base.cyl(0xf48960,i,.009,LANE.z*d,.086,.086,.013,8,undefined,.56)
    }
  }
  base.bake(root,'flat')
  return time=>{
    ripples.forEach((item,i)=>{item.position.x=.093*Math.sin(time*1.422+i*2);item.position.z=.056*Math.sin(time*2.1+i)})
  }
}
