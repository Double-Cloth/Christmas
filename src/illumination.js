import * as T from 'three'
import { common, group, instances, mesh, shader, uniforms, up, v } from './shared.js'
import { makeMagic } from './magic.js'
import { sphere } from './craft.js'
import { worldVertex } from './materials.js'

const lampVertex=common + /* glsl */ `
  attribute vec4 bulb, flicker, stem;
  varying float intensity;
  varying vec3 n, eye;
  void main(){
    float twinkle=flicker.y==0.?1.:1.+.098*sin(flicker.x+uTime*flicker.y+uVariant);
    intensity=bulbPower(bulb.w,flicker.z)*(twinkle+.54*glimmer(bulb.xyz))*flicker.w;
    vec3 place=bulb.xyz;
    float size=mix(.89,1.17,fract(flicker.x*3.));
    vec3 q=position*size;
    #ifdef HOLDER
      // 以灯座下端为夹线点，向上延长铜套，灯泡的大小和灯座下端都保持不变。
      q.y-=.029*1.28*size+.004+stem.w*(.5-position.y/.037);
    #endif
    vec3 axis=stem.xyz;
    vec3 x=normalize(cross(axis,abs(axis.z)>.93?vec3(1.,0.,0.):vec3(0.,0.,1.)));
    mat3 basis=mat3(x,axis,cross(x,axis));
    vec3 p=place+basis*q;
    n=basis*normal;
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
    float twinkle=flicker.y==0.?1.:1.+.098*sin(flicker.x+uTime*flicker.y+uVariant);
    brightness=bulbPower(bulb.w,flicker.z)*(twinkle+.77*glimmer(bulb.xyz))*flicker.w;
    star=step(9.3,bulb.y);
    float width=.305*(.73+.24*flicker.w);
    if(star>.5) {
      float burst=uRadiance*(1.-.8*uStill);
      float gather=uBreath;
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
  const bulb=[],flicker=[],stem=[]
  for(const {t,phase,power,speed,outer,center,axis,extension} of plan.lights) {
    stem.push(...axis,extension)
    bulb.push(...center,t)
    flicker.push(phase,speed,outer,power)
  }
  const fields={bulb:[bulb,4],flicker:[flicker,4],stem:[stem,4]}
  const bulbs=instances(g,sphere(.0215,9).scale(1,1.18,1),shader(lampVertex,lampFragment),fields)
  const glass=instances(g,sphere(.029,10).scale(1,1.28,1),shader(lampVertex,lampFragment,{},
    {defines:{GLASS:1},transparent:true,depthWrite:false}),fields)
  glass.renderOrder=1
  const socket=instances(g,new T.CylinderGeometry(.016,.013,.037,7),
    shader(lampVertex,lampFragment,{}, {defines:{HOLDER:1}}),fields)
  stem.push(0,1,0,0)
  bulb.push(0,9.442,0,1)
  flicker.push(0,0,1,1)
  const halos=instances(g,new T.PlaneGeometry(1,1),shader(haloVertex,haloFragment,{},additive),fields)
  halos.renderOrder=8

  const magic=makeMagic(g,plan)
  const leadGeo=new T.BufferGeometry()
  const leadPoints=new T.BufferAttribute(new Float32Array(49*3),3)
  leadPoints.setUsage(T.DynamicDrawUsage)
  leadGeo.setAttribute('position',leadPoints)
  const lead=new T.Line(leadGeo,new T.LineBasicMaterial({color:0xad7340}))
  lead.frustumCulled=false
  g.add(lead)
  const start=v(),p=v()
  function update(t,effects=true,reduced=false,blocking=null,quality=1) {
    magic.update(t,effects,reduced,quality)
    const story=uniforms.uStory.value
    const memory=story>=5&&story<53.3
    const f=memory?blocking?.wire??0:1
    const count=f===0?0:1+Math.floor(f*(plan.lights.length-1))
    const last=Math.floor(f*(plan.lights.length-1)*7)
    wire.geometry.setDrawRange(0,last*5*6)
    for(const part of [bulbs,socket,glass])part.geometry.instanceCount=count
    halos.visible=effects&&(!memory||story>=51.51)
    lead.visible=memory&&story>=34.26&&story<39.81&&!!blocking
    if(lead.visible){
      if(f===0)start.copy(blocking.spool).addScaledVector(up,.28)
      else plan.cord.getPoint(last/((plan.lights.length-1)*7),start)
      const radius=start.distanceTo(blocking.bird)
      for(let i=0;i<49;i++){
        const q=i/48
        p.lerpVectors(start,blocking.bird,q)
        const dip=Math.sin(Math.PI*q)
        p.y-=Math.min(.46,radius*.2)*dip*(1+.19*Math.cos(story*14.))
        p.z+=.045*dip*Math.sin(q*7+story*7.)
        leadPoints.setXYZ(i,p.x,p.y,p.z)
      }
      leadPoints.needsUpdate=true
    }
    if(t>=1.2&&t<3.21) {
      const spark=uniforms.uSpark.value
      if(spark.y>=0)uniforms.uGlint.value.set(spark.x,spark.y,spark.z,1.13)
    }
  }
  return {g,update,wire,bulbs,socket,halos,magic}
}
