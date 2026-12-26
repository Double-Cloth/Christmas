import * as T from 'three'
import { attribute, common, polar, random, shader, TAU, v } from './shared.js'
import { terrain } from './clearing.js'

// 林缘也有可绕看的枝干。用弯曲的截面包住枝簇，下侧松针垂落，上面只在能承雪的位置隆起。
function winterFir(level, rand) {
  const verts=[], tones=[], faces=[], normals=[]
  const width=rand(.183,.236), bend=rand(-.026,.026)
  const foot=rand(.077,.173)
  const count=[119,101,83,68,33][level]
  const forks=[12,8,4,0,0][level]
  function point(x,y,z,nx,ny,nz,tone) {
    verts.push(x,y,z)
    normals.push(nx,ny,nz)
    tones.push(tone)
  }
  function connect(m) {
    const base=tones.length-2*m
    for(let k=0;k<m;k++) {
      const i=base+k,j=base+(k+1)%m
      faces.push(i,j,i+m,j,j+m,i+m)
    }
  }
  for(let j=0;j<=9;j++) {
    const t=j/9
    const r=.0095*(1.04-t)
    for(let k=0;k<6;k++) {
      const a=k*TAU/6, s=Math.sin(a), c=Math.cos(a)
      point(s*r+bend*t*t,t,c*r,s,.15,c,.034)
    }
    if(j)connect(6)
  }
  function branch(o,a,len,slope,size,depth) {
    const dx=Math.sin(a),dz=Math.cos(a)
    const sag=rand(.098,.247)
    const curl=rand(-.092,.092)
    const snow=rand(.28,1.13)
    const section=depth?[5,3,2][level]:[9,7,4,3,2][level]
    const sides=depth?[6,4,3][level]:[8,6,5,4,3][level]
    const along=t=>{
      const shift=curl*len*Math.sin(t*3.6)
      return v(o.x+dx*len*t+dz*shift,
        o.y+len*(slope*t-sag*Math.sin(t*2.78)-depth*.163*t*t),
        o.z+dz*len*t-dx*shift)
    }
    for(let j=0;j<=section;j++) {
      const t=j/section
      const p=along(t)
      const b=snow*rand(.52,1.19)*(.45+.55*t)
      const r=size*len*(.62+.65*Math.sin(t*3.35))*(1.-.82*t)*rand(.74,1.3)
      const slopeY=slope-2.78*sag*Math.cos(t*2.78)-depth*.326*t
      for(let i=0;i<sides;i++){
        const a=TAU*i/sides
        const s=Math.sin(a),c=Math.cos(a)
        const w=r*s*rand(.79,1.17)
        const h=r*c*(c>0 ? .4+b : rand(.83,1.65))
        const tone=c>.27?b:rand(.012,.085)
        point(p.x+dz*w,p.y+h,p.z-dx*w,dz*s-dx*slopeY*c,c,-dx*s-dz*slopeY*c,tone)
      }
      if(j)connect(sides)
    }
    if(depth) {
      // 枝边最细的下垂梢，深色的须梢从积雪下面探出来。
      for(let j=0;j<[9,4,0][level];j++) {
        const t=rand(.21,.98)
        const p=along(t)
        const len2=len*rand(.183,.451)
        const w=len2*rand(.08,.187)
        const b=a+(j%2?-1:1)*rand(.18,1.42)
        const x=Math.sin(b),z=Math.cos(b)
        const d=len2*rand(.33,1.37)
        const base=tones.length
        point(p.x-z*w,p.y+w,p.z+x*w,x,.58,z,.16*snow)
        point(p.x+z*w,p.y-w,p.z-x*w,x,-.32,z,.034)
        point(p.x+x*len2,p.y-d,p.z+z*len2,x,-.66,z,.014)
        faces.push(base,base+1,base+2)
        if(level===0){
          point(p.x+x*len2*.84,p.y-d+rand(-.28,.18)*len2,p.z+z*len2*1.094,x,-1,z,.021)
          faces.push(base,base+1,base+3)
        }
      }
      return
    }
    for(let i=0;i<forks;i++) {
      const t=.095+.79*(i+rand(.01,.99))/forks
      const b=a+(i%2?-1:1)*rand(.48,1.17)
      branch(along(t),b,len*rand(.27,.61)*(1.-.43*t),slope*.53+rand(-.61,.13),rand(.113,.225),1)
    }
  }
  for(let i=0;i<count;i++) {
    const y=foot+(.998-foot)*(i/count)
    const a=i*2.39996+rand(-.27,.27)
    const length=width*(1.015-y)**.77*rand(.63,1.14)
    branch(v(bend*y*y,y,0),a,length,rand(-.34,.08)+y*.18,
      rand(.079,.137)*[.82,1,1.4,1.87,2.45][level],0)
  }
  const g=new T.BufferGeometry()
  attribute(g,'position',verts,3)
  attribute(g,'normal',normals,3)
  attribute(g,'tone',tones,1)
  g.setIndex(faces)
  return g
}

const forestVertex=common+/* glsl */`
  attribute float tone;
  centroid varying vec3 c,p;
  centroid varying float depth;
  void main() {
    vec4 pos=instanceMatrix*vec4(position,1.);
    vec3 n=normalize(mat3(instanceMatrix)*normal);
    float light=.17+.83*max(dot(n,moon),0.);
    float open=mix(.44,1.,smoothstep(.09,.79,position.y));
    float edge=smoothstep(.04,.19,length(position.xz));
    c=mix(vec3(.0006,.0021,.0042),vec3(.124,.245,.464),
      sat(tone*(.34*uSky+1.13*uMoon*light)*open*(.61+.89*edge)));
    vec3 root=instanceMatrix[3].xyz;
    float close=1.-smoothstep(24.8,31.,length(root.xz));
    float height=length(instanceMatrix[1].xyz);
    depth=close*mix(.39,.91,smoothstep(3.,19.,height));
    pos.x+=uForest*height*.052*position.y*position.y*(.68+.31*sin(root.z*.46+root.x*.87+uTime));
    p=pos.xyz;
    gl_Position=projectionMatrix*viewMatrix*pos;
  }
`
const forestFragment=common+/* glsl */`
  centroid varying vec3 c,p;
  centroid varying float depth;
  void main(){
    vec3 result=max(c,.0003);
    result*=.64+.45*noise2(p.xy*9.+p.z*6.);
    result*=.65+.35*smoothstep(.35,3.,p.y);
    float haze=depth*(.86-.46*smoothstep(36.,61.,length(p-cameraPosition)));
    gl_FragColor=vec4(mix(mist(result,p),result,haze),1.);
  }
`

export function makeForest(scene) {
  const rand=random(92)
  const material=shader(forestVertex,forestFragment,{}, {side:T.DoubleSide})
  const sets=Array.from({length:15},(_,i)=>({
    geometry:winterFir(Math.floor(i/3),random(860+i%3)),entries:[],
  }))
  const tmp=new T.Object3D()
  function tree(x,z,h,level) {
    // 近树保持首屏的水平投影，树干退到相机环绕轨道以外。
    const r=Math.hypot(x,z)
    if(r<24.7&&z<0) {
      const depth=18.15-z
      const c=x*x+depth*depth
      const f=(18.15*depth+Math.sqrt(c*24.7**2-(18.15*x)**2))/c
      x*=f
      z=18.15-f*depth
      h*=1.+(f-1.)*.85
    }
    if(z< -16&&z> -26.9){
      const axis=-.498*z-.59
      const gap=.187*h+.61
      // 同时给正面树景和空玻璃球后的四格窗留出林隙。左林的树不可挤到屋门前。
      if(Math.abs(x-axis)<gap) {
        const left=x/(18.15-z)<.283
        x=left?axis-gap-.112*Math.sin(x*5.23):axis+gap
      }
    }
    const y=terrain(x,z)-.76
    tmp.position.set(x,y,z)
    tmp.rotation.y=rand(0,TAU)
    tmp.scale.set(h*rand(1.,1.37),h,h*rand(1.,1.34))
    tmp.updateMatrix()
    const variation=Math.floor(rand(0,3))
    const entry={mat:tmp.matrix.clone(),sphere:new T.Sphere(v(x,y+h*.46,z),h*.61),level}
    for(const l of new Set([level,Math.min(3,level+1),level===0?2:4]))sets[l*3+variation].entries.push(entry)
  }
  // 前景只用几棵大树框住林间空地，在右边的林隙里露出小屋。
  for(const [x,z,h] of [
    [-12.96,-2.37,14.83],[-13.2,-8,10.64],[-16.5,-14.8,12],[-12.8,-16.7,8.6],
    [-9.4,-19.3,7.6],[20.3,-16,8.36],[20,-20.5,9.3],[10.6,-24.6,6.6],
    [17.95,-23.4,7.4],[15.1,-21.1,5.32],[10.36,-20.5,2.56],[9.6,-27.6,4.3],[25.5,-18.2,11.2],
  ]) tree(x,z,h,0)
  for(let i=0;i<830;i++){
    const d=i<124?rand(22,39):i<378?rand(37,57):rand(51,88)
    const a=i*2.39996+rand(-.25,.25)
    const p=polar(d,a)
    const k=p.x/(18-p.z)
    if(p.z<0&&k>.224&&k<.425&&p.z>-33)continue
    if(d<32&&p.z<0&&Math.abs(k)<.25)continue
    let h=rand(6.7,13.9)*(1+Math.sin(a*5.2)*.16)
    if(p.z<0&&Math.abs(k)<.41)h*=.54
    if(p.z<0&&k>.41)h*=.74
    tree(p.x,p.z,h,d<32?1:d<48?2:3)
  }
  for(const [x,z,h] of [
    [-12.3,-21.7,6.72],[-11.3,-23.8,7.81],[-15.4,-31.4,11.8],[-12.3,-9.7,7.3],
    [-21.2,-21.1,13.1],[-15.4,-12.7,9.8],[18.9,-16.1,8.9],[13.16,-17.96,3.71],
    [10.7,-22.4,6.52],[9.74,-22.16,3.15],[16.27,-17.4,5.3],[19.1,-19.4,9.8],
  ])tree(x,z,h,1)
  for(const [x,z,h] of [
    [11.04,22.86,7.12],[9.07,24.53,4.29],[13.34,21.66,6.2],[-14.69,21.31,8.2],
    [-13.35,23.16,5.4],[23.15,10.21,8.52],[23.12,12.92,6.4],[23.09,15.36,10.59],
    [-22.8,10.93,7.22],[-22.1,12.16,5.11],[-22.24,13.87,9.21],
    [9.7,-19.3,4.88],[9.73,-18.6,2.74],[14.28,-19.31,3.69],[15.79,-19.32,6.34],
  ])tree(x,z,h,1)
  for(const set of sets) {
    set.object=new T.InstancedMesh(set.geometry,material,set.entries.length)
    scene.add(set.object)
    set.object.count=0
    set.object.frustumCulled=false
    set.object.instanceMatrix.setUsage(T.DynamicDrawUsage)
  }
  const frustum=new T.Frustum()
  const transform=new T.Matrix4()
  const previous=new T.Matrix4()
  let lastQuality
  function update(camera,quality) {
    transform.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    // 风吹树梢在着色器中完成，定镜期间无需重新剔除和上传整片树林。
    if(lastQuality===quality&&previous.equals(transform))return
    previous.copy(transform)
    lastQuality=quality
    frustum.setFromProjectionMatrix(transform)
    const eye=camera.position
    const radius=Math.hypot(eye.x,eye.z)
    for (const [i,{entries,object}] of sets.entries()) {
      let count=0
      for(const {mat,sphere,level} of entries) {
        const use=quality<.6?(level===0?2:4):quality<.95?Math.min(3,level+1):level
        if(use!==Math.floor(i/3)||!frustum.intersectsSphere(sphere))continue
        const p=sphere.center
        if(p.x*eye.x+p.z*eye.z>0&&Math.abs(p.x*eye.z-p.z*eye.x)<7.6*radius)continue
        object.setMatrixAt(count++,mat)
      }
      object.count=count
      if(count)object.instanceMatrix.needsUpdate=true
    }
  }
  return {update}
}
