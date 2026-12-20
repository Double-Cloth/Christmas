import * as T from 'three'
import { common, shader } from './shared.js'

// 同一批中可以混合针尖、柔光与四芒。尺寸是世界长度，近距离的亮度靠光晕衰减。
export function starDust(parent,capacity,pearl=false) {
  const geo=new T.BufferGeometry()
  const position=new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
  const flare=new T.BufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position',position)
  geo.setAttribute('flare',flare)
  const mat=shader(common+/* glsl */`
    attribute vec4 flare;
    varying vec4 light;
    void main() {
      vec4 p=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*p;
      float size=.5*projectionMatrix[1][1]*uHeight*flare.x/max(-p.z,.051);
      gl_PointSize=clamp(size,1.25,188.);
      light=vec4(flare.y*min(1.,size*.86),flare.z,flare.w,size);
    }
  `,/* glsl */`
    varying vec4 light;
    void main(){
      vec2 q=abs(gl_PointCoord-.5)*2.;
      float r=dot(q,q);
      float star=exp(-82.*q.x*q.y-2.46*r)*(1.-smoothstep(.47,1.,r));
      vec3 color=mix(vec3(1.,.49,.114),vec3(.429,.766,1.),light.y);
      float aura=exp(-5.91*r);
      float point=exp(-30.*r);
      float glow=.234*aura+1.786*point+.86*light.z*star;
      #ifdef POWDER
        glow=1.-smoothstep(.27,.98,r);
      #endif
      gl_FragColor=vec4(color+vec3(.17,.189,.213)*point,glow*light.x);
    }
  `,{},{transparent:true,depthWrite:false,blending:pearl?T.NormalBlending:T.AdditiveBlending,
    defines:pearl?{POWDER:1}:{}})
  const dust=new T.Points(geo,mat)
  dust.frustumCulled=false
  dust.renderOrder=pearl?8:11
  dust.visible=false
  parent.add(dust)
  let count=0
  function add(p,size,brightness=1,blue=0,spike=0){
    if(brightness<=.001||count>=capacity)return
    position.setXYZ(count,p.x,p.y,p.z)
    flare.setXYZW(count,size,brightness,blue,spike)
    count++
  }
  function flush(){
    dust.visible=count>0
    if(count) {
      geo.setDrawRange(0,count)
      position.needsUpdate=flare.needsUpdate=true
    }
    count=0
  }
  return {dust,add,flush}
}
