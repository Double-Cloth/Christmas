import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { group, mesh, mix, shader, smooth, surface, TAU, v } from '../shared.js'
import { reflection, worldVertex } from '../materials.js'
import { box, sphere, tube } from '../craft.js'
import { localContact, localLight } from './localShadow.js'
import { interpolate } from '../cast/track.js'

// 细件沿用夜空、四格暖窗与微灯的反射。椭圆轮廓经过非均匀缩放后要重新求世界法线。
const vertex=worldVertex
const finish=reflection+localContact+/* glsl */`
  uniform vec3 pigment;
  uniform float gloss,metal,pattern,opacity,emit;
  void main() {
    vec3 V=normalize(cameraPosition-p);
    vec3 N=normalize(n);
    if(dot(V,N)<0.)N=-N;
    vec2 grain=(local.xy+local.z*vec2(.73,.67));
    float rough=gloss;
    float coat=1.;
    if(pattern==1.){
      float brush=noise2(grain*vec2(126.,926.))-.5;
      coat+=.096*brush;
      rough+=.059*brush;
    }else if(pattern==2.){
      float hide=noise2(grain*176.);
      float pore=noise2(grain*497.);
      coat=.67+.39*hide+.31*pore;
      rough+=.112*(hide-.53);
      N=normalize(N+vec3(.117*(pore-.5),.113*(hide-.5),0.));
    }else if(pattern==3.){
      vec2 thread=st*vec2(145.,89.);
      float fiber=sin(thread.x*6.28)*sin(thread.y*6.28);
      float weave=1.-smoothstep(.46,2.,length(fwidth(thread)));
      coat=.93+.13*fiber*weave+.18*(noise2(grain*613.)-.5);
    }else if(pattern==4.){
      coat=.92+.15*noise2(117.*grain)+.08*noise2(28.*grain);
    }else if(pattern==5.){
      float stitch=noise2(grain*607.);
      float weft=sin(st.x*1024.)*sin(st.y*470.);
      float fade=1.-smoothstep(.5,2.,length(fwidth(st*vec2(163.,75.))));
      coat=.83+.31*stitch+.091*weft*fade;
    }
    vec3 L=normalize(vec3(-.42,.94,.71));
    vec3 rim=normalize(vec3(.94,.52,-.37));
    vec3 R=reflect(-V,N);
    float f=pow(1.-sat(dot(N,V)),4.);
    vec3 light=ice*(uSky*(.18+.12*N.y)+uMoon*.34*sat(dot(N,moon)));
    light+=vec3(1.,.84,.67)*(.106+.62*sat(dot(N,L))+.25*sat(dot(N,rim)));
    light+=vec3(.25,.118,.044)*sat(.72-N.y);
    vec3 env=room(R,rough);
    env+=vec3(1.,.83,.62)*lobe(R,L,.098+.59*rough)*.87;
    env+=ice*lobe(R,rim,.18+.28*rough)*.48;
    vec3 C=light*pigment*(1.-.71*metal);
    C+=env*mix(vec3(.034+.31*f),pigment*(1.04+.36*f),metal);
    float polish=1.-rough;
    C+=vec3(.92,.77,.62)*lobe(R,L,.033+.46*rough)*polish*polish*.56;
    if(pattern==3.||pattern==5.) C+=pigment*f*.22+ice*.067*f;
    if(pattern==4.) C+=env*(.114+.27*f)+ice*.084*f;
    if(pattern==2.) C+=vec3(.17,.14,.1)*f;
    C*=coat*localShade(p,N);
    C+=pigment*emit;
    gl_FragColor=vec4(C,opacity);
  }
`

export function finishMat(color,rough=.43,metal=0,pattern=0,opacity=1) {
  return shader(vertex,finish,{
    ...localLight,pigment:{value:new T.Color(color)},gloss:{value:rough},metal:{value:metal},
    pattern:{value:pattern},opacity:{value:opacity},emit:{value:0},
  },{side:T.DoubleSide,transparent:opacity<1,depthWrite:opacity>=1})
}

export const block=(parent,mat,w,h,d,x=0,y=0,z=0,bevel=0)=>
  mesh(parent,bevel?new RoundedBoxGeometry(w,h,d,3,bevel):box(w,h,d),mat,v(x,y,z))

export function ellipsoid(parent,mat,x,y,z,w,h,d,n=18) {
  return mesh(parent,sphere(1,n).scale(w,h,d),mat,v(x,y,z))
}

export function cylinder(parent,mat,r,len,x=0,y=0,z=0,axis='y',n=32,end=r) {
  const o=mesh(parent,new T.CylinderGeometry(end,r,len,n),mat,v(x,y,z))
  if(axis==='z')o.rotation.x=Math.PI*.5
  if(axis==='x')o.rotation.z=-Math.PI*.5
  return o
}

export function line(parent,mat,points,size,segments=24,closed=false,sides=5) {
  return mesh(parent,tube(points,size,segments,sides,closed),mat)
}

export const range=(n,f)=>Array.from({length:n},(_,i)=>f(i,n))
export const sample=(n,f)=>range(n+1,i=>f(i/n))
export const pulse=(t,a,b,c,d)=>smooth(a,b,t)*(1-smooth(c,d,t))
export const rad=a=>a*Math.PI/180

// 移动织带由同一条中心线和两条卷边生成，宽度沿长度变化。截面在拐角处保持连续。
export function weave(parent,mat,segments=36,axis=v(0,1,0),cols=4,fixed=false) {
  const geo=new T.PlaneGeometry(1,1,segments,cols)
  const o=mesh(parent,geo,mat)
  o.frustumCulled=false
  const pos=geo.attributes.position
  pos.setUsage(T.DynamicDrawUsage)
  const rail=new T.CatmullRomCurve3()
  const p=v(),forward=v(),side=v(),normal=v(),last=v(),vertex=v()
  function set(points,width,twist=0) {
    rail.points=points
    for(let i=0;i<=segments;i++){
      const s=i/segments
      rail.getPoint(s,p)
      rail.getTangent(s,forward)
      if(fixed)side.copy(axis)
      else side.crossVectors(axis,forward)
      if(side.lengthSq()<.002)side.copy(last)
      if(!side.lengthSq())side.set(1,0,0)
      if(i&&last.dot(side)<0)side.negate()
      side.normalize()
      last.copy(side)
      side.applyAxisAngle(forward,twist*Math.sin(s*TAU+.41))
      normal.crossVectors(side,forward)
      const w=typeof width==='function'?width(s):width
      for(let j=0;j<=cols;j++){
        const q=j/cols*2-1
        vertex.copy(p).addScaledVector(side,q*w*.5)
          .addScaledVector(normal,w*(.087*q*q+.021*Math.cos(q*5.+s*19.)))
        pos.setXYZ(j*(segments+1)+i,...vertex)
      }
    }
    pos.needsUpdate=true
    geo.computeVertexNormals()
  }
  return {o,set}
}

// 折页沿长边卷开，星纹和纤维印在纸面本身。托架升起之前，纸的自由端已让开内部净空。
export function tissue(parent,width,depth,y=-.034) {
  const paper=shader(vertex,reflection+/* glsl */`
    uniform float visibility;
    void main(){
      vec3 N=normalize(n);
      vec2 tile=fract(st*vec2(6.,10.))-.5;
      float a=atan(tile.x,tile.y);
      float k=abs(mod(a+PI*.2,PI*.4)-PI*.2);
      float d=length(tile)*(cos(k)+2.5*sin(k));
      float fiber=noise2(st*vec2(162.,337.));
      vec3 ivory=vec3(.93,.85,.69)*(.63+.25*fiber);
      float gold=1.-smoothstep(.006,.042,abs(d-.153));
      vec3 c=mix(ivory,vec3(.83,.49,.16),gold);
      c*=ice*.31+vec3(1.,.8,.63)*(.15+.69*abs(dot(N,normalize(vec3(-.4,.96,.51)))));
      gl_FragColor=vec4(c,visibility*(.71+.17*gold));
    }
  `,{visibility:{value:1}},{transparent:true,depthWrite:false,side:T.DoubleSide})
  const halves=[-1,1].map(side=>{
    const pivot=group(parent,v(side*width*.493,y,0))
    const sheet=surface(39,20,(u,t)=>{
      const edge=(t-.5)*depth*.98
      return v(-side*u*width*.504,
        .009*Math.sin(t*13.+side+u*5.)*u+.014*Math.abs(Math.sin(u*6.28)),edge)
    })
    const page=mesh(pivot,sheet,paper)
    page.renderOrder=5
    return pivot
  })
  return t=>{
    const alpha=1.-smooth(.54,.87,t)
    paper.uniforms.visibility.value=alpha
    for(const [i,pivot] of halves.entries()){
      const f=smooth(i*.065,.81+i*.065,t)
      pivot.visible=alpha>.002
      pivot.rotation.z=(i===0?1:-1)*(f*1.539+.049*Math.sin(f*19.)*f)
      pivot.position.y=y+.029*f
    }
  }
}

// 柔光由几何体承担深度遮挡。亮芯独立保留边缘，最亮时仍可看清周围的金属。
export function halo(parent,point,r,color='#ffce7c') {
  const material=shader(/* glsl */`
    varying vec2 q;
    void main(){
      vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
      center.xy+=position.xy*length(modelMatrix[0].xyz);
      gl_Position=projectionMatrix*center;
      q=uv*2.-1.;
    }
  `,/* glsl */`
    varying vec2 q;
    uniform float glow;
    uniform vec3 tint;
    void main(){
      float r=dot(q,q);
      gl_FragColor=vec4(tint*glow*(.36*exp(-r*6.)+.88*exp(-r*48.)),1.);
    }
  `,{glow:{value:0},tint:{value:new T.Color(color)}},{
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,
  })
  const plane=mesh(parent,new T.PlaneGeometry(r*2,r*2),material,point)
  plane.renderOrder=7
  function set(power){
    plane.visible=power>.001
    material.uniforms.glow.value=power
  }
  set.node=plane
  return set
}

export function shade(parent,w,d,x,y,z,strength=.65) {
  const mat=shader(worldVertex,/* glsl */`
    varying vec2 st;
    uniform float density;
    void main(){
      float r=length(st*2.-1.);
      gl_FragColor=vec4(.006,.004,.007,density*(1.-smoothstep(.16,1.,r)));
    }
  `,{density:{value:strength}},{transparent:true,depthWrite:false})
  const stain=mesh(parent,new T.PlaneGeometry(w,d),mat,v(x,y,z))
  stain.rotation.x=-Math.PI/2
  return stain
}

// 特写每个控制点分别给出焦点和观察距离。快门、网面或尾鳍的运动不会反拉镜头。
export function shot(t,keys) {
  let j=1
  while(j<keys.length-1&&t>keys[j][0])j++
  const a=keys[j-1],b=keys[j]
  // 同向运动穿过中间构图时保持速度，真正回头或进入停顿时才减到零。
  const read=k=>interpolate(keys,j-1,k,t)
  const radius=read(4)
  const focus=a[8]==null&&b[8]==null?radius:mix(a[8]??a[4],b[8]??b[4],smooth(a[0],b[0],t))
  return {aim:v(read(1),read(2),read(3)),radius,yaw:read(5),pitch:read(6),fov:read(7),focus}
}

