import * as T from 'three'
import { common, mesh, shader, v } from './shared.js'

const add={transparent:true,blending:T.AdditiveBlending,depthWrite:false,depthTest:true}
function stream(geometry,key,count,width) {
  const attr=new T.BufferAttribute(new Float32Array(count*width),width)
  attr.setUsage(T.DynamicDrawUsage)
  geometry.setAttribute(key,attr)
  return attr
}

// 固定容量，相同材质的一帧粒子只提交一次。直径按世界尺度投影。
export function pinLights(root,capacity,soft=false) {
  const geo=new T.BufferGeometry()
  const pos=stream(geo,'position',capacity,3), data=stream(geo,'data',capacity,4)
  const mat=shader(common+/* glsl */`
    attribute vec4 data;
    varying vec3 tint;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*p;
      gl_PointSize=clamp(data.x*uHeight*projectionMatrix[1][1]*.5/max(-p.z,.02),1.,184.);
      tint=data.yzw;
    }
  `,/* glsl */`
    varying vec3 tint;
    void main(){
      vec2 q=2.*gl_PointCoord-1.;
      float d=dot(q,q);
      #ifdef MIST
        gl_FragColor=vec4(vec3(.65,.79,1.),exp(-d*3.4)*(1.-smoothstep(.68,1.,d))*tint.r);
      #else
        vec3 color=tint*(.38*exp(-d*4.8)+1.38*exp(-d*38.));
        color+=mix(tint,vec3(max(tint.r,tint.b)),.74)*(4.7*exp(-d*122.));
        gl_FragColor=vec4(color*(1.-smoothstep(.59,1.,d)),1.);
      #endif
    }
  `,{},soft?{...add,blending:T.NormalBlending,defines:{MIST:1}}:add)
  const dust=new T.Points(geo,mat)
  dust.frustumCulled=false
  dust.renderOrder=10
  root.add(dust)
  let n=0
  function put(p,size,power=1,tint=[1,.526,.147]) {
    if(n>=capacity||power<=.0002||size<=0)return
    pos.setXYZ(n,p.x,p.y,p.z)
    data.setXYZW(n++,size,tint[0]*power,tint[1]*power,tint[2]*power)
  }
  function flush() {
    dust.visible=n>0
    geo.setDrawRange(0,n)
    if(n)pos.needsUpdate=data.needsUpdate=true
    n=0
  }
  flush()
  return {put,flush,dust}
}

// 两侧边缘在视平面内展开，沿带的中心线仍是世界坐标，后方的光会被树遮住。
export function lightSilk(root,length,tint) {
  const g=new T.BufferGeometry()
  const pos=stream(g,'position',length*2,3)
  const dir=stream(g,'across',length*2,3)
  const scale=stream(g,'amount',length*2,2)
  const mat=shader(/* glsl */`
    attribute vec3 across;
    attribute vec2 amount;
    varying vec2 energy;
    void main(){
      vec3 p=(modelViewMatrix*vec4(position,1.)).xyz;
      vec3 axis=mat3(modelViewMatrix)*across;
      vec3 width=normalize(cross(p,axis)+vec3(.0000001));
      gl_Position=projectionMatrix*vec4(p+width*amount.x,1.);
      energy=vec2(sign(amount.x),amount.y);
    }
  `,/* glsl */`
    uniform vec3 dye;
    varying vec2 energy;
    void main(){
      float s=energy.x*energy.x;
      float edge=exp(-s*5.8);
      vec3 c=dye*(.32*edge+1.62*exp(-s*48.));
      c+=mix(dye,vec3(1.),.61)*1.74*exp(-s*237.);
      gl_FragColor=vec4(c*energy.y,1.);
    }
  `,{dye:{value:v(...tint)}},{...add,side:T.DoubleSide,forceSinglePass:true})
  const ix=[]
  for(let i=0;i<length-1;i++){
    const k=2*i
    ix.push(k,k+1,k+2,k+2,k+1,k+3)
  }
  g.setIndex(ix)
  const obj=mesh(root,g,mat)
  obj.frustumCulled=false
  obj.renderOrder=9
  const slope=v()
  function set(points,count,width,power) {
    obj.visible=count>=2&&power>0
    if(!obj.visible)return
    for(let i=0;i<count;i++) {
      const p=points[i]
      slope.subVectors(points[Math.min(i+1,count-1)],points[Math.max(0,i-1)])
      const u=1-i/(count-1), radius=width*(.16+.84*u)
      for(let side=0;side<2;side++){
        const k=2*i+side
        pos.setXYZ(k,p.x,p.y,p.z)
        dir.setXYZ(k,slope.x,slope.y,slope.z)
        scale.setXY(k,(2*side-1)*radius,power*u**1.23)
      }
    }
    g.setDrawRange(0,(count-1)*6)
    pos.needsUpdate=dir.needsUpdate=scale.needsUpdate=true
  }
  obj.visible=false
  return {obj,set}
}

