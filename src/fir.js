import * as T from 'three'
import { attribute, common, instances, random, shader, TAU, v } from './shared.js'
import { growFir, makeOcclusion } from './branches.js'
import { stringLights } from './layout.js'

const basis = common + /* glsl */ `
  attribute vec3 origin, axis;
  attribute vec4 traits, lantern;
  attribute vec2 daylight;
  varying vec3 c;
  mat3 localFrame(vec3 z,float tilt) {
    vec3 side=normalize(vec3(z.z+.00001,0.,-z.x));
    vec3 above=cross(z,side);
    vec3 x=side*cos(tilt)+above*sin(tilt);
    return mat3(x,cross(z,x),z);
  }
  float localLight(vec3 pos,vec3 normal) {
    if(lantern.y<0.) return 0.;
    vec3 to=lantern.xyz-pos;
    float d=dot(to,to);
    float lum=max(0.,.0067/(d+.0067)-.028);
    float hemi=.39+.61*sat(dot(normal,normalize(to)));
    return lum*hemi*bulbPower(lantern.w,daylight.y);
  }
`
const needleVertex = basis + /* glsl */ `
  attribute vec3 detail;
  void main(){
    vec3 z=normalize(axis);
    mat3 frame=localFrame(z,traits.y);
    vec3 n=frame*normal;
    vec3 p=origin+axis*position.z+frame*vec3(position.xy,detail.x)*traits.x;
    p+=breeze(p,daylight.y*(.26+.34*position.z+.4*detail.y));
    vec3 eye=normalize(cameraPosition-p);
    float shade=daylight.x, edge=daylight.y;
    float t=detail.y, tip=.3+.7*t;
    float facing=sat(.45+dot(n,moon)*.55);
    float rim=pow(1.-abs(dot(eye,n)),3.);
    float refl=pow(sat(dot(normalize(eye+moon),n)),19.);
    float base=traits.z*detail.z*(.37+.63*edge)*(.52+.48*sat(n.y));
    vec3 pigment=mix(uFir*vec3(.84,1.,.85),uFir*vec3(3.6,1.19,.824),t*t);
    c=pigment*base*(.32+tip*.64)*(.25+edge*.362)*uSky;
    c+=ice*uMoon*shade*(.25+.75*edge)*(
      pigment*base*1.8*facing+tip*(.079*rim+.46*refl+.026*facing*facing));
    c+=(.65+.76*tip)*vec3(.54,.308,.053)*localLight(p,n)*detail.z;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`

const barkVertex = basis + /* glsl */ `
  varying vec3 barkPos;
  void main(){
    vec3 z=normalize(axis);
    mat3 frame=localFrame(z,0.);
    vec3 n=frame*vec3(normal.x,normal.z,normal.y);
    float t=position.y+.5;
    float radius=mix(traits.x,traits.y,t);
    vec2 ring=position.xz*radius;
    vec3 p=origin+axis*t+frame*vec3(ring,0.);
    p+=breeze(p,daylight.y*t*.15*step(radius,.028));
    float f=sat(dot(n,moon));
    float sky=.35+.65*daylight.y;
    float lamp=localLight(p,n);
    c=vec3(.023,.014,.009)*sky*uSky+
      vec3(.066,.058,.049)*uMoon*daylight.x*f + vec3(.62,.184,.044)*lamp;
    c+=vec3(.083,.031,.008)*exp(-sq((p.y-.35)*1.76))*sat(.42+n.z*.63)*bulbPower(.01,.7);
    barkPos=p;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`
const barkFragment = common + /* glsl */ `
  varying vec3 c,barkPos;
  void main(){
    vec2 uv=(barkPos.xz*1.45+vec2(1.,-.75)*barkPos.y*.19)*43.;
    float fiber=fbm(uv+noise2(barkPos.yx*17.)*.81);
    gl_FragColor=vec4(c*(.31+1.76*fiber*fiber),1.);
  }
`

const snowVertex = basis + /* glsl */ `
  varying vec3 world, facing;
  void main() {
    mat3 frame=localFrame(normalize(axis),0.);
    float clump=noise2(4.*position.xz+traits.z)*.39+.784;
    vec3 xyz=vec3(position.xy*traits.xy,position.z*length(axis));
    xyz.y*=position.y<0.?.57:1.;
    vec3 p=origin+frame*xyz*clump;
    p+=breeze(p,daylight.y*.47);
    vec3 n=normalize(frame*vec3(normal.x,normal.y*1.37,normal.z*.69));
    float edge=daylight.y;
    float diff=sat(dot(n,moon)*.68+.31);
    float upper=.23+.77*sat(.45+.55*n.y);
    c=uSnow*ice*(upper*(.087+.225*edge+.072*daylight.x)*uSky
      + 1.12*daylight.x*diff*diff*uMoon);
    c+=fire*localLight(p,n)*1.64;
    world=p;
    facing=n;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`
const snowFragment = common + /* glsl */ `
  varying vec3 c, world, facing;
  void main() {
    vec2 grain=world.xz+world.y*.87;
    float n=noise2(grain*193.);
    float a=noise2(grain*54.);
    vec3 snow=c*(.78+.29*n+.14*a);
    float spark=pow(sat(dot(normalize(facing),normalize(moon+normalize(cameraPosition-world)))),14.);
    snow+=ice*spark*(.06+step(.81,n)*.26);
    gl_FragColor=vec4(snow,1.);
  }
`
const plainFragment = /* glsl */ `
  varying vec3 c;
  void main(){gl_FragColor=vec4(c,1.);}
`

// 横向反卷的针叶，在针尖逐渐收窄。近处增加拱起的中脊和根部转折。
function needles(count,high) {
  const rand=random(734)
  const geo=new T.BufferGeometry()
  const points=[],normals=[],details=[],indices=[]
  function push(p,n,z,d,lum) {
    points.push(p.x,p.y,z)
    normals.push(n.x,n.y,n.z)
    details.push(p.z,d,lum)
    return points.length/3-1
  }
  for(let i=0;i<count;i++){
    const z=(i+rand(.04,.94))/count
    const side=(i%2?-1:1)
    const a=rand(-.44,1.35)
    const taper=1-.27*z**4
    const length=rand(.102,.171)*taper
    const dir=v(side*Math.cos(a),Math.sin(a),rand(.21,.89)+.66*z*z).normalize()
    const width=v(-dir.z,0,dir.x).normalize()
    const baseNormal=dir.clone().cross(width).normalize().negate()
    const turn=rand(-.6,.58)
    width.applyAxisAngle(dir,turn)
    baseNormal.applyAxisAngle(dir,turn)
    const w=rand(.0067,.0108)
    const lum=rand(.856,1.12)
    const point=t=>dir.clone().multiplyScalar(length*t).add(v(0,length*.15*t*t,.014*t*t))
    const rings=high?[0,.28,.68,.9]:[0,.62]
    for(const [j,t] of rings.entries()) {
      const p=point(t)
      const half=w*(.82+.24*Math.sin(t*4.1))
      const n=baseNormal.clone().addScaledVector(dir,-t*.17).normalize()
      const idx=push(p.clone().addScaledVector(width,-half),n.clone().addScaledVector(width,-.25).normalize(),z,t,lum)
      push(p.clone().addScaledVector(width,half),n.clone().addScaledVector(width,.25).normalize(),z,t,lum)
      if(j)indices.push(idx-2,idx-1,idx,idx-1,idx+1,idx)
    }
    const end=push(point(1),baseNormal,z,1,lum)
    indices.push(end-2,end-1,end)
  }
  // 中间细枝也用几何体，拉近后能看到每根松针的着生位置。
  for(let j=0;j<2;j++)for(let k=0;k<4;k++){
    const a=k*TAU/4
    const n=v(Math.cos(a),Math.sin(a),0)
    const b=push(n.clone().multiplyScalar(.009-.006*j),n,j,0,.49)
    if(j===0){
      const next=b-k+(k+1)%4
      indices.push(b,next,b+4,next,next+4,b+4)
    }
  }
  attribute(geo,'position',points,3)
  attribute(geo,'normal',normals,3)
  attribute(geo,'detail',details,3)
  geo.setIndex(indices)
  return geo
}

function batch(parent,model,material,items,occlusion,plan,type) {
  const starts=[],axes=[],traits=[],lamps=[],day=[]
  for(const obj of items) {
    const {a,b,center}=obj
    const origin=type==='snow'?center:a
    const axis=type==='snow'?obj.dir:b.clone().sub(a)
    const p=center??a.clone().lerp(b,.5)
    starts.push(...origin)
    axes.push(...axis)
    if(type==='twig') traits.push(obj.scale,obj.twist,obj.hue,0)
    else if(type==='snow')traits.push(obj.width,obj.height,obj.seed,0)
    else traits.push(obj.r,obj.tip,0,0)
    const bulb=plan.nearest(p)
    if(bulb) lamps.push(...bulb.pos,bulb.t)
    else lamps.push(0,-1,0,0)
    day.push(...occlusion(p))
  }
  return instances(parent,model,material,{
    origin:[starts,3],axis:[axes,3],traits:[traits,4],lantern:[lamps,4],daylight:[day,2],
  })
}

export function makeFir(scene,plan) {
  const {twigs,wood,snow}=growFir(plan)
  Object.assign(plan,stringLights(plan,twigs))
  const shade=makeOcclusion(twigs)
  const bark=shader(barkVertex,barkFragment,{}, {side:T.DoubleSide})
  const needlesMat=shader(needleVertex,plainFragment,{}, {side:T.DoubleSide})
  const frost=shader(snowVertex,snowFragment)
  batch(scene,new T.CylinderGeometry(1,1,1,16,1,false),bark,wood.filter(o=>o.r>.029),shade,plan,'wood')
  batch(scene,new T.CylinderGeometry(1,1,1,5,1,true),bark,wood.filter(o=>o.r<=.029),shade,plan,'wood')
  const flakes=batch(scene,new T.SphereGeometry(1,10,7),frost,snow,shade,plan,'snow')
  const leaves=batch(scene,needles(39,false),needlesMat,twigs,shade,plan,'twig')
  return { twigs,wood,snow,leaves,flakes }
}
