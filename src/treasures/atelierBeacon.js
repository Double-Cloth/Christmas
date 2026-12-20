import * as T from 'three'
import { group, mesh, mix, sequence, shader, smooth, surface, TAU, v } from '../shared.js'
import { joinParts, ring } from '../craft.js'
import { reflection, worldVertex } from '../materials.js'
import { block, cylinder, ellipsoid, halo, pulse } from './atelier.js'

function beacon(parent,m,seed) {
  const base=group(parent)
  const reef=group(base)
  const random=sequence(seed+54)
  for(let i=0;i<11;i++) {
    const a=i*2.4,r=random(.05,.079)
    const boulder=mesh(reef,new T.DodecahedronGeometry(1,1),i%3?m.rock:m.brass,
      v(Math.cos(a)*r,.005,Math.sin(a)*r*.69))
    boulder.scale.set(random(.017,.036),random(.011,.041),random(.014,.028))
    boulder.rotation.y=a
  }
  cylinder(reef,m.navy,.071,.029,0,.014,0,'y',42,.067)
  cylinder(reef,m.brass,.062,.007,0,.032,0)
  joinParts(reef)
  const tiers=[]
  for(let i=0;i<3;i++) {
    const column=group(parent)
    const r=.057-.008*i
    const h=.079
    cylinder(column,m.ivory,r,h,0,0,0,'y',44,r-.004)
    cylinder(column,i===1?m.wine:m.navy,r-.001,.018,0,-.019,0,'y',44,r-.002)
    cylinder(column,m.brass,r,.004,0,-.033,0)
    cylinder(column,m.brass,r-.003,.0031,0,.037,0)
    for(let j=0;j<4;j++){
      const window=group(column)
      window.rotation.y=j*TAU/4+.207*i
      block(window,m.navy,.018,.029,.006,0,.014,r-.003,.002)
      block(window,m.amber,.012,.023,.003,0,.014,r+.0001,.001)
      block(window,m.brass,.014,.002,.004,0,.015,r+.0004)
      block(window,m.brass,.0018,.025,.003,0,.014,r+.0011)
    }
    joinParts(column)
    tiers.push(column)
  }

  const head=group(parent)
  const casing=group(head)
  cylinder(casing,m.navy,.066,.014,0,-.042,0,'y',44)
  cylinder(casing,m.brass,.062,.005,0,-.032,0)
  // 铜栏与灯室筋条分别落在廊板与顶盖上。
  for(let j=0;j<15;j++){
    const a=j*TAU/15
    cylinder(casing,m.brass,.00186,.039,.061*Math.sin(a),-.015,.061*Math.cos(a),'y',9)
  }
  for(const y of [.003,-.016]){
    const link=mesh(casing,ring(.061,.00196,46),m.gold,v(0,y,0))
    link.rotation.x=Math.PI*.5
  }
  for(let j=0;j<8;j++){
    const a=(j+.5)*TAU/8
    cylinder(casing,m.navy,.0023,.073,.035*Math.sin(a),.003,.035*Math.cos(a),'y',9)
  }
  cylinder(casing,m.gold,.042,.008,0,.041,0)
  cylinder(casing,m.wine,.053,.035,0,.062,0,'y',12,.009)
  cylinder(casing,m.navy,.009,.012,0,.084,0)
  ellipsoid(casing,m.brass,0,.096,0,.008,.01,.008,13)
  const vane=group(casing,v(0,.107,0))
  cylinder(vane,m.gold,.0017,.038,0,0,0,'x',10)
  cylinder(vane,m.gold,.007,.012,.021,0,0,'x',4,0)
  block(vane,m.wine,.011,.014,.001,-.018,0,0)
  joinParts(casing)

  const cabin=group(head)
  cylinder(cabin,m.glass,.034,.069,0,.003,0,'y',19)
  ellipsoid(cabin,m.fire,0,.005,0,.018,.028,.018,21)
  const lantern=halo(head,v(0,.008,.035),.157,'#ffcc74')
  const shutter=group(cabin)
  for(const u of [-1,1]){
    const panel=mesh(shutter,new T.CylinderGeometry(.036,.036,.065,9,1,true,
      u*Math.PI*.5-.34,.68),m.brass)
    panel.position.y=.003
  }
  joinParts(shutter)

  const beamMaterial=shader(worldVertex,reflection+/* glsl */`
    uniform float intensity;
    void main(){
      float f=1.-smoothstep(.54,1.,st.x);
      float edge=1.-abs(dot(normalize(n),normalize(cameraPosition-p)));
      vec3 glow=vec3(1.,.72,.27)*(.076+.056*edge+.011*sin(st.y*41.));
      gl_FragColor=vec4(glow*f*intensity,1.);
    }
  `,{intensity:{value:0}},{side:T.DoubleSide,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending})
  const beam=mesh(cabin,surface(31,26,(u,q)=>{
    const a=q*TAU
    return v(Math.cos(a)*(.016+.071*u),Math.sin(a)*(.016+.056*u),u+.021)
  }),beamMaterial)
  beam.renderOrder=6

  function update(frame,sea) {
    const {show,time,close,action,elapsed,hover,reduced}=frame
    const stow=smooth(.348,.683,close)
    const raise=smooth(1.402,1.829,show)*(1-stow)
    base.position.set(-.327,sea.level-.05+.05*raise,-.164)
    let top=base.position.y+.025
    for(const [i,tier] of tiers.entries()) {
      const up=smooth(1.512+i*.187,1.97+i*.189,show)*(1-stow)
      top+=.076*up
      tier.position.set(base.position.x,top-.039,base.position.z)
      tier.visible=up>.013
    }
    head.position.set(base.position.x,top+.048-.118*(1-raise),base.position.z)
    const sweep=smooth(1.844,2.968,show)
    const turn=action==='beacon'?TAU*smooth(0,2.8,elapsed):0
    const final=pulse(sea.t,4.533,5.245,5.368,5.8)
    const strength=smooth(1.928,2.283,show)*(1-smooth(.219,.59,close))
    const light=strength*(1+.23*final+(hover==='beacon'?.42:0))
    const idle=reduced?0:.079*Math.sin(time*.771)
    const angle=2.09-Math.PI*(1-sweep)+turn+.36*final+idle
    cabin.rotation.order='YXZ'
    cabin.rotation.y=angle
    cabin.rotation.x=-.148-.135*final
    const length=Math.min(.727,
      (.485-base.position.x*Math.sign(Math.sin(angle)))/Math.max(.05,Math.abs(Math.sin(angle))),
      (.442-base.position.z*Math.sign(Math.cos(angle)))/Math.max(.05,Math.abs(Math.cos(angle))))
    beam.scale.z=length
    beam.visible=strength>.01
    beamMaterial.uniforms.intensity.value=light
    m.fire.uniforms.emit.value=6.21*light
    m.amber.uniforms.emit.value=1.751*light
    lantern(light*1.13)
  }
  return {head,update}
}

function lunarDial(parent,m,seed) {
  const mount=group(parent)
  const column=cylinder(parent,m.brass,.008,1,.319,0,-.162,'y',17)
  const bracket=group(mount)
  cylinder(bracket,m.navy,.012,.032,0,-.133,0,'y',20)
  cylinder(bracket,m.gold,.014,.006,0,-.149,0,'y',21)
  for(const s of [-1,1]){
    const post=block(bracket,m.gold,.006,.123,.005,s*.037,-.145,0,.002)
    post.rotation.z=-s*.65
  }
  joinParts(bracket)
  const disc=group(mount)
  const wheel=group(disc)
  const rim=group(disc)
  for(const [r,w,z,mat] of [[.121,.0052,0,m.gold],[.126,.0035,0,m.navy],
    [.097,.003,.008,m.brass],[.089,.0014,.014,m.silver]]){
    mesh(rim,ring(r,w,66),mat,v(0,0,z))
  }
  cylinder(rim,m.navy,.123,.014,0,0,0,'z',64)
  const pivot=cylinder(rim,m.brass,.015,.044,0,0,-.022,'z',18)
  pivot.rotation.x=Math.PI*.5
  joinParts(rim)
  for(let j=0;j<60;j++){
    const a=TAU*j/60
    const h=j%5?.008:.015
    const notch=block(wheel,j%5?m.silver:m.gold,.002,h,.003,.108*Math.sin(a),.108*Math.cos(a),.01)
    notch.rotation.z=-a
  }
  cylinder(wheel,m.gold,.009,.004,0,.108,.013,'z',7)
  ellipsoid(wheel,m.wine,0,.108,.016,.005,.005,.002)
  joinParts(wheel)
  const glass=shader(worldVertex,reflection+/* glsl */`
    uniform float phase,rotation,hover;
    void main(){
      vec2 q=local.xy/.094;
      float c=cos(rotation),s=sin(rotation);
      vec2 uv=mat2(c,s,-s,c)*q;
      float grain=noise2(uv*298.);
      float lunar=fbm(5.*uv)+.046*grain;
      vec3 N=normalize(vec3(q,sqrt(sat(1.-dot(q,q)))));
      float lit=smoothstep(-.045,.057,dot(N,vec3(cos(phase),0.,sin(phase))));
      float edge=smoothstep(.77,.994,length(q));
      vec3 cold=vec3(.047,.117,.211)*(.47+.89*lunar);
      vec3 warm=vec3(1.38,1.33,1.117)*(.64+.52*lunar);
      vec3 C=mix(cold,warm,lit);
      C+=vec3(.43,.72,1.)*(edge*.27+.41*hover);
      gl_FragColor=vec4(C,1.);
    }
  `,{phase:{value:0},rotation:{value:0},hover:{value:0}},{side:T.DoubleSide})
  mesh(disc,surface(72,18,(s,t)=>v(.094*Math.cos(s*TAU)*t,.094*Math.sin(s*TAU)*t,
    .009+.012*(1-t*t))),glass)
  const glow=halo(disc,v(0,0,.023),.183,'#c4e5ff')
  const accent=halo(disc,v(-.076,-.076,.017),.063,'#d1f3ff')
  const seedAngle=sequence(seed+58)(.029,.061)
  function update(frame,sea) {
    const {show,close,action,elapsed,hover,state}=frame
    const lift=smooth(1.903,2.945,show)*(1-smooth(.338,.618,close))
    const spin=smooth(.021,.937,sea.t)
    const open=state.fullMoon?smooth(5.954,6.985,show):0
    const restart=action==='moon'&&state.wasFull?1-smooth(.006,.372,elapsed):0
    const full=(action==='moon'?Math.max(spin,restart):open)*(1-smooth(.12,.398,close))
    const hovered=hover==='moon'?1:0
    mount.position.set(.319,mix(-.252,.411,lift),-.162)
    const y=mount.position.y
    column.position.y=(y-.462)*.5
    column.scale.y=y+.462
    disc.rotation.x=mix(-1.259,-.065,lift)
    disc.rotation.y=-.204*lift
    wheel.rotation.z=-.578+lift*.645+full*Math.PI
    glass.uniforms.phase.value=full*Math.PI*.5
    glass.uniforms.rotation.value=seedAngle+wheel.rotation.z
    glass.uniforms.hover.value=hovered
    glow(lift*(.151+.176*full+.34*hovered)*(1-smooth(.34,.578,close)))
    accent(.81*pulse(show,6.061,6.427,6.542,6.984)*(1-close))
  }
  return {disc,update}
}

export function makeBeacon(ctx,m) {
  const tower=beacon(ctx.root,m,ctx.seed)
  const dial=lunarDial(ctx.root,m,ctx.seed)
  return {
    head:tower.head,disc:dial.disc,
    update(frame,sea){
      tower.update(frame,sea)
      dial.update(frame,sea)
    },
  }
}

