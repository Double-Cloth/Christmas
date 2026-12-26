import * as T from 'three'
import { settings } from './settings.js'
import { attribute, common, group, polar, random, shader, TAU, uniforms } from './shared.js'

// 把微灯位置预先写进三维光照网格，飘雪只需一次三线性采样。
function lightVolume(lights) {
  const w=48,h=60
  const voxels=new Uint8Array(w*h*w)
  for (const {center:pos} of lights) {
    const x=pos.x*6+w/2,y=pos.y*6,z=pos.z*6+w/2
    for(let i=-4;i<=4;i++) for(let j=-4;j<=4;j++) for(let k=-4;k<=4;k++){
      const a=Math.floor(x)+i, b=Math.floor(y)+j, c=Math.floor(z)+k
      if(a<0||a>=w||b<0||b>=h||c<0||c>=w) continue
      const idx=a+b*w+c*w*h
      const d=(a+.5-x)**2+(b+.5-y)**2+(c+.5-z)**2
      voxels[idx]=Math.max(voxels[idx],Math.round(255*Math.exp(-d*.21)))
    }
  }
  const texture=new T.Data3DTexture(voxels,w,h,w)
  texture.format=T.RedFormat
  texture.type=T.UnsignedByteType
  texture.minFilter=texture.magFilter=T.LinearFilter
  texture.needsUpdate=true
  return texture
}

const snowVertex=common+/* glsl */`
  uniform highp sampler3D warmMap;
  uniform float gust, macro;
  attribute vec4 fall;
  varying vec3 tint;
  varying float alpha, defocus;
  void main(){
    vec3 p=position;
    float zone=1.-smoothstep(1.24,5.4,length(p.xz));
    float stillness=uWish<0.?0.:.71*smoothstep(0.,1.59,uWish)*(1.-smoothstep(2.7,13.97,uWish));
    float travel=fract(p.y-(uTime-stillness*zone)*fall.y);
    p.y=travel*18.;
    float phase=fall.x+uTime*fall.z;
    p.x+=cos(phase)*.362+sin(phase*.38)*.59+gust*(.52+.41*cos(fall.x));
    p.z+=sin(phase*.794)*.341;
    vec4 pos=viewMatrix*vec4(p,1.);
    float d=-pos.z;
    defocus=1.-smoothstep(1.8,9.8,d);
    float size=uHeight*fall.w/max(d,1.);
    gl_PointSize=clamp(size*(1.+defocus*.42),1.,uHeight*.023);
    vec3 coord=vec3(p.x/8.+.5,p.y/10.,p.z/8.+.5);
    float lit=0.;
    if(all(lessThan(abs(coord-.5),vec3(.5)))) lit=texture(warmMap,coord).r*bulbPower(sat((p.y-1.)*.126),.72);
    lit+=.64*boxLight(p)+.41*glimmer(p);
    float burst=uRadiance;
    lit+=burst*(1.-smoothstep(.65,2.29,length(p-vec3(0.,9.4,0.))));
    tint=mix(vec3(.47,.69,1.),vec3(1.,.53,.17)*1.8,sat(lit*2.1));
    float light=.21+.53*fract(fall.x*3.45);
    float depthFade=smoothstep(.68,3.4,d)*(1.-smoothstep(31.,67.,d));
    alpha=light*depthFade*smoothstep(.0,.064,travel)*(1.-smoothstep(.93,1.,travel));
    alpha*=mix(.95,.19,defocus)*mix(1.,.32,macro);
    gl_Position=projectionMatrix*pos;
  }
`
const snowFrag=/* glsl */`
  varying vec3 tint;
  varying float alpha, defocus;
  void main(){
    vec2 st=gl_PointCoord-.5;
    float d=length(st);
    float fine=1.-smoothstep(.09,.47,d);
    float opacity=mix(fine,exp(-d*d*18.),defocus);
    gl_FragColor=vec4(tint,opacity*alpha);
  }
`

export function makeSnow(scene,plan) {
  const root=group(scene)
  const rand=random(104)
  const extras={warmMap:{value:lightVolume(plan.lights)},gust:{value:0},macro:{value:0}}
  const material=shader(snowVertex,snowFrag,extras,{transparent:true,depthWrite:false})
  function layer(count,near,far,scale,speed) {
    const points=[],data=[]
    for(let i=0;i<count;i++){
      const p=polar(Math.sqrt(rand(near**2,far**2)),rand(0,TAU),rand())
      points.push(...p)
      data.push(rand(0,TAU),speed*rand(.016,.031),rand(.36,.88),scale*rand(.025,.093))
    }
    const geo=new T.BufferGeometry()
    attribute(geo,'position',points,3)
    attribute(geo,'fall',data,4)
    const dust=new T.Points(geo,material)
    dust.frustumCulled=false
    dust.renderOrder=12
    root.add(dust)
    return geo
  }
  const far=layer(settings.snow.far,24,54,1.12,.76)
  const middle=layer(settings.snow.middle,1.5,24,.773,1.)
  layer(settings.snow.near,9,21,1.07,1.19)
  function update(time,quality,macro) {
    far.setDrawRange(0,Math.round(settings.snow.far*quality**2))
    middle.setDrawRange(0,Math.round(settings.snow.middle*quality))
    extras.gust.value=gust(time)
    extras.macro.value=macro
  }
  return {root,update}
}

export function windPhase(t) {
  const seed=uniforms.uVariant.value
  return t+1.811*Math.sin(t*.117+seed)+.939*Math.sin(t*.083-.331*seed)
}
export function gust(t) {
  const phase=windPhase(t)
  const q=((phase+5.77)%23-11.5)/1.63
  return .125*Math.sin(t*.57)+.853*Math.exp(-q*q)*Math.sin(q*2.719+.918)
}
