import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { common, shader, uniforms } from './shared.js'
import { settings } from './settings.js'
import { shadowRig, shading } from './shadows.js'

const screen = /* glsl */ `
  varying vec2 tex;
  void main(){
    tex = uv;
    gl_Position = vec4(position.xy,0.,1.);
  }
`

// 只截取超出漫反射与普通金属高光范围的灯芯、星芯和星火。
const bright = /* glsl */ `
  uniform sampler2D sceneMap;
  uniform vec2 pixel;
  varying vec2 tex;
  void main(){
    vec3 sum=vec3(0.);
    for(int i=0;i<4;i++) {
      vec2 d=vec2(float(i%2),float(i/2))-.5;
      vec3 s=texture2D(sceneMap,tex+d*pixel*2.).rgb;
      sum+=min(s,vec3(9.))*smoothstep(1.65,3.5,max(max(s.r,s.g),s.b));
    }
    gl_FragColor=vec4(sum*.25,1.);
  }
`

const blur = /* glsl */ `
  uniform sampler2D source;
  uniform vec2 stepSize;
  varying vec2 tex;
  void main(){
    vec3 c=texture2D(source,tex).rgb*.227027;
    for(int i=-1;i<=1;i+=2){
      c+=texture2D(source,tex+stepSize*(float(i)*1.384615)).rgb*.316216;
      c+=texture2D(source,tex+stepSize*(float(i)*3.230769)).rgb*.070270;
    }
    gl_FragColor=vec4(c,1.);
  }
`

const finish = common + shading + /* glsl */ `
  varying vec2 tex;
  uniform sampler2D sceneMap, depthMap, bloomMap, exposure;
  uniform float echo;
  uniform vec2 pixel, clip;
  uniform float bloom, focusDistance, focusAmount, optical, shutter;
  uniform float veil;
  uniform int samples;

  // 保留低照度的细微差异，明部连续压缩至接近胶片的肩部。
  vec3 film(vec3 c) {
    c=max(c,0.);
    float top=max(max(c.r,c.g),c.b);
    if(top<.44) return c;
    float mapped=1.-.56/(1.+(top-.44)/.56);
    return mix(c*(mapped/top),vec3(mapped),1.-exp(-.14*(top-.44)));
  }
  float viewZ(vec2 coords){
    float d=texture2D(depthMap,coords).r;
    return clip.x*clip.y/(clip.y-d*(clip.y-clip.x));
  }
  void main(){
    vec3 col=texture2D(sceneMap,tex).rgb;
    float z=viewZ(tex);
    vec4 q=cameraToWorld*vec4(tex*2.-1.,texture2D(depthMap,tex).r*2.-1.,1.);
    vec3 p=q.xyz/q.w;
    float edge=smoothstep(6.,10.,length(p.xz))*smoothstep(.7,2.9,p.y);
    float circle=optical*mix(.85*edge+1.44*smoothstep(18.,51.,z),
      min(10.,18.*max(0.,abs(1.-focusDistance/z)-.165)),focusAmount);
    circle*=uHeight/1080.;
    if(circle>.38){
      vec3 sum=col; float weight=1.;
      for(int i=0;i<samples;i++){
        float t=float(i)+.5;
        vec2 uv1=tex+vec2(cos(t*2.4),sin(t*2.4))*sqrt(t/float(samples))*circle*pixel;
        float cap=mix(23.,focusDistance*1.72,focusAmount);
        float w=smoothstep(.81,.997,viewZ(uv1)/min(z,cap));
        sum+=texture2D(sceneMap,uv1).rgb*w;
        weight+=w;
      }
      col=sum/weight;
    }
    col=contact(col,p);
    col+=texture2D(bloomMap,tex).rgb*bloom;
    if(echo<-.001){
      col=mix(col,texture2D(exposure,tex).rgb,-echo);
    }else if(echo>.001){
      vec4 room=texture2D(exposure,tex);
      vec3 raised=room.rgb*vec3(1.29,1.15,1.06);
      col=col*(1.-echo*room.a*.67)+raised*echo;
    }
    // 微距散焦的前景雪移过镜头。新旧两个机位在同一团冷色散景背后衔接。
    if(abs(veil)>.001){
      float a=abs(veil),warm=step(0.,veil);
      vec2 q=tex-.5;
      float d=length(q*vec2(1.04,.99)+vec2(.29,.038)*(1.-a));
      float s=smoothstep(.04,.967,a*(1.39-d*.53));
      vec3 tone=mix(vec3(.017,.042,.071),vec3(.109,.176,.28),warm);
      vec3 veilColor=tone*(1.03-.768*d)+vec3(.58,.293,.104)*exp(-dot(q,q)*14.)*(.09+.295*warm);
      float dust=exp(-sq((length(q+vec2(.21,-.061))-.387)/.074));
      veilColor+=ice*(.019+.019*warm)*dust;
      col=mix(col,veilColor,s);
    }
    if(shutter>.001){
      float d=distance(tex,vec2(.5,.54));
      col+=vec3(.79,.87,1.)*shutter*.051*exp(-sq(d*6.41));
    }
    col=film(col);
    gl_FragColor=linearToOutputTexel(vec4(col,1.));
    gl_FragColor.rgb+=(hash21(gl_FragCoord.xy)-.5)*.009;
  }
`

export function createFilm(canvas, camera) {
  const renderer = new T.WebGLRenderer({ canvas, powerPreference: 'high-performance' })
  renderer.info.autoReset = false
  const hdr = renderer.extensions.has('EXT_color_buffer_float')
  const type = hdr ? T.HalfFloatType : T.UnsignedByteType
  const gl = renderer.getContext()
  const supported = gl.getInternalformatParameter(gl.RENDERBUFFER, hdr ? gl.RGBA16F : gl.RGBA8, gl.SAMPLES)
  const samples = Math.max(0, ...Array.from(supported || []).filter(n => n <= 4))
  const sceneBuffer = new T.WebGLRenderTarget(1, 1, {
    type, depthTexture: new T.DepthTexture(1, 1), samples,
  })
  const glowA = new T.WebGLRenderTarget(1, 1, { type, depthBuffer: false })
  const glowB = glowA.clone()
  const cabinBuffer=new T.WebGLRenderTarget(1,1,{type,depthBuffer:true})
  const shadows = shadowRig(renderer)
  const maps = {
    ...shadows.uniforms,
    sceneMap: { value: sceneBuffer.texture }, pixel: { value: new T.Vector2() },
    depthMap: { value: sceneBuffer.depthTexture }, bloomMap: { value: glowA.texture },
    clip: { value: new T.Vector2(camera.near, camera.far) },
    bloom: { value: .28 * settings.light.bloom },
    focusDistance: { value: 18 }, focusAmount: { value: 0 }, optical: {value: 1},
    samples: {value: 14},veil:{value:0},shutter:{value:0},
    echo:{value:0},exposure:{value:null},
  }
  const pick = new FullScreenQuad(shader(screen, bright, maps))
  const resolve = new FullScreenQuad(shader(screen, finish, maps))
  const horizontal = new FullScreenQuad(shader(screen, blur, {
    source: { value: glowA.texture }, stepSize: { value: new T.Vector2() },
  }))
  const vertical = new FullScreenQuad(shader(screen, blur, {
    source: { value: glowB.texture }, stepSize: { value: new T.Vector2() },
  }))

  function resize(w, h, quality) {
    const ratio = Math.min(2, devicePixelRatio, Math.sqrt(3650000 / (w * h))) * quality
    if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio)) {
      renderer.setDrawingBufferSize(w, h, ratio)
    }
    const width = canvas.width, height = canvas.height
    maps.samples.value = quality < .85 ? 7 : quality < .95 ? 10 : 14
    const scale = quality < .85 ? 6 : 4
    sceneBuffer.setSize(width, height)
    glowA.setSize(Math.ceil(width / scale), Math.ceil(height / scale))
    glowB.setSize(glowA.width, glowA.height)
    uniforms.uHeight.value = height
    maps.pixel.value.set(1 / width, 1 / height)
    horizontal.material.uniforms.stepSize.value.set(1.0 / glowA.width, 0)
    vertical.material.uniforms.stepSize.value.set(0, 1.0 / glowA.height)
  }

  function render(scene, distance, macro, effects = true,veil=0,shutter=0,match=null) {
    maps.veil.value=veil
    maps.shutter.value=shutter
    maps.focusDistance.value = distance
    maps.focusAmount.value = macro
    maps.optical.value = effects ? 1 : 0
    maps.bloom.value = effects && hdr ? .275 * settings.light.bloom : 0
    shadows.uniforms.cameraToWorld.value.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse)
    renderer.info.reset()
    // 两个时空在同一光轴上短暂叠印。远屋实景沿用本帧镜头，平移时保留远近视差。
    maps.echo.value=match?.power??0
    if(maps.echo.value<-.001) {
      cabinBuffer.setSize(canvas.width,canvas.height)
      renderer.setRenderTarget(cabinBuffer)
      match.before(match.eye)
      renderer.render(scene,match.eye)
      match.after()
      maps.exposure.value=cabinBuffer.texture
    }else if(maps.echo.value>.001) {
      cabinBuffer.setSize(Math.ceil(canvas.width*.71),Math.ceil(canvas.height*.71))
      renderer.setRenderTarget(cabinBuffer)
      renderer.setClearAlpha(0)
      renderer.render(match.house,camera)
      renderer.setClearAlpha(1)
      maps.exposure.value=cabinBuffer.texture
    }
    renderer.setRenderTarget(sceneBuffer)
    renderer.render(scene, camera)
    if (maps.bloom.value > 0) {
      renderer.setRenderTarget(glowA)
      pick.render(renderer)
      renderer.setRenderTarget(glowB)
      horizontal.render(renderer)
      renderer.setRenderTarget(glowA)
      vertical.render(renderer)
    }
    renderer.setRenderTarget(null)
    resolve.render(renderer)
  }
  function warm(root,scene) {
    // 对准实际离屏缓冲的颜色空间预热，避免开盒时为同一材质再链接另一组程序。
    const last=renderer.getRenderTarget()
    renderer.setRenderTarget(sceneBuffer)
    try { return renderer.compileAsync(root,camera,scene) }
    finally { renderer.setRenderTarget(last) }
  }
  function releaseBuffers() {
    // 在旧上下文失效时解除离屏目标绑定，恢复时按单采样重新分配。
    for (const target of [sceneBuffer, glowA, glowB,cabinBuffer]) target.dispose()
    shadows.dispose()
    sceneBuffer.samples = 0
  }
  return { renderer, render, resize, warm, releaseBuffers, bake:shadows.bake }
}
