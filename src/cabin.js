import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { common, group, mesh, random, shader, smooth, v } from './shared.js'
import { box, joinParts, sphere } from './craft.js'
import { worldVertex } from './materials.js'

const cabinFragment=common+/* glsl */`
  varying vec3 n,p,local;
  varying vec2 st;
  uniform float shade, miniature, windowId;
  void main(){
    vec3 N=normalize(n);
    float key=sat(dot(N,moon));
    float front=sat(dot(N,normalize(vec3(.4,.68,.84))));
    float micro=noise2(local.xy*vec2(13.,376.)+local.z*18.);
    float knots=fbm(vec2(local.x+local.z,local.y*8.)*6.);
    float grain=.62+.27*micro+.23*knots;
    vec3 ambient=ice*uSky*(.13+.16*front+.07*N.y)+ice*uMoon*key*.38;
    ambient+=miniature*vec3(.29,.21,.14)*(.34+front*.68);
    vec3 light=vec3(1.,.423,.109)*uWindow;
    float bleed=0.;
    bleed+=exp(-sq(length(local-vec3(-.493,.612,.897))*2.1));
    bleed+=exp(-sq(length(local-vec3(.018,1.48,.884))*3.04))*.63;
    bleed+=exp(-sq(length(local-vec3(1.03,.685,.172))*2.47))*.74;
    bleed+=exp(-sq(length(local-vec3(.75,.894,1.018))*4.81))*.69;
    float signal=mix(uHearth,uHome,miniature);
    float warmth=bleed*(.41+.67*signal);
    if(miniature>.5&&uStory>40.&&uStory<45.5)warmth*=smoothstep(43.77,44.62,uStory);
    vec3 lumber=vec3(.257,.105,.048)*grain*(.74+.42*knots);
    vec3 C=lumber*(ambient+light*warmth*1.8);
    if(shade==1.) C*=.32;
    if(shade<2.){
      float eave=2.026-.812*abs(local.x)-local.y;
      C*=mix(.41,1.,smoothstep(.052,.43,eave));
      C*=mix(.71,1.,smoothstep(.033,.296,local.y));
      C*=.77+.23*smoothstep(.035,.131,abs(abs(local.x)-.95));
    }
    if(shade==2.) {
      float crystals=noise2((local.xz+local.y*.5)*131.);
      C=uSnow*(ambient*(.83+.31*crystals)+light*warmth*.68);
      C+=miniature*vec3(.137,.121,.11)*(.32+.68*front);
    }
    if(shade==3.) C=vec3(.14,.126,.109)*ambient*(.57+knots);
    if(shade==4.) {
      float lit=smoothstep(.148+.194*windowId,.332+.194*windowId,signal);
      float low=1.-smoothstep(.72,1.51,local.y);
      float dark=miniature>.5 ? .621 : .424;
      if(miniature>.5&&uStory>=40.&&uStory<45.231)dark=.043+.578*smoothstep(44.81,45.231,uStory);
      float on=(dark+lit*mix(.74,.81,miniature))*(.781+.329*low);
      float pane=1.-.32*length(st-.5);
      C=light*on*pane*(.84+.36*st.y);
      C+=vec3(1.,.78,.31)*sat((st.y-.58)*2.)*on*.48*uWindow;
    }
    if(miniature<.5) {
      vec3 wood=C*.46, haze=mist(wood,p);
      C=shade==4.?mix(mist(C,p),C,.81):mix(haze,wood,.49);
    }
    gl_FragColor=vec4(min(C,vec3(1.64)),1.);
  }
`

export function cabin(parent,miniature) {
  const frame=group(parent)
  const wall=group(frame),eaves=group(frame),flue=group(frame),windows=group(frame)
  const panels=[group(frame),group(frame)]
  const doorway=group(frame),door=group(frame)
  let root=wall
  const rnd=random(31)
  const mat=(shade,id=0)=>shader(worldVertex,cabinFragment,{
    shade:{value:shade},miniature:{value:miniature?1:0},windowId:{value:id},
  })
  const oak=mat(0), trim=mat(1), powder=mat(2), stone=mat(3)
  const panes=Array.from({length:4},(_,i)=>mat(4,i))
  function block(parent,x,y,z,w,h,d,m,rounded=0) {
    return mesh(parent,rounded?new RoundedBoxGeometry(w,h,d,2,rounded):box(w,h,d),m,v(x,y,z))
  }
  block(root,0,.43,0,2.02,1.46,1.69,trim)
  block(root,0,.016,0,2.13,.23,1.78,stone,.018)
  for(let i=0;i<18;i++){
    const y=.14+i*.109
    const half=Math.min(1.05,Math.max(.039,(2.048-y)/.809))
    for(const s of [-1,1]){
      block(root,0,y,s*.849,half*2,.103,.084,oak,.013)
      if(y<1.19) block(root,s*1.006,y,0,.093,.104,1.85,oak,.015)
    }
  }
  for(const x of [-1,1]) for(const z of [-1,1]) {
    block(root,x*.972,.646,z*.868,.112,1.272,.118,trim,.009)
  }

  // 屋面、檐口及积雪分别成形，脊线和烟囱均在远近两版间共用。
  for(const sign of [-1,1]) {
    const roof=group(panels[sign>0?1:0],v(sign*.622,1.572,0))
    roof.rotation.z=-sign*.68
    block(roof,0,0,0,1.664,.138,2.211,trim,.023)
    block(roof,0,.101,0,1.719,.154,2.269,powder,.072)
    for(const side of [-1,1]) {
      block(roof,0,-.012,side*1.11,1.69,.086,.068,oak,.018)
      for(let i=0;i<11;i++){
        const x=-.78+i*.155
        const q=mesh(roof,sphere(1,9),powder,v(x,.094,side*1.097))
        q.scale.set(rnd(.098,.18),rnd(.051,.086),rnd(.041,.063))
      }
    }
    for(let i=0;i<14;i++) {
      const r=rnd(.047,.096)
      const clump=mesh(roof,sphere(1,8),powder,v(.813*sign,.089,-.999+i*.15))
      clump.scale.set(.067,r,rnd(.085,.146))
    }
    block(eaves,sign*.886,1.19,0,.114,.109,2.225,oak,.014)
  }
  block(eaves,0,2.148,0,.25,.128,2.293,powder,.054)
  root=flue
  block(root,.649,1.856,-.263,.299,.87,.32,stone,.019)
  for(let i=0;i<6;i++){
    block(root,.649,1.78+i*.079,-.263,.307,.067,.329,i%2===0?oak:stone,.011)
  }
  block(root,.649,2.286,-.263,.372,.116,.371,trim,.021)
  block(root,.649,2.349,-.263,.39,.094,.392,powder,.044)

  function windowAt(x,y,z,w,h,yaw) {
    const frame=group(windows,v(x,y,z))
    frame.rotation.y=yaw
    block(frame,0,0,0,w+.093,h+.099,.063,trim,.014)
    for(let j=0;j<2;j++) for(let i=0;i<2;i++) {
      block(frame,(i-.5)*w*.512,(j-.5)*h*.512,.037,w*.451,h*.45,.009,panes[i+2*j])
    }
    block(frame,0,0,.044,w+.033,.023,.031,oak)
    block(frame,0,0,.044,.022,h+.039,.029,oak)
    block(frame,0,-h*.5-.04,.034,w+.14,.054,.136,oak,.008)
    block(frame,0,-h*.5-.005,.082,w+.109,.038,.081,powder,.016)
    block(frame,0,h*.5+.04,.029,w+.121,.048,.118,oak,.006)
  }
  windowAt(-.492,.612,.91,.484,.453,0)
  windowAt(.018,1.48,.916,.279,.316,0)
  windowAt(1.062,.685,.172,.393,.419,Math.PI*.5)
  windowAt(-1.062,.685,-.178,.424,.408,-Math.PI*.5)
  windowAt(0,.653,-.901,.391,.448,Math.PI)
  root=doorway
  block(root,.375,.51,.91,.58,1.009,.078,trim,.019)
  if(miniature)block(root,.376,.498,.952,.421,.815,.006,panes[3])
  root=door
  for(let i=0;i<6;i++)block(root,.194+i*.073,.481,.979,.067,.898,.033,oak,.005)
  block(root,.376,.692,1.004,.237,.224,.023,trim)
  for(const i of [-1,1])for(const j of [-1,1])
    block(root,.376+.053*i,.692+.046*j,1.021,.091,.075,.017,panes[0])
  mesh(root,sphere(.035,9),stone,v(.527,.42,1.021))
  root=doorway
  block(root,.75,.887,.953,.098,.142,.117,panes[3],.017)
  block(root,.75,.974,.953,.138,.032,.151,trim,.014)
  for(let i=0;i<2;i++){
    block(root,.371,.106-.065*i,1.0+.154*i,.773+.18*i,.113,.31,oak,.016)
    block(root,.371,.166-.065*i,1.0+.154*i,.79+.18*i,.045,.311,powder,.018)
  }
  if(!miniature)return joinParts(frame)
  for(const piece of frame.children)joinParts(piece)
  const hinge=v(.152,0,.981)
  frame.userData.pose=(time,open=0)=>{
    const t=time==null||time<40?80:time
    const walls=smooth(42.716,43.307,t)
    wall.visible=walls>0
    wall.scale.y=.03+.97*walls
    wall.rotation.y=(1-walls)*.17
    for(let i=0;i<2;i++) {
      const panel=panels[i]
      const a=1-smooth(43.161+i*.132,43.856+i*.091,t)
      const side=i===0?-1:1
      panel.visible=a<1
      panel.rotation.z=side*a*.234
      panel.position.set(side*a*.186,a*.41,0)
      panel.scale.setScalar(1-.48*a)
    }
    eaves.visible=t>43.658
    eaves.position.y=.142*(1-smooth(43.646,44,t))
    flue.visible=t>43.913
    flue.position.y=-.867*(1-smooth(43.913,44.324,t))
    doorway.visible=door.visible=t>43.15
    windows.visible=t>43.56
    windows.scale.setScalar(.901+.099*smooth(43.56,43.851,t))
    doorway.scale.y=door.scale.y=.07+.93*smooth(43.15,43.49,t)
    door.rotation.y=-1.16*open
    door.position.copy(hinge).applyQuaternion(door.quaternion).negate().add(hinge)
  }
  return frame
}

export function distantHouse(scene){
  const house=cabin(scene,false)
  house.position.set(14.10,.887,-26.45)
  house.rotation.y=-.918
  house.scale.setScalar(1.71)
  return house
}
