// Low-poly geometry for the three field games. Bake only the static parts
// of a joint, retaining the source indices instead of duplicating vertices.
import * as T from '/vendor/three.module.min.js'
export function group(parent,x=0,y=0,z=0){
 const g=new T.Group()
 g.position.set(x,y,z)
 parent?.add(g)
 return g
}

// Work in display space for the paint ramps. Three still owns the shadow
// atlas, fog, instancing and the final display conversion for all cameras.
function enamel(character){
 const material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 material.defines={FIGURE:character?1:0}
 material.onBeforeCompile=shader=>{
   shader.fragmentShader=shader.fragmentShader
    .replace('#include <shadowmap_pars_fragment>','#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>')
    .replace('#include <opaque_fragment>',`
    vec3 local=sRGBTransferOETF(vec4(diffuseColor.rgb,1.)).rgb;
    vec3 direction=normalize(vec3(-.43,.79,.5));
    // World lighting on the terrain stays put when the player turns.
    // A small camera key lifts the near side of figures and weapons.
    vec3 n=normal;
    vec3 lamp=mat3(viewMatrix)*direction;
    #if FIGURE == 1
      lamp=normalize(.20*lamp+vec3(-.36,.68,.49));
    #endif
    float key=dot(lamp,n);
    float f=.47*smoothstep(-.47,.65,key)+.53*smoothstep(-.02,.35,key);
    vec3 shade=local*vec3(.735,.585,.785)+vec3(.073,.019,.094);
    vec3 bright=mix(shade,local,f);
    bright+=vec3(1.,.91,.74)*(.39+.61*local)*(.14*smoothstep(.63,.995,key)+.055*smoothstep(.84,1.,n.y));
    float occlusion=1.-getShadowMask();
    vec3 painted=mix(bright,bright*vec3(.73,.59,.82)+vec3(.059,.013,.055),occlusion*.8);
    outgoingLight=sRGBTransferEOTF(vec4(painted,1.)).rgb;
    #include <opaque_fragment>`)
 }
 return material
}
const paints={
 matte:enamel(false),
 glow:new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),
 lit:enamel(true)
}
// The silhouette expands along the projected normal, with a cap on its
// apparent width. Small props and distant scenery use a single pass.
const rims=new Map()
function keyline(width){
 if(!rims.has(width))rims.set(width,new T.ShaderMaterial({
   side:T.BackSide,uniforms:{width:{value:width}},
   vertexShader:`
     uniform float width;
     void main(){
       vec4 v=modelViewMatrix*vec4(position,1.);
       vec3 n=normalize(normalMatrix*normal);
       float r=width*length(modelViewMatrix[0].xyz);
       float extent=projectionMatrix[2].w==0.?1.:-v.z;
       r=min(r,extent*.008/projectionMatrix[1].y);
       v.xy+=n.xy*r;
       v.z-=r*1.22;
       gl_Position=projectionMatrix*v;
     }`,
   fragmentShader:'void main(){gl_FragColor=vec4(.108,.044,.214,1.);}'
 }))
 return rims.get(width)
}
const cache=new Map(),cube=new T.BoxGeometry(1,1,1)
const primitive=(id,create)=>{
 if(!cache.has(id))cache.set(id,create())
 return cache.get(id)
}
const transform=new T.Matrix4(),normal=new T.Matrix3(),rotation=new T.Euler()
const pivot=new T.Vector3(),scale=new T.Vector3(),q=new T.Quaternion(),up=new T.Vector3(0,1,0)
const vec=new T.Vector3(),color=new T.Color(),face=new T.Triangle()
// Build the six faces and the rounded bands from a shared unit cube.
// Only the band topology is cached; scenery dimensions can vary by seed.
function fillet(w,h,d,r,bands){
 const seg=bands*2+1
 const g=primitive('fillet'+bands,()=>{
   const shape=new T.BoxGeometry(1,1,1,seg,seg,seg)
   const {position:p,normal:n}=shape.attributes,signs=[]
   const edge=v=>Math.sign(v)*Math.max(0,Math.abs(v)*seg-.500001)
   for(let i=0;i<p.count;i++){
     vec.fromBufferAttribute(p,i)
     signs.push(Math.sign(vec.x),Math.sign(vec.y),Math.sign(vec.z))
     vec.set(edge(vec.x),edge(vec.y),edge(vec.z)).normalize()
     n.setXYZ(i,vec.x,vec.y,vec.z)
   }
   shape.userData.signs=signs
   return shape
 })
 const {position:p,normal:n}=g.attributes,s=g.userData.signs
 for(let i=0,j=0;i<p.count;i++,j+=3){
   p.setXYZ(i,s[j]*(w*.5-r)+r*n.getX(i),s[j+1]*(h*.5-r)+r*n.getY(i),s[j+2]*(d*.5-r)+r*n.getZ(i))
 }
 return g
}
export class Sculpt{
 constructor(){
   this.p=[]
   this.normals=[]
   this.colors=[]
   this.indices=[]
 }
 add(shape,tint,x,y,z,w,h,d,turn=[]){
   const {position,normal:axis}=shape.attributes
   const offset=this.p.length/3
   const pose=Array.isArray(turn)?q.setFromEuler(rotation.set(turn[0]||0,turn[1]||0,turn[2]||0)):turn
   transform.compose(pivot.set(x,y,z),pose,scale.set(w,h,d))
   normal.getNormalMatrix(transform)
   color.set(tint)
   for(let i=0;i<position.count;i++){
     vec.fromBufferAttribute(position,i).applyMatrix4(transform)
     this.p.push(vec.x,vec.y,vec.z)
     vec.fromBufferAttribute(axis,i).applyNormalMatrix(normal)
     this.normals.push(vec.x,vec.y,vec.z)
     this.colors.push(color.r,color.g,color.b)
   }
   if(shape.index)for(const key of shape.index.array)this.indices.push(offset+key)
   else for(let i=0;i<position.count;i++)this.indices.push(offset+i)
   return this
 }
 tri(tint,a,b,c){
   const start=this.p.length/3
   face.a.fromArray(a);face.b.fromArray(b);face.c.fromArray(c)
   face.getNormal(vec);color.set(tint)
   this.p.push(...a,...b,...c)
   this.indices.push(start,start+1,start+2)
   for(let j=0;j<3;j++){
     this.normals.push(vec.x,vec.y,vec.z)
     this.colors.push(color.r,color.g,color.b)
   }
   return this
 }
 box(tint,x,y,z,w,h,d,turn){
   return this.add(cube,tint,x,y,z,w,h,d,turn)
 }
 round(tint,x,y,z,w,h,d,r,turn,bands=1){
   r=Math.min(r,Math.min(w,h,d)*.499)
   if(!(r>0))return this.box(tint,x,y,z,w,h,d,turn)
   return this.add(fillet(w,h,d,r,bands),tint,x,y,z,1,1,1,turn)
 }
 pod(tint,x,y,z,r,h,turn,depth=1,n=12){
   const geometry=primitive('pod'+n,()=>{
     const line=[[0,-.5],[.78,-.5],[.94,-.448],[1,-.315],[1,.315],[.94,.448],[.78,.5],[0,.5]]
     return new T.LatheGeometry(line.map(([a,b])=>new T.Vector2(a,b)),n)
   })
   return this.add(geometry,tint,x,y,z,r,h,r*depth,turn)
 }
 cyl(tint,x,y,z,top,bottom,height,segments=10,turn,depth=1){
   const ratio=+(top/bottom).toFixed(3)
   const shape=primitive('c'+segments+'/'+ratio,()=>new T.CylinderGeometry(ratio,1,1,segments))
   return this.add(shape,tint,x,y,z,bottom,height,bottom*depth,turn)
 }
 orb(tint,x,y,z,w,h=w,d=w,turn,detail=1){
   const n=detail===0?7:detail===1?11:18
   const shape=primitive('o'+n,()=>new T.SphereGeometry(1,n,Math.ceil(n*.61)))
   return this.add(shape,tint,x,y,z,w,h,d,turn)
 }
 ring(tint,x,y,z,r,tube,rx=Math.PI*.5,ry=0,rz=0,count=20){
   const ratio=+(tube/r).toFixed(3)
   const shape=primitive('t'+count+'/'+ratio,()=>new T.TorusGeometry(1,ratio,5,count))
   return this.add(shape,tint,x,y,z,r,r,r,[rx,ry,rz])
 }
 beam(tint,start,end,r,t=r,n=7){
   const from=new T.Vector3(...start),to=new T.Vector3(...end)
   const length=to.distanceTo(from)
   const pose=q.setFromUnitVectors(up,to.sub(from).normalize())
   return this.cyl(tint,(start[0]+end[0])*.5,(start[1]+end[1])*.5,(start[2]+end[2])*.5,t,r,length,n,pose)
 }
 bake(parent,style='lit',shadow=true,outline=0){
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
   geo.setAttribute('normal',new T.Float32BufferAttribute(this.normals,3))
   geo.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
   geo.setIndex(this.indices)
   const mesh=new T.Mesh(geo,paints[style])
   mesh.castShadow=shadow&&style!=='glow'
   mesh.receiveShadow=style!=='glow'
   if(outline)mesh.add(new T.Mesh(geo,keyline(outline)))
   parent.add(mesh)
   return mesh
 }
}
