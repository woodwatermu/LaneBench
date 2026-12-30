// Low-poly geometry for the three field games. Bake only the static parts
// of a joint, retaining the source indices instead of duplicating vertices.
import * as T from '/vendor/three.module.min.js'
export function group(parent,x=0,y=0,z=0){
 const g=new T.Group()
 g.position.set(x,y,z)
 parent?.add(g)
 return g
}

const common={vertexColors:true,side:T.DoubleSide}
const paints={
 matte:new T.MeshLambertMaterial(common),
 glow:new T.MeshBasicMaterial(common),
 lit:new T.MeshStandardMaterial({...common,roughness:.68,metalness:.13})
}
const cache=new Map(),cube=new T.BoxGeometry(1,1,1)
const primitive=(id,create)=>{
 if(!cache.has(id))cache.set(id,create())
 return cache.get(id)
}
const transform=new T.Matrix4(),normal=new T.Matrix3(),rotation=new T.Euler()
const pivot=new T.Vector3(),scale=new T.Vector3(),q=new T.Quaternion(),up=new T.Vector3(0,1,0)
const vec=new T.Vector3(),color=new T.Color(),face=new T.Triangle()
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
 cyl(tint,x,y,z,top,bottom,height,segments=10,turn,depth=1){
   const ratio=+(top/bottom).toFixed(3)
   const shape=primitive('c'+segments+'/'+ratio,()=>new T.CylinderGeometry(ratio,1,1,segments))
   return this.add(shape,tint,x,y,z,bottom,height,bottom*depth,turn)
 }
 orb(tint,x,y,z,w,h=w,d=w,turn,detail=1){
   const shape=primitive('o'+detail,()=>new T.IcosahedronGeometry(1,detail))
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
 bake(parent,style='lit',shadow=true){
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
   geo.setAttribute('normal',new T.Float32BufferAttribute(this.normals,3))
   geo.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
   geo.setIndex(this.indices)
   const mesh=new T.Mesh(geo,paints[style])
   mesh.castShadow=shadow&&style!=='glow'
   mesh.receiveShadow=style!=='glow'
   parent.add(mesh)
   return mesh
 }
}
