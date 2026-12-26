import * as T from 'three'
import { smooth, v } from './shared.js'

// 只对已经长出的枝叶烘影。以原片时间取档，最后一档共用成熟树的静态影。
const first=10.75, step=.5, last=23.75
const endIndex=1+(last-first)/step
const shadowTime=index=>index?first+step*(index-1):9

// 分阶段烘焙树木及稳定环境的遮挡。演员与移动中的礼盒使用独立的接触影。
export function shadowRig(renderer) {
  function view(eye,target,extent) {
    const camera=new T.OrthographicCamera(-extent,extent,extent,-extent,.1,43)
    camera.position.copy(eye)
    camera.lookAt(target)
    camera.updateMatrixWorld()
    const matrix=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    return {camera,matrix}
  }
  const center=v(0,3.57,0)
  const moon=view(v(-14,15.25,-8.18),center,6.84)
  const fill=view(v(-4.2,16.3,11.98),center,6.2)
  // 两档轮换，顺播每半秒只补一档，倒拖和跨段跳转按当前绝对秒补齐缺失的一档或两档。
  const buffer=()=>new T.WebGLRenderTarget(1,1,{
    format:T.RedFormat,depthTexture:new T.DepthTexture(1,1,T.UnsignedShortType),
  })
  const pairs=Array.from({length:2},()=>({moon:buffer(),sky:buffer(),index:-1}))
  const uniforms={
    moonMap:{value:null},skyMap:{value:null},lastMoon:{value:null},lastSky:{value:null},shadowMix:{value:1},
    moonView:{value:moon.matrix},skyView:{value:fill.matrix},
    cameraToWorld:{value:new T.Matrix4()},softness:{value:1},shadowSamples:{value:12},
  }
  function ensure(index,size,bake) {
    const pair=pairs[index%2]
    if(pair.index===index&&pair.moon.width===size)return pair
    pair.moon.setSize(size,size)
    pair.sky.setSize(size*.75,size*.75)
    bake(index===endIndex?24:shadowTime(index),scene=>{
      const saved=renderer.getRenderTarget()
      try {
        renderer.setRenderTarget(pair.moon)
        renderer.render(scene,moon.camera)
        renderer.setRenderTarget(pair.sky)
        renderer.render(scene,fill.camera)
      }finally{renderer.setRenderTarget(saved)}
    })
    pair.index=index
    return pair
  }
  function update(t,quality,bake) {
    const size=quality<.6?512:quality<.85?1024:quality<.95?1536:2048
    uniforms.shadowSamples.value=quality<.6?3:quality<.85?6:quality<.95?8:12
    uniforms.softness.value=2048/size
    const index=Math.min(endIndex,Math.max(0,1+Math.floor((t-first)/step)))
    const at=shadowTime(index)
    const weight=index?smooth(at,Math.min(at+step,24)-.02,t):1
    const current=ensure(index,size,bake)
    const last=weight<1?ensure(index-1,size,bake):current
    uniforms.moonMap.value=current.moon.depthTexture
    uniforms.skyMap.value=current.sky.depthTexture
    uniforms.lastMoon.value=last.moon.depthTexture
    uniforms.lastSky.value=last.sky.depthTexture
    uniforms.shadowMix.value=weight
  }
  function invalidate() {
    for(const pair of pairs)pair.index=-1
  }
  function dispose() {
    invalidate()
    for(const pair of pairs){
      pair.moon.dispose()
      pair.sky.dispose()
    }
  }
  return {uniforms,update,invalidate,dispose}
}

export const shading=/* glsl */`
  uniform sampler2D moonMap, skyMap, lastMoon, lastSky;
  uniform mat4 moonView, skyView, cameraToWorld;
  uniform float softness, shadowMix;
  uniform int shadowSamples;
  float visibility(sampler2D source, vec3 ndc,float scale) {
    vec3 coord=ndc*.5+.5;
    float fade=smoothstep(.86,.99,max(abs(ndc.x),abs(ndc.y)));
    if(fade>=.999) return 1.;
    float bias=.00031*softness;
    float sum=0.;
    float angle=6.283185*hash21(gl_FragCoord.xy);
    vec2 dir=vec2(cos(angle),sin(angle));
    for(int i=0;i<shadowSamples;i++) {
      float f=float(i)/float(shadowSamples);
      vec2 q=coord.xy+dir*(.00024*softness+f*scale);
      float shadowDepth=textureLod(source,q,0.).x;
      float diff=coord.z-shadowDepth;
      sum+=smoothstep(bias+f*scale*.18,bias*2.+f*scale*.29,diff);
      dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
    }
    return 1.-(sum/float(shadowSamples))*(1.-fade);
  }

  vec3 contact(vec3 c,vec3 p) {
    if(dot(p.xz,p.xz)>96. || p.y>8.98) return c;
    float field=smoothstep(2.,8.,length(p.xz));
    vec3 m=(moonView*vec4(p,1.)).xyz, s=(skyView*vec4(p,1.)).xyz;
    float spread=.0039+.011*field;
    float direct=visibility(moonMap,m,spread);
    float sky=visibility(skyMap,s,.0082);
    // 混合两次遮挡率，避免在两片叶子之间插出一层并不存在的深度。
    if(shadowMix<1.) {
      direct=mix(visibility(lastMoon,m,spread),direct,shadowMix);
      sky=mix(visibility(lastSky,s,.0082),sky,shadowMix);
    }
    float sun=1.-direct;
    float fill=(1.-sky)*(1.-field*.49);
    float cool=smoothstep(-.02,.07,c.b-c.r*.8);
    float light=smoothstep(.42,1.38,max(c.r,c.b));
    vec3 shadow=vec3(.96,.991,1.);
    shadow*=1.-sun*mix(.145,.56,cool)*(1.-field*.41);
    shadow*=1.-fill*.524;
    vec3 colored=mix(shadow,vec3(1.),max(light,smoothstep(8.68,8.98,p.y)));
    return c*colored;
  }
`
