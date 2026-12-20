import * as T from 'three'
import { v } from './shared.js'

// 树干、礼物和大枝都不随时间移动。静态遮挡只在建立场景或切换画质时计算。
export function shadowRig(renderer) {
  function view(eye,target,extent) {
    const camera=new T.OrthographicCamera(-extent,extent,extent,-extent,.1,43)
    camera.position.copy(eye)
    camera.lookAt(target)
    camera.updateMatrixWorld()
    const matrix=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
    // 只读取深度。颜色附件使用单通道，阴影在这一景深内用十六位已足够。
    const buffer=new T.WebGLRenderTarget(1,1,{
      format:T.RedFormat,depthTexture:new T.DepthTexture(1,1,T.UnsignedShortType),
    })
    return {camera,matrix,buffer}
  }
  const center=v(0,3.57,0)
  const moon=view(v(-14,15.25,-8.18),center,6.84)
  const fill=view(v(-4.2,16.3,11.98),center,6.2)
  const uniforms={
    moonMap:{value:moon.buffer.depthTexture},skyMap:{value:fill.buffer.depthTexture},
    moonView:{value:moon.matrix},skyView:{value:fill.matrix},
    cameraToWorld:{value:new T.Matrix4()},softness:{value:1},shadowSamples:{value:12},
  }
  function bake(scene,quality) {
    const size=quality<.85?1024:quality<.95?1536:2048
    uniforms.shadowSamples.value=quality<.85?6:quality<.95?8:12
    for (const light of [moon,fill]){
      const side=light===moon?size:size*.75
      light.buffer.setSize(side,side)
      renderer.setRenderTarget(light.buffer)
      renderer.render(scene,light.camera)
    }
    uniforms.softness.value=2048/size
    renderer.setRenderTarget(null)
  }
  function dispose() {
    moon.buffer.dispose()
    fill.buffer.dispose()
  }
  return {uniforms,bake,dispose}
}

export const shading=/* glsl */`
  uniform sampler2D moonMap, skyMap;
  uniform mat4 moonView, skyView, cameraToWorld;
  uniform float softness;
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
    float direct=visibility(moonMap,(moonView*vec4(p,1.)).xyz,.0039+.011*field);
    float sky=visibility(skyMap,(skyView*vec4(p,1.)).xyz,.0082);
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
