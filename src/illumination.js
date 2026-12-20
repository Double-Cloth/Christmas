import * as T from 'three'
import { common, group, instances, mesh, random, shader, smooth, TAU, uniforms, v } from './shared.js'
import { sphere } from './craft.js'
import { worldVertex } from './materials.js'

const lampVertex=common + /* glsl */ `
  attribute vec4 bulb, flicker;
  varying float intensity;
  varying vec3 n, eye;
  void main(){
    float twinkle=flicker.y==0.?1.:1.+.098*sin(flicker.x+uTime*flicker.y);
    intensity=bulbPower(bulb.w,flicker.z)*twinkle*flicker.w;
    vec3 place=bulb.xyz;
    float size=mix(.89,1.17,fract(flicker.x*3.));
    vec3 q=position*size;
    #ifdef HOLDER
      q.y-=.035;
    #endif
    vec3 p=place+q;
    n=normal;
    eye=cameraPosition-p;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`
const lampFragment=common + /* glsl */ `
  varying float intensity;
  varying vec3 n,eye;
  void main(){
    float f=sat(dot(normalize(n),normalize(eye)));
    #if defined(HOLDER)
      gl_FragColor=vec4(vec3(.044,.026,.013)*(.41+f*intensity)+ice*.059*pow(f,10.),1.);
    #elif defined(GLASS)
      vec3 N=normalize(n);
      vec3 R=reflect(-normalize(eye),N);
      float glint=pow(sat(dot(R,moon)),9.);
      float rim=pow(1.-f,1.74);
      vec3 c=ice*glint+vec3(.54,.29,.108)*intensity*(.29+rim);
      gl_FragColor=vec4(c,sat(.73*glint+.69*rim));
    #else
      vec3 c=mix(vec3(2.16,.75,.094),vec3(8.91,5.89,2.61),smoothstep(.09,.86,f));
      gl_FragColor=vec4(c*intensity,1.);
    #endif
  }
`

const haloVertex=common + /* glsl */ `
  attribute vec4 bulb,flicker;
  varying vec2 radial;
  varying float brightness,star;
  void main(){
    float twinkle=flicker.y==0.?1.:1.+.098*sin(flicker.x+uTime*flicker.y);
    brightness=bulbPower(bulb.w,flicker.z)*twinkle*flicker.w;
    star=step(9.3,bulb.y);
    float width=.305*(.73+.24*flicker.w);
    if(star>.5) {
      float burst=smoothstep(4.48,4.73,uWish)*(1.-smoothstep(5.11,5.97,uWish))*(1.-.8*uStill);
      float gather=smoothstep(.0,.59,uWish)*(1.-smoothstep(4.31,4.54,uWish));
      width=1.39+.77*burst-.75*gather;
      brightness=uStar*(1.1+.89*burst-.45*gather);
    }
    vec4 p=viewMatrix*vec4(bulb.xyz,1.);
    radial=uv*2.-1.;
    p.xy+=position.xy*width;
    p.z+=star>.5?.248:.032;
    gl_Position=projectionMatrix*p;
  }
`

const haloFragment=common + /* glsl */ `
  varying vec2 radial;
  varying float brightness,star;
  void main(){
    float r=length(radial);
    float light=.022*exp(-r*r*3.7)+.18*exp(-r*r*15.)+.28*exp(-r*r*62.);
    if(star>.5){
      float caustic=abs(sin(atan(radial.x,radial.y)*2.5));
      light=.029*exp(-r*r*6.)+.13*exp(-r*r*40.)+.88*exp(-r*r*183.);
      light+=.78*exp(-sq(caustic*r*49.)-r*8.2);
    }
    gl_FragColor=vec4(vec3(1.,.45,.114)*brightness*light*(1.-smoothstep(.75,1.,r)),1.);
  }
`

const sparkVertex=common+/* glsl */`
  attribute float size;
  attribute float strength;
  varying float power;
  void main(){
    vec4 pos=viewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*pos;
    power=strength;
    gl_PointSize=clamp(size*uHeight/-pos.z,1.,154.);
  }
`
const sparkFragment=common+/* glsl */`
  varying float power;
  void main(){
    float d=length(gl_PointCoord-.5)*2.;
    vec3 c=vec3(9.,5.73,2.64)*exp(-d*d*61.)+vec3(.86,.31,.051)*exp(-d*d*5.);
    gl_FragColor=vec4(c*power*(1.-smoothstep(.83,1.,d)),1.);
  }
`
const additive={blending:T.AdditiveBlending,transparent:true,depthWrite:false,depthTest:true}

export function makeLights(scene,plan) {
  const g=group(scene)
  // 建模时按每一小段的参数采样，保证管面经过所有灯座。表演时仍按累计弧长取点。
  const pathForMesh=plan.cord.clone()
  pathForMesh.getPointAt=pathForMesh.getPoint
  pathForMesh.getTangentAt=pathForMesh.getTangent
  const wire=mesh(g,new T.TubeGeometry(pathForMesh,(plan.lights.length-1)*7,.00335,5,false),
    shader(worldVertex,common+/* glsl */`
      varying vec3 n;
      void main(){
        float a=sat(dot(normalize(n),moon));
        gl_FragColor=vec4(vec3(.029,.014,.006)*(.51+2.1*a),1.);
      }
    `))
  const bulb=[],flicker=[]
  for(const {pos,t,phase,power,speed,outer} of plan.lights) {
    bulb.push(...pos,t)
    flicker.push(phase,speed,outer,power)
  }
  const fields={bulb:[bulb,4],flicker:[flicker,4]}
  const bulbs=instances(g,sphere(.0215,9).scale(1,1.18,1),shader(lampVertex,lampFragment),fields)
  const glass=instances(g,sphere(.029,10).scale(1,1.28,1),shader(lampVertex,lampFragment,{},
    {defines:{GLASS:1},transparent:true,depthWrite:false}),fields)
  glass.renderOrder=1
  const socket=instances(g,new T.CylinderGeometry(.016,.013,.037,7),
    shader(lampVertex,lampFragment,{}, {defines:{HOLDER:1}}),fields)
  bulb.push(0,9.442,0,1)
  flicker.push(0,0,1,1)
  const halos=instances(g,new T.PlaneGeometry(1,1),shader(haloVertex,haloFragment,{},additive),fields)
  halos.renderOrder=8

  // 时间只决定路径弧长，不按帧数累计位移。星火和尾迹始终经过同一根铜线。
  const fall=new T.CatmullRomCurve3([
    v(0,9.2,.062), v(.27,8.45,.99),v(-.66,6.76,2.29),v(-.81,4.24,3.14),
    v(.61,1.64,3.51),plan.ascent.getPoint(0),
  ])
  const geom=new T.BufferGeometry()
  const count=72
  const pos=new T.BufferAttribute(new Float32Array(count*3),3)
  const size=new T.BufferAttribute(new Float32Array(count),1)
  const strength=new T.BufferAttribute(new Float32Array(count),1)
  geom.setAttribute('position',pos)
  geom.setAttribute('size',size)
  geom.setAttribute('strength',strength)
  const sparkle=new T.Points(geom,shader(sparkVertex,sparkFragment,{},additive))
  sparkle.renderOrder=9
  sparkle.frustumCulled=false
  g.add(sparkle)
  // 金屑使用极薄的八面体。正面与窄边的亮度随翻转自然交替，共享一份几何体。
  const foil=shader(worldVertex,common+/* glsl */`
    varying vec3 p,n;
    void main(){
      vec3 normal=normalize(n),eye=normalize(cameraPosition-p);
      float key=sat(dot(normal,normalize(vec3(-.43,.51,.76))));
      float rim=pow(sat(dot(reflect(-eye,normal),moon)),6.);
      float flash=pow(sat(dot(normal,eye)),9.);
      vec3 c=mix(vec3(.74,.29,.051),vec3(1.76,1.23,.45),key);
      c+=vec3(3.1,2.4,1.54)*(flash+.71*rim);
      gl_FragColor=vec4(c,1.);
    }
  `)
  const flakes=new T.InstancedMesh(new T.OctahedronGeometry(1),foil,28)
  flakes.instanceMatrix.setUsage(T.DynamicDrawUsage)
  flakes.frustumCulled=false
  const piece=new T.Object3D()
  g.add(flakes)
  const rnd=random(3749)
  const particles=Array.from({length:28},(_,i)=>{
    const a=(i+rnd())*TAU/28
    const s=rnd(.38,1.48)
    return {speed:v(Math.cos(a)*s,Math.sin(a)*s,rnd(-.51,.5)),delay:rnd(0,.23),scale:rnd(.104,.238)}
  })
  function path(t,out) {
    if(t<1.4) return fall.getPointAt(smooth(.6,1.4,t),out)
    return plan.ascent.getPoint(Math.min(1,(t-1.4)/3.1),out)
  }
  const temp=v()
  function update(t,effects=true,reduced=false) {
    halos.visible=effects
    sparkle.visible=effects&&!reduced&&t>.59&&t<5.91
    flakes.visible=sparkle.visible&&t>4.59
    if(!sparkle.visible){
      uniforms.uSpark.value.set(0,-20,0)
      return
    }
    let n=0
    uniforms.uSpark.value.set(0,-20,0)
    if(t<4.641){
      path(t,uniforms.uSpark.value)
      for(let i=0;i<41;i++){
        const s=i/40
        const at=t-s*(.052+.063*(1-smooth(1.4,1.54,t)))
        if(at<.6||at>4.55) continue
        path(at,temp)
        pos.setXYZ(n,temp.x,temp.y,temp.z)
        size.setX(n,i===0?.95:.37-.23*s)
        strength.setX(n,(i===0?1.54:.171)*(1-s)*(1.-smooth(4.5,4.64,t)))
        n++
      }
    }
    let shown=0
    for(const particle of particles) {
      const s=t-4.59-particle.delay
      if(s<0||s>1.02) continue
      const f=1.-(1.-s)**2
      const d=particle.speed
      const visibility=smooth(.0,.074,s)*(1.-smooth(.5,1.01,s))
      if(!visibility)continue
      const length=.169*particle.scale*Math.sqrt(visibility)
      piece.position.set(d.x*f*1.306,9.442+d.y*f*1.28+.294*s-.868*s*s,.224+d.z*f)
      piece.rotation.set(d.x+s*5.77,d.y*3.1+s*6.71,d.x*4.3-s*4.42)
      piece.scale.set(length*.531,length,length*.129)
      piece.updateMatrix()
      flakes.setMatrixAt(shown++,piece.matrix)
      pos.setXYZ(n,piece.position.x,piece.position.y,piece.position.z)
      size.setX(n,particle.scale*1.04)
      strength.setX(n,.277*visibility)
      n++
    }
    flakes.count=shown
    if(shown)flakes.instanceMatrix.needsUpdate=true
    geom.setDrawRange(0,n)
    pos.needsUpdate=size.needsUpdate=strength.needsUpdate=true
  }
  return {g,update,wire,bulbs,socket,halos}
}
