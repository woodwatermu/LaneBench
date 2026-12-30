// Shared paint and modelling tools for the two orthographic games. Each
// articulated part is a single indexed mesh, independent of its paint colours.
import * as T from '../vendor/three.module.min.js'

export const ink=0x1a0a32, gold=0xffcc08, ivory=0xfffcf2
const teams={
  blue:{deep:0x2546bf,mid:0x2375fb,light:0x55aeff,core:0xaffffb,css:'#14e6f1',bar:'#2479fc'},
  red:{deep:0xbe253e,mid:0xfc4855,light:0xff7779,core:0xffebcc,css:'#ff168c',bar:'#ff4051'}
}
export const team=side=>teams[side]
export function group(parent,x=0,y=0,z=0){
  const g=new T.Group()
  g.position.set(x,y,z)
  parent?.add(g)
  return g
}

// Paint in display space. Broad, cool shadow and warm cap stay consistent
// when switching cameras, resolutions and environments. No shadow-map pass.
export function paint(){
  return new T.ShaderMaterial({
    vertexColors:true,
    uniforms:{flash:{value:0}},
    vertexShader:[
      '#include <colorspace_pars_fragment>',
      'varying vec3 swatch, N;',
      'void main(){',
      '  swatch=sRGBTransferOETF(vec4(color,1.)).rgb;',
      '  N=normalMatrix*normal;',
      '  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);',
      '}'
    ].join('\n'),
    fragmentShader:[
      'varying vec3 swatch, N;',
      'uniform float flash;',
      'void main(){',
      '  vec3 n=normalize(N);',
      '  float d=dot(n,vec3(-.38,.77,.51));',
      '  float light=.43*smoothstep(-.55,.62,d)+.57*smoothstep(.05,.29,d);',
      '  vec3 dark=swatch*vec3(.71,.60,.77)+vec3(.069,.014,.082);',
      '  vec3 col=mix(dark,swatch,light);',
      '  float rim=smoothstep(.64,.98,d)*.14+smoothstep(.815,.94,n.y)*.085;',
      '  col+=rim*vec3(1.,.91,.77)*(.25+.75*swatch);',
      '  gl_FragColor=vec4(mix(col,vec3(1.,.97,.82),flash),1.);',
      '}'
    ].join('\n')
  })
}
const bodyPaint=paint()
const flat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
const edges=new Map()
function contour(width){
  if(!edges.has(width))edges.set(width,new T.ShaderMaterial({
    side:T.BackSide,
    uniforms:{width:{value:width}},
    vertexShader:[
      'uniform float width;',
      'void main(){',
      '  vec4 v=modelViewMatrix*vec4(position,1.);',
      '  vec3 n=normalize(normalMatrix*normal);',
      '  float r=width*length(modelViewMatrix[0].xyz);',
      '  v.xy+=n.xy*r;',
      '  v.z-=r*1.45;',
      '  gl_Position=projectionMatrix*v;',
      '}'
    ].join('\n'),
    fragmentShader:'void main(){gl_FragColor=vec4(.104,.043,.20,1.);}'
  }))
  return edges.get(width)
}

const templates=new Map()
function geo(key,factory){
  if(!templates.has(key))templates.set(key,factory())
  return templates.get(key)
}
const cube=new T.BoxGeometry()
const up=new T.Vector3(0,1,0)
const v=new T.Vector3(),matrix=new T.Matrix4(),normal=new T.Matrix3(),pos=new T.Vector3(),size=new T.Vector3()
const q=new T.Quaternion(),euler=new T.Euler(),colour=new T.Color()

// Project the edge strips of a box onto an inscribed fillet. The bevel radius
// is in model units, so a wide tread and a small lens can share a corner size.
function bevelBox(w,h,d,r,steps){
  const n=2*steps+1,g=new T.BoxGeometry(1,1,1,n,n,n)
  const p=g.attributes.position,a=g.attributes.normal
  const half=[w/2,h/2,d/2],center=new T.Vector3()
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i)
    for(let j=0;j<3;j++){
      const k=v.getComponent(j),f=Math.round(Math.abs(k)*n-.5)/steps
      center.setComponent(j,Math.sign(k)*(half[j]-r))
      v.setComponent(j,Math.sign(k)*f)
    }
    v.normalize()
    a.setXYZ(i,v.x,v.y,v.z)
    v.multiplyScalar(r).add(center)
    p.setXYZ(i,v.x,v.y,v.z)
  }
  return g
}
export class Sculpt {
  constructor(){this.p=[];this.n=[];this.c=[];this.i=[]}
  add(g,c,x,y,z,w,h,d,rot=[0,0,0]){
    if(Array.isArray(rot))q.setFromEuler(euler.set(rot[0]||0,rot[1]||0,rot[2]||0))
    else q.copy(rot)
    matrix.compose(pos.set(x,y,z),q,size.set(w,h,d))
    normal.getNormalMatrix(matrix)
    colour.set(c)
    const p=g.attributes.position,n=g.attributes.normal,off=this.p.length/3
    for(let k=0;k<p.count;k++){
      v.fromBufferAttribute(p,k).applyMatrix4(matrix)
      this.p.push(v.x,v.y,v.z)
      v.fromBufferAttribute(n,k).applyNormalMatrix(normal)
      this.n.push(v.x,v.y,v.z)
      this.c.push(colour.r,colour.g,colour.b)
    }
    if(g.index)for(const index of g.index.array)this.i.push(off+index)
    else for(let k=0;k<p.count;k++)this.i.push(off+k)
    return this
  }
  box(c,x,y,z,w,h,d,r){return this.add(cube,c,x,y,z,w,h,d,r)}
  round(c,x,y,z,w,h,d,r,rot,steps=2){
    r=Math.min(r,Math.min(w,h,d)*.499)
    const g=geo('b'+[w,h,d,r,steps].join(':'),()=>bevelBox(w,h,d,r,steps))
    return this.add(g,c,x,y,z,1,1,1,rot)
  }
  cyl(c,x,y,z,rt,rb,h,count=16,r,depth=1){
    const ratio=+(rt/rb).toFixed(3)
    return this.add(geo('c'+count+':'+ratio,()=>new T.CylinderGeometry(ratio,1,1,count)),c,x,y,z,rb,h,rb*depth,r)
  }
  pod(c,x,y,z,r,h,rot,depth=1,n=20){
    const profile=[[0,-.5],[.82,-.5],[.95,-.45],[1,-.34],[1,.34],[.95,.45],[.82,.5],[0,.5]]
    return this.add(geo('p'+n,()=>new T.LatheGeometry(profile.map(([a,b])=>new T.Vector2(a,b)),n)),c,x,y,z,r,h,r*depth,rot)
  }
  orb(c,x,y,z,a,b=a,d=a,r,n=12){
    return this.add(geo('o'+n,()=>new T.SphereGeometry(1,n,Math.ceil(n*.63))),c,x,y,z,a,b,d,r)
  }
  ring(c,x,y,z,a,b,rx=Math.PI*.5,ry=0,rz=0,n=20){
    const ratio=+(b/a).toFixed(3)
    return this.add(geo('r'+n+':'+ratio,()=>new T.TorusGeometry(1,ratio,7,n)),c,x,y,z,a,a,a,[rx,ry,rz])
  }
  beam(c,a,b,r,t=r,count=12){
    const start=new T.Vector3(...a),end=new T.Vector3(...b),mid=start.clone().lerp(end,.5)
    const rot=new T.Quaternion().setFromUnitVectors(up,end.clone().sub(start).normalize())
    return this.cyl(c,mid.x,mid.y,mid.z,t,r,start.distanceTo(end),count,rot)
  }
  // Taper a swept lock of hair, leaf or feather along a curved spine.
  tuft(c,from,via,to,r,depth=1,n=9){
    const curve=new T.QuadraticBezierCurve3(...[from,via,to].map(p=>new T.Vector3(...p)))
    const six=6,off=this.p.length/3
    const axis=Math.abs(curve.getTangent(.5).z)>.85?up:new T.Vector3(0,0,1)
    colour.set(c)
    for(let j=0;j<=six;j++){
      const t=j/six,center=curve.getPoint(t),dir=curve.getTangent(t)
      const e=new T.Vector3().crossVectors(axis,dir).normalize(),f=new T.Vector3().crossVectors(dir,e)
      const radius=r*Math.sin(Math.PI*t)**.64*(1.26-.66*t)
      for(let k=0;k<n;k++){
        const a=k*Math.PI*2/n,cs=Math.cos(a),sn=Math.sin(a)
        v.copy(center).addScaledVector(e,radius*cs).addScaledVector(f,radius*sn*depth)
        this.p.push(v.x,v.y,v.z)
        v.copy(e).multiplyScalar(cs).addScaledVector(f,sn/depth).addScaledVector(dir,(t-.4)*1.4).normalize()
        this.n.push(v.x,v.y,v.z);this.c.push(colour.r,colour.g,colour.b)
        if(j===six)continue
        const left=off+j*n+k,right=off+j*n+(k+1)%n
        this.i.push(left,right,left+n,right,right+n,left+n)
      }
    }
    return this
  }
  bake(parent,material=bodyPaint,width=0){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.n,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
    g.setIndex(this.i)
    const out=new T.Mesh(g,material==='flat'?flat:material)
    if(width)out.add(new T.Mesh(g,contour(width)))
    parent.add(out)
    return out
  }
}

const disk=new T.CircleGeometry(1,32)
const shade=new T.MeshBasicMaterial({color:0x46113f,transparent:true,opacity:.49,depthWrite:false})
export function shadow(parent,r,zr=r){
  const s=new T.Mesh(disk,shade)
  s.rotation.x=-Math.PI*.5;s.scale.set(r,zr,1);s.position.y=.048
  parent.add(s)
  return s
}

// Both teams use the same class silhouettes. The mechanic's square lenses
// and the aviator's single visor are repeated on the artillery pilots.
export function pilot(parent,side,material=bodyPaint,role='warrior'){
  const blue=side==='blue',c=team(side),head=group(parent)
  const h=new Sculpt(),eyes=new Sculpt(),lids=group(head,0,-.06,.548)
  const skin=blue?0xffba8b:0xff8911,hair=blue?0x09ccc6:0xff6016
  const mage=role==='mage',ranger=role==='ranger'
  const leather=0x412245,lens=blue?0x528ce5:0x74549f
  h.orb(skin,0,-.037,.04,.613,.571,.557,undefined,20)
  if(blue){
    h.orb(hair,0,.068,-.148,.634,.601,.522,undefined,18)
    if(!mage&&!ranger){
      for(const k of [-1,1]){
        h.tuft(0x04acae,[0,.21,-.31],[k*.3,.32,-.88],[k*.36,-.2,-1.03],.28,.91)
        h.tuft(hair,[0,.32,-.19],[k*.37,.66,-.77],[k*.49,.46,-1.29],.29,1.13)
      }
      h.tuft(0x16dbca,[0,.4,-.15],[0,.942,-.5],[0,.824,-1.08],.276,1)
    }
    for(const k of [-1,1]){
      h.orb(skin,k*.594,-.188,.095,.106,.134,.135)
      h.tuft(hair,[k*.39,.408,.2],[k*.67,.08,.35],[k*.49,-.447,.325],.156,.83)
      if(!ranger)h.tuft(0x10e1c7,[k*.09,.444,.333],[k*.466,.373,.563],[k*.59,.052,.38],.17,.83)
      h.orb(0xff896d,k*.337,-.23,.472,.095,.039,.03,[0,k*.51,0])
    }
    if(!ranger)h.tuft(0x0bd9c5,[-.282,.471,.37],[-.088,.295,.668],[.237,.209,.608],.15,.96)
    h.orb(0x641736,0,-.293,.535,.139,.081,.035,[.2,0,-.11])
    h.orb(ivory,-.007,-.264,.568,.116,.038,.019,[0,0,-.13])
  }else{
    h.orb(0xffde4c,0,-.328,.209,.464,.265,.379)
    h.orb(leather,0,.212,-.055,.675,.478,.632)
    for(let i=-1;i<=1;i++){
      h.tuft(hair,[0,.07,-.37],[0,-.05+i*.117,-.96],[0,.2+i*.431,-1.075+i*.068],.203,1.2)
    }
    h.orb(0x621430,0,-.239,.631,.137,.075,.128)
    h.orb(0xffac11,0,-.288,.65,.139,.058,.131)
    h.orb(0xffd80a,0,-.159,.64,.167,.091,.173)
  }
  for(const k of [-1,1]){
    const x=k*(blue?.22:.235)
    eyes.orb(ivory,x,0,-.01,.163,.184,.072,[0,k*.41,0])
    eyes.orb(ink,x-k*.056,-.017,.055,.075,.112,.039,[0,k*.39,0])
    eyes.orb(ivory,x-k*.049-.014,.027,.089,.023)
    eyes.round(ink,x,.111,.076,.385,.083,.066,.026,[0,k*.302,k*.364])
  }
  if(mage){
    const fabric=blue?0x693be2:0xb53089
    h.pod(fabric,0,.37,-.014,.933,.159,[.05,0,-.06],.888,26)
    h.cyl(fabric,-.104,.753,-.066,.207,.591,.68,21,[-.172,0,.241])
    h.orb(fabric,-.281,1.04,-.202,.229,.194,.241)
    h.tuft(fabric,[-.179,.972,-.127],[-.32,1.372,-.342],[-.7,1.03,-.41],.195)
    h.orb(gold,-.693,1.017,-.389,.138)
    h.cyl(c.mid,-.025,.537,-.01,.557,.636,.207,20,[-.055,0,.067])
    h.round(gold,0,.536,.633,.312,.312,.087,.046,[-.23,0,.785])
    h.round(c.core,0,.536,.684,.156,.156,.046,.022,[-.23,0,.785])
  }else if(ranger){
    h.orb(c.mid,0,.16,-.093,.754,.688,.718)
    h.pod(c.deep,0,.342,.021,.758,.17,[-.12,0,0],1.03)
    h.round(gold,0,.346,.795,.198,.198,.056,.033,[-.12,0,.785])
    for(const k of [-1,1]){
      h.tuft(k===1?0xffef5c:0xffca08,[k*.41,.278,-.068],[k*.77,.509,-.253],[k*.705,1.051,-.514],.176,.61)
      h.tuft(c.light,[k*.405,.276,-.142],[k*.698,.353,-.602],[k*.82,.684,-.913],.158,.7)
    }
  }else if(blue){
    h.pod(0xffb314,0,.302,-.079,.698,.221,[.03,0,0],1.012)
    h.round(leather,0,.419,.568,.288,.122,.124,.058,[-.36,0,0])
    for(const k of [-1,1]){
      const r=[-.42,k*.29,k*.07]
      h.round(leather,k*.308,.442,.458,.543,.4,.238,.094,r)
      h.round(lens,k*.333,.467,.564,.369,.255,.076,.044,r)
      h.round(0xb3f6ff,k*.335-.042,.486,.601,.108,.242,.027,.011,[-.42,k*.29,-.48])
    }
  }else{
    h.round(leather,0,.355,.394,1.288,.493,.507,.213,[-.31,0,0],3)
    h.round(lens,0,.382,.49,1.143,.35,.377,.157,[-.31,0,0],3)
    for(const k of [-1,1])h.round(0xcebaff,k*.312,.405,.681,.148,.305,.026,.012,[-.31,k*.11,-.51])
  }
  h.bake(head,material,.037)
  eyes.bake(lids,material)
  return {head,lids}
}

// Axis points out of the muzzle along +X. Keep a real dark bore when the
// gun is viewed from above or straight on.
export function cannon(s,x,y,z,r,len,side='blue'){
  const tube=side==='blue'?0x9785bf:0xd6354d,cap=side==='blue'?0xb9a7df:0xff5863
  const axis=[0,0,-Math.PI/2]
  s.pod(0x392347,x,y,z,r*1.02,len*.3,axis)
  s.cyl(tube,x+len*.46,y,z,r*1.03,r*.94,len*.86,24,axis)
  s.pod(cap,x+len*.876,y,z,r*1.111,len*.312,axis,1,26)
  s.cyl(0x54345a,x+len*1.032,y,z,r*.824,r*.824,len*.041,22,axis)
  s.cyl(ink,x+len*1.056,y,z,r*.685,r*.685,len*.019,22,axis)
  return s
}
