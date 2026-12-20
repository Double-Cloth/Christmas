import * as T from 'three'
import { group, mesh, mix, sequence, shader, smooth, surface, TAU, v } from '../shared.js'
import { etching, joinParts, ring } from '../craft.js'
import { reflection, worldVertex } from '../materials.js'
import { localContact, localLight } from './localShadow.js'
import { cylinder, ellipsoid, line, pulse, range, sample } from './atelier.js'

const a=.461,b=.309,hinge=.137
export const seaLevel=.094

export function seaMotion(frame) {
  const {action,elapsed,show,close,reduced,time}=frame
  const t=action==='moon'?elapsed:-1
  const lift=smooth(0,1.01,show)*(1-smooth(.725,1,close))
  const tide=.022*pulse(t,.054,1.033,2.466,4.16)*(1-smooth(0,.33,close))
  const level=mix(-.19,seaLevel,lift)+tide
  const out=smooth(.398,1.207,show)*(1-smooth(.643,.812,close))
  const quiet=1-pulse(t,.992,1.229,1.478,1.941)
  const push=reduced?0:(pulse(t,1.704,2.212,2.23,2.787)+
    pulse(t,3.272,3.62,3.72,4.524))*(1-smooth(.048,.34,close))
  return {t,lift,level,out,phase:reduced?0:time*2.875,quiet,push}
}

function rim(root,m,seed) {
  const stand=group(root)
  const axis=(s,r=1,y=0)=>v(Math.sin(s*TAU)*a*r,y,Math.cos(s*TAU)*b*r)
  const shell=surface(128,16,(s,u)=>{
    const r=1-.059*Math.pow(1-u,2)+.013*Math.sin(u*4)
    return axis(s,r,-.104+.075*u)
  })
  mesh(stand,shell,m.navy)
  for(const [r,y,w,mat] of [[.948,-.096,.007,m.brass],[.985,-.073,.002,m.gold],
    [1.006,-.044,.004,m.ocean],[1,-.027,.005,m.brass]]){
    line(stand,mat,range(86,i=>axis(i/86,r,y)),w,107,true,7)
  }
  const rng=sequence(seed+22)
  for(let j=0;j<52;j++){
    const point=axis(j/52,1.011,-.056)
    const pearl=ellipsoid(stand,j%4?m.mint:m.gold,...point,.0029,.0042,.003,rng(8,12)|0)
    if(j%4===0)pearl.scale.setScalar(1.47)
  }
  // 中部向盒底收成深槽，下潜时不穿过底盘。
  mesh(stand,surface(105,5,(s,u)=>axis(s,mix(.91,.996,u),-.104)),m.blue)
  mesh(stand,surface(105,5,(s,u)=>axis(s,.91,-.104-.147*u)),m.navy)
  const base=cylinder(stand,m.navy,a*.91,.013,0,-.251,0,'y',83)
  base.scale.z=b/a
  joinParts(stand)

  // 反光沿椭圆真实弧面扫过，亮度在闭环两端也连续。
  const glint=shader(worldVertex,reflection+/* glsl */`
    uniform float azimuth,power;
    void main(){
      float d=cos((st.x-azimuth)*6.283);
      float s=power*exp((d-1.)*33.)*(1.-pow(2.*st.y-1.,2.));
      gl_FragColor=vec4(vec3(1.,.71,.31)*s,1.);
    }
  `,{azimuth:{value:0},power:{value:0}},{
    side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  })
  const strip=mesh(root,surface(128,4,(u,t)=>axis(u,1.017,-.058+.036*t)),glint)
  return show=>{
    const f=smooth(.517,1.858,show)
    strip.visible=f>0&&f<1
    glint.uniforms.azimuth.value=f
    glint.uniforms.power.value=3*Math.sin(f*Math.PI)**.37
  }
}

function surfaceWater(){
  return shader(worldVertex,reflection+localContact+/* glsl */`
    uniform float phase,push;
    void main(){
      vec2 s=local.xz;
      vec3 V=normalize(cameraPosition-p);
      float low=sin(s.x*17.+s.y*43.+phase);
      float high=cos(s.x*8.+s.y*99.-phase*1.34);
      float r=sin(length(s-vec2(.07,.01))*57.-phase*1.95);
      vec3 N=normalize(n);
      if(dot(N,V)<0.)N=-N;
      N=normalize(N+vec3(.064*high+.057*r,.013*low,.09*low+.04*high));
      float t=1.-sat(dot(N,V));
      vec3 R=reflect(-V,N);
      vec3 C=mix(vec3(.009,.055,.115),vec3(.032,.23,.277),.48+.25*low+.24*high);
      C+=ice*(.07+.21*t*t+.023*r);
      C+=room(R,.127)*(.15+.53*t*t);
      C+=vec3(.31,.69,.83)*push*pow(abs(r),21.)*.29;
      C+=vec3(.72,.57,.26)*lobe(R,vec3(-.62,.63,-.33),.168);
      C*=mix(1.,localShade(p,N),.81);
      gl_FragColor=vec4(C,.931);
    }
  `,{...localLight,phase:{value:0},push:{value:0}},{transparent:true,side:T.DoubleSide,depthWrite:true})
}

function aprons(root,m) {
  const water=surfaceWater()
  const length=z=>a*Math.sqrt(Math.max(0,1-(z/b)**2))
  const center=mesh(root,surface(127,35,(u,s)=>{
    const z=(2*s-1)*hinge
    return v((2*u-1)*length(z),0,z)
  }),water)
  center.renderOrder=1
  const petals=[-1,1].map(s=>{
    const pivot=group(root,v(0,-.005,s*hinge))
    const rail=group(pivot)
    const point=(u,t)=>{
      const z=mix(hinge,b,1-(1-t)**2)
      return v((2*u-1)*length(z),.005,s*(z-hinge))
    }
    const panel=mesh(pivot,surface(87,24,point),water)
    panel.renderOrder=1
    for(const side of [-1,1]){
      const track=sample(29,t=>point(side===1?1:0,t))
      line(rail,m.brass,track,.0051,37)
      for(const f of [.3,.785]){
        cylinder(rail,m.gold,.006,.081,side*f*length(hinge),.0004,0,'x',13)
      }
    }
    const edge=sample(59,t=>v((2*t-1)*length(hinge),.0008*Math.sin(t*51.),0))
    line(rail,m.ocean,edge,.0037,67)
    joinParts(rail)
    return {s,pivot}
  })
  return ({out,phase,push})=>{
    for(const {s,pivot} of petals)pivot.rotation.x=-s*1.448*(1-out)
    water.uniforms.phase.value=phase
    water.uniforms.push.value=push
  }
}

// 浪片厚边保留银色波峰。回转轴相差约 120°，顶杆的偏心距就是上下起伏的幅度。
function makeWave(root,m,i,seed) {
  const s=i?1:-1
  const w=[.755,.792,.568][i]
  const z=[-.153,.141,.223][i]
  const crest=[.085,.059,.052][i]
  const cradle=group(root,v(0,0,z))
  const leaf=group(cradle)
  const glass=m.waves[i]
  function edge(u,t){
    const phase=u*TAU*(i===1?4.412:3.456)+i*1.31
    const curl=.5+.5*Math.sin(phase)
    const bend=Math.pow(curl,3)*.026*t*t
    const h=crest*(.58+.349*curl+.094*Math.sin(15*u+.71*i))
    const fade=smooth(0,.061,u)*(1-smooth(.94,1,u))
    return v((u-.5)*w+bend*fade,-.011+(h+.011)*t*fade,.011*Math.sin(phase*.56)*t)
  }
  const pane=mesh(leaf,surface(147,7,edge),glass)
  pane.renderOrder=2+i
  const trace=group(leaf)
  line(trace,m.sheen,sample(128,u=>edge(u,1)),.0026,154)
  line(trace,m.mint,sample(128,u=>edge(u,.869)),.0014,154)
  const rnd=sequence(seed+19*i)
  for(let j=0;j<22;j++){
    const u=rnd(.083,.923)
    const p=edge(u,rnd(.53,.881)),r=rnd(.0015,.0038)
    ellipsoid(trace,j%3?m.silver:m.sheen,...p,r,r,r,8)
  }
  joinParts(trace)
  const axis=group(cradle,v((i===1?-.428:.428)*w,-.008,0))
  cylinder(axis,m.brass,.021,.012,0,0,0,'z',24)
  cylinder(axis,m.navy,.018,.013,0,0,0,'z',24)
  cylinder(axis,m.gold,.005,.018,0,.011,0,'z',14)
  const star=mesh(axis,etching(.012),m.gold,v(0,0,.007))
  star.rotation.z=.111*i
  joinParts(axis)
  return (frame,o)=>{
    const {show,close}=frame
    const lift=smooth(.693+.139*i,1.305+.119*i,show)*(1-smooth(.459+.029*i,.646+.029*i,close))
    const a=o.phase+TAU*i/3
    const height=Math.cos(a)*.0087*o.quiet
    axis.rotation.z=a
    leaf.position.set(-Math.sin(a)*.011*o.quiet,height+.014*o.push,0)
    leaf.rotation.x=s*(1-lift)*1.439+s*.176*o.push
    cradle.position.z=z+s*.023*o.push
    cradle.visible=lift>.007
  }
}

function buoy(root,m) {
  const o=group(root)
  cylinder(o,m.silver,.029,.064,0,.021,0,'y',24,.011)
  cylinder(o,m.wine,.025,.015,0,.015,0,'y',25,.021)
  cylinder(o,m.brass,.011,.022,0,.058,0,'y',14,.008)
  mesh(o,ring(.013,.0026,17),m.silver,v(0,.081,0))
  const base=mesh(o,ring(.027,.0047),m.navy,v(0,.004,0))
  base.rotation.x=Math.PI*.5
  joinParts(o)
  return (frame,sea)=>{
    const {show,close}=frame
    const t=sea.t
    const lift=smooth(.94,1.592,show)*(1-smooth(.419,.653,close))
    const roll=pulse(t,2.211,2.441,2.475,3.122)+pulse(t,3.632,3.986,4.011,4.733)
    const sway=sea.quiet*Math.sin(sea.phase-1.621)
    o.position.set(.346,-.089+.103*lift+.0087*sway+.018*roll,.121)
    o.rotation.z=sway*.151+.612*roll
    o.rotation.x=sway*.093
    o.visible=lift>.012
  }
}

export function makeSea(ctx,m) {
  const {root,seed}=ctx
  const ocean=group(root)
  const reflection=rim(ocean,m,seed)
  const deck=aprons(ocean,m)
  const rods=range(3,i=>{
    const a=i*TAU/3
    return cylinder(root,m.brass,.017,1,Math.sin(a)*.284,0,Math.cos(a)*.191,'y',16)
  })
  const setWaves=range(3,i=>makeWave(ocean,m,i,seed))
  const mark=buoy(ocean,m)
  return (frame,sea)=>{
    ocean.position.y=sea.level
    const y=sea.level-.11
    for(const rod of rods){
      rod.position.y=(y-.466)*.5
      rod.scale.y=y+.466
    }
    reflection(frame.show)
    deck(sea)
    for(const move of setWaves)move(frame,sea)
    mark(frame,sea)
  }
}

