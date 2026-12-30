import * as T from '/vendor/three.module.min.js'
import {Sculpt} from '/src/sculpt.js'
import {layer,random,clamp} from './engine.js'
import {biomes,sections} from './scenery.js'

// Each physical x column carries one continuous profile. All colour stops
// and bevels contract with its thickness, including a partially mined ceiling.
function strip(){
  const p=[],rgb=[],indices=[]
  function row(x,points,join){
    const offset=p.length/3,n=points.length
    for(let i=0;i<n;i++){
      const [y,z,color]=points[i]
      p.push(x,-y,z)
      rgb.push(color.r,color.g,color.b)
      if(join&&i>0){
        const u=offset+i,l=u-n
        indices.push(l-1,l,u-1,l,u,u-1)
      }
    }
  }
  function bake(root,material){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    g.setIndex(indices)
    root.add(new T.Mesh(g,material))
  }
  return {row,bake}
}
export function materials(){
  const common={vertexColors:true,side:T.DoubleSide}
  return {wall:new T.MeshBasicMaterial(common),rim:new T.MeshBasicMaterial(common)}
}

function sprout(s,x,top,rng,colors){
  for(let i=-1;i<=1;i++){
    const size=rng()*5.3+5.7
    s.orb(i?colors[1]:colors[0],x+i*5,-top+2.9,-12,4.357,size,4.78,[0,0,-i*.522],8)
  }
}

export function terrain3d(state,original,material){
  const root=new T.Group(),wall=strip(),rim=strip(),decor=new Sculpt()
  const colors=biomes[state.map]
  const turf=colors.turf.map(c=>new T.Color(c)),rock=colors.rock.map(c=>new T.Color(c))
  const exposed=[new T.Color(0xffb052),new T.Color(0xff7446),rock[2]]
  const shadow=rock[3].clone().multiplyScalar(.705)
  for(let k=0;k<3;k++){
    const slab=layer(state,k),old=layer(original,k),y=slab.ground,f=slab.floor
    for(const [lo,hi] of sections(slab)){
      for(let x=lo;x<=hi;x++){
        const top=y[x],toe=f[x],thickness=toe-top,span=Math.min(1,thickness/46)
        // Bind the pattern to world space. New breaks never re-seed a ledge.
        const u=x+k*121+6.6*Math.sin(x/37),index=Math.floor(u/78)
        const groove=Math.min(u%78,78-u%78,x-lo,hi-x)
        const bevel=clamp(groove/8.5,0,1)
        const lip=Math.pow(Math.max(0,Math.cos(x*.179+Math.sin(x/19))),.596)
        const z=(28+4*Math.sin(index*2.318)+8*bevel)*span
        const rear=-31*span
        const scar=Math.abs(top-old.ground[x])>4
        const [cap,side,underside]=scar?exposed:turf
        const grass=(scar?8:13.88+8.01*lip)*span
        const edge=top+grass
        const anchor=clamp(Math.round(x+39-u%78),lo,hi)
        const lift=5*(1-bevel)+Math.cos(index*3)*3.414
        const height=clamp((old.floor[anchor]-old.ground[anchor]-21)*.873,20,103)
        const end=old.ground[anchor]+height+11-lift
        const base=clamp(end-edge,(toe-edge)*.292,Math.max(0,toe-edge-3*span))
        const shadeEdge=Math.pow(1-bevel,2)
        const color=rock[1].clone().lerp(rock[3],.65*shadeEdge+.106*(index%3))
        const shade=rock[2].clone().lerp(rock[3],.86*shadeEdge)
        const below=rock[3].clone().lerp(shadow,.203*(index%3))
        const gleam=color.clone().lerp(rock[0],u%78<7?.365:.767)
        const ledge=clamp(old.ground[anchor]+height*.559+12-lift-edge,base*.27,base*.7)
        rim.row(x,[
          [top+span,rear,side],[top,-11*span,cap],[top,0,cap],
          [top+span,z-3*span,cap],[top+3.86*span,z+2*span,side],
          [edge-5.3*span,z+3*span,side],[edge-3.7*span,z+2*span,underside],
          [edge,z,underside],[edge+1.5*span,z-4*span,rock[3]]
        ],x!==lo)
        wall.row(x,[
          [edge+1.5*span,z-4*span,rock[3]],
          [edge+base*.086,z,gleam],
          [edge+base*.207,z,color],
          [edge+ledge,z,color],
          [edge+ledge+base*.057,z-2*span,shade],
          [edge+base*.895,z-3*span,shade],
          [edge+base,z-9*span,below],
          [toe-2*span,z-15*span,below],
          [toe,0,shadow],[toe,rear,shadow],[top+span,rear,below]
        ],x!==lo)
        if(x%39===0&&x-lo>11&&hi-x>11&&!scar&&thickness>22&&Math.abs(y[x+7]-y[x-7])<7){
          const rng=random(x*1987+k*641+state.seed*5)
          if(rng()<.396)sprout(decor,x,top,rng,colors.turf)
        }
      }
      for(const x of [lo,hi]){
        const span=Math.min(1,(f[x]-y[x])/46)
        wall.row(x,[[y[x],-31*span,rock[2]],[y[x],25*span,rock[2]]],false)
        wall.row(x,[[f[x],-31*span,shadow],[f[x],17*span,shadow]],true)
      }
    }
  }
  wall.bake(root,material.wall)
  rim.bake(root,material.rim)
  if(decor.p.length)decor.bake(root)
  return root
}
