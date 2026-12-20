import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { clamp, common, group, instances, mesh, mix, random, shader, smooth, uniforms, v } from './shared.js'
import { joinParts } from './craft.js'
import { landTime, makeWrapping, wrapBounce } from './wrapping.js'
import { slots } from './selection.js'
import { reflection, worldVertex } from './materials.js'
import { fallenNeedles, terrain } from './clearing.js'
import { gifts } from './layout.js'
import { lidTap } from './cast/track.js'
import { handles, uncover } from './cast/carry.js'

const paperFragment=reflection+/* glsl */`
  uniform vec3 dye;
  uniform float deep, sweep, felt;
  void main() {
    vec3 N=normalize(n);
    float key=sat(dot(N,moon));
    float top=sat(N.y);
    float fiber=noise2(st*257.);
    float fold=min(abs(st.y-st.x),abs(st.y-(1.-st.x)));
    float seam=(1.-smoothstep(.0,.014,fold))*(1.-smoothstep(.23,.55,st.y))*(1.-top);
    float foil=smoothstep(.006,.012,fold)*(1.-smoothstep(.012,.026,fold));
    float cord=1.-.43*seam+.14*foil*step(st.y,.31);
    float noise=noise2(st*vec2(42.,194.));
    float pattern=.66+fiber*.28+.117*noise;
    float thread=sin(st.x*379.1+st.y*117.)*cos(st.y*449.3-st.x*76.7);
    pattern+=.031*thread;
    vec3 lamp=vec3(-p.x*.84,1.38-p.y,2.33-p.z);
    float angle=.127+.94*sat(dot(normalize(lamp),N));
    float amber=bulbPower(.042,.85)*.886;
    float heat=landing(p)*1.79+glimmer(p)*.37;
    float candle=boxLight(p);
    float glint=exp(-sq((st.x+.32*st.y-sweep)*16.));
    vec3 light=ice*(.185*uSky+.66*key*uMoon);
    float edge=min(.5-abs(st.x-.5),.5-abs(st.y-.5));
    float foldLight=1.-smoothstep(.0,.026,edge);
    float bounce=exp(-sq((p.y-.054)/.34))*sat(N.z*.62+.58);
    light+=vec3(.433,.627,.97)*(.04+.096*foldLight)*(.54+.46*top)*uMoon;
    light+=fire*(.035+angle*(amber+heat))*1.12;
    light+=fire*amber*bounce*.39+vec3(1.,.71,.396)*candle*(.57+.46*top);
    light+=ice*felt*.17;
    cord=mix(cord,1.,felt);
    float ao=.24+.76*smoothstep(-.024,.294,p.y);
    vec3 C=dye*pattern*light*ao*cord*deep;
    C+=ice*.034*key*key+.029*pow(sat(1.-dot(normalize(cameraPosition-p),N)),3.);
    C+=fire*(.043*foldLight+.011)*angle*amber;
    C+=uGold*(.035+.27*foldLight)*glint+candle*fire*(.027+foldLight*.087);
    C+=felt*(.017+.026*noise)*ice*(.33+top);
    gl_FragColor=vec4(C,1.);
  }
`

const clearSpace=[[-1.63,3.85,-.19],[.86,4.33,.16],[2.25,3.81,.22]]

const cloth={train:'#124632',musicBox:'#711e35',letter:'#74253b',whale:'#103d5e',camera:'#265043',cleats:'#53333d'}

export function clearances({w,h,d}) {
  const width=w-.122,depth=d-.112,height=h-.115
  const scale=Math.min(width,depth/.78,height/.49)
  return {width:width/scale,depth:depth/scale,height:height/scale,scale}
}

function flecks(parent,w,d,index) {
  const rand=random(848+index*271)
  const fall=[]
  for(let i=0;i<52;i++)fall.push(rand(-w*.46,w*.46),rand(-d*.42,d*.42),rand(),rand())
  const age={value:0}
  const material=shader(common+/* glsl */`
    attribute vec4 seed;
    uniform float age;
    varying float alpha;
    void main(){
      float a=age-seed.z*.48-1.84;
      float r=seed.w*6.28+a*2.71+uVariant;
      vec3 pt=vec3(seed.x+.076*sin(r)*a, .04+a*(.726+.42*seed.w-.54*a),seed.y+.17*cos(r)*a);
      alpha=smoothstep(0.,.18,a)*(1.-smoothstep(.3,1.17,a))*(.5+.5*cos(r*3.));
      gl_Position=projectionMatrix*(modelViewMatrix*vec4(pt,1.)+vec4(position.xy,0.,0.));
    }
  `,/* glsl */`
    varying float alpha;
    void main(){gl_FragColor=vec4(1.7,1.15,.47,alpha);}
  `,{age},{blending:T.AdditiveBlending,depthWrite:false,transparent:true})
  const pieces=instances(parent,new T.OctahedronGeometry(.009),material,{seed:[fall,4]})
  return (time,reduced)=>{
    age.value=time
    pieces.visible=!reduced&&time>1.84&&time<3.5
    if(pieces.visible)pieces.geometry.instanceCount=42+Math.round(5+5*Math.sin(uniforms.uVariant.value+index))
  }
}

// 两个提耳共轴。轴座缝在短边外侧，提耳抬起后掌背从下方穿入。
function boxHandles(body,base,spec,index,m) {
  const {pivot,length}=handles(spec,index,0)
  const shaft=group(body,v(pivot.x,pivot.y,0))
  shaft.name='提耳'
  function rod(owner,mat,q,radius,height,across=true) {
    const part=mesh(owner,new T.CylinderGeometry(radius,radius,height,16),mat,q)
    if(across)part.rotation.x=Math.PI/2
  }
  for(const flank of [-1,1]){
    const z=flank*pivot.z
    rod(shaft,m.bronze,v(0,-length,z),.016,.212)
    for(const side of [-1,1]) {
      const edge=z+side*.102
      rod(shaft,m.gold,v(0,-length*.5,edge),.009,length,false)
      rod(shaft,m.gold,v(0,-length,edge),.0173,.022)
      rod(base,m.gold,v(pivot.x,pivot.y,edge),.021,.043)
      const tab=mesh(base,new T.CylinderGeometry(.034,.034,.013,17),m.bronze,
        v(pivot.x-Math.sign(pivot.x)*.013,pivot.y,edge))
      tab.rotation.z=Math.PI*.5
    }
  }
  joinParts(shaft)
  return shaft
}

function parcel(parent,spec,index,m,clearing) {
  const {x,z,yaw,w,d,dye}=spec,h=spec.h+.071
  const [tx,tz,turn]=clearSpace[index]
  const slot=slots[index]
  const origin=v(x,-.137,z), travel=v(tx,terrain(tx,tz)-.087,tz)
  // 相机需要在树与盒盖之间留出站位。三只盒子各自沿雪道向外多滑一段，
  // 在同一取景半径上停下，铰链略偏到镜筒侧后方。
  const photoZ=Math.sqrt(7.12**2-tx**2)
  const photoStage=v(tx,terrain(tx,photoZ)-.087,photoZ)
  const photoAngle=Math.atan2(tx,photoZ)+.31
  const body=group(parent,origin)
  const sweep={value:-1}
  const paper=(deep,base=dye,felt=0)=>shader(worldVertex,paperFragment,{
    dye:{value:new T.Color(base)},deep:{value:deep},sweep,felt:{value:felt},
  })
  const outer=paper(1),cap=paper(1.13),liner=paper(.87,'#542234',1)
  const light={value:0}
  const glow=shader(worldVertex,`
    uniform float intensity;
    void main(){gl_FragColor=vec4(vec3(2.98,1.63,.49)*intensity,1.);}
  `,{intensity:light})
  const round=(to,mat,l,h,b,x,y,z,r=.008)=>mesh(to,new RoundedBoxGeometry(l,h,b,2,r),mat,v(x,y,z))
  const base=group(body)
  const lower=h-.136
  round(base,outer,w,.054,d,0,.027,0,.019)
  round(base,liner,w-.091,.035,d-.083,0,.067,0)
  for(const s of [-1,1]) {
    round(base,outer,w,lower-.016,.046,0,lower*.5+.008,s*(d*.5-.023),.012)
    round(base,outer,.046,lower-.016,d-.089,s*(w*.5-.023),lower*.5+.008,0,.012)
    round(base,liner,w-.088,h-.154,.012,0,h*.5-.019,s*(d*.5-.049))
    round(base,liner,.016,h-.154,d-.109,s*(w*.5-.052),h*.5-.019,0)
    round(base,m.bronze,w-.064,.019,.028,0,h-.104,s*(d*.5-.044))
    round(base,m.bronze,.032,.019,d-.107,s*(w*.5-.043),h-.104,0)
    round(base,m.gold,w-.012,.007,.011,0,lower-.007,s*(d*.5-.006),.003)
    round(base,m.gold,.011,.007,d-.013,s*(w*.5-.006),lower-.007,0,.003)
    round(base,m.gold,.214,.085,.02,s*w*.29,lower-.039,-d*.5-.005)
  }
  const handle=boxHandles(body,base,spec,index,m)
  joinParts(base)
  // 单独做可滑动的榫轴。掀盖前先沿两根铜销上移，避免内衬刮过止口。
  const hinge=group(body,v(0,lower,-d*.5-.014))
  const lid=group(hinge,v(0,0,d*.5+.014))
  const slab=group(lid)
  round(slab,cap,w+.022,.064,d+.019,0,.104,0,.016)
  round(slab,liner,w-.049,.017,d-.056,0,.067,0,.006)
  for(const s of [-1,1]){
    round(slab,cap,w+.022,.11,.024,0,.055,s*(d*.5-.002),.008)
    round(slab,cap,.024,.11,d-.027,s*(w*.5-.001),.055,0)
    round(slab,m.gold,w-.078,.007,.008,0,.057,s*(d*.5-.038),.002)
    round(slab,m.gold,.008,.007,d-.074,s*(w*.5-.039),.057,0,.002)
    const pivot=mesh(slab,new T.CylinderGeometry(.027,.027,.239,16),m.gold,v(s*w*.29,.023,-d*.5-.016))
    pivot.rotation.z=Math.PI/2
    for(let j=0;j<6;j++){
      const u=(j+.5)*Math.PI/12
      const stamp=round(slab,m.bronze,.018,.006,.066,s*(w*.5-.134+.062*Math.sin(u)),.057,
        d*.5-.126+.062*Math.cos(u),.003)
      stamp.rotation.y=u
    }
  }
  joinParts(slab)
  const slides=[]
  for(const s of [-1,1]){
    slides.push(round(body,m.bronze,.139,.095,.014,s*w*.29,lower,-d*.5-.006))
  }
  const seam=round(body,glow,w-.025,.008,d-.027,0,lower+.004,0)
  const dims=clearances(spec)
  const rim=group(body,v(0,h-.096,0))
  const root=group(rim)
  const inside=group(lid,v(0,.055,0))
  // 盖沿由同一块带圆角的盖板决定。让知更鸟的落点跟随铰轴和上移行程。
  root.lidRail=()=>({
    at:lid.localToWorld(v(-w*(slot==='green'?.407:.309),.054,d*.5+.01)),
    rotation:lid.getWorldQuaternion(new T.Quaternion()).multiply(new T.Quaternion().setFromAxisAngle(v(1,0,0),Math.PI/2)),
  })
  inside.rotation.x=Math.PI*.5
  root.scale.setScalar(dims.scale)
  inside.scale.setScalar(dims.scale)
  const wrapping=makeWrapping(body,spec,m)
  const spark=gleamPoint(body,h)
  const dust=flecks(rim,w,d,index)
  const anchor=group(body,v(0,.52*h,0))
  const focus=group(body,v(0,h+.096,0))
  let lining=null
  function update(frame) {
    const {story,work,gift,round,hover,reduced,action}=frame
    const t=story==null||story<5?80:story
    const box=round.boxes[slot]
    const active=gift?.slot===slot
    const age=active?gift.age:0
    const press=hover===slot&&story==null
    const arrival=t-landTime[index]
    const portrait=active&&gift.id==='camera'
    const destination=portrait?photoStage:travel
    const sidestep=portrait&&index<2
    const moving=smooth(sidestep?.313:.048,portrait?1.36:.716,age)
    body.visible=t>=uncover[index]
    body.position.copy(work?.boxes[index]??origin)
    body.position.lerp(destination,moving)
    const pos=body.position
    // 白盒先从红盒左边错开；绿盒避开竖屏时在外沿等候的小兔。
    if(sidestep)pos.x+=(index===0?.846:-.691)*smooth(.026,.51,age)*(1-smooth(.583,1.36,age))
    pos.y+=.068*Math.sin(moving*Math.PI)-.021*h*Math.sin(Math.PI*smooth(.015,.367,age))
    body.rotation.y=mix(yaw,portrait?photoAngle:turn,moving)
    clearing.contact(index,pos.x,pos.z,smooth(-.18,.012,arrival)*Number(body.visible),moving*(destination.z-z))
    const tap=lidTap(action,index)
    const shake=wrapBounce(index,t,tap)
    if(!body.visible)return
    const {side,turn:angle}=handles(spec,index,t)
    handle.rotation.z=side*angle
    body.position.y-=.011*tap
    if(lining!==box.id) {
      lining=box.id
      liner.uniforms.dye.value.set(cloth[lining])
    }
    wrapping(age,shake,box.done,smooth(72.143,72.401,t)*(1-smooth(72.713,73.912,t)))
    sweep.value=age>0?mix(-.186,1.51,smooth(.05,.61,age)):press?.55+.72*Math.sin(frame.time*3.1):-1
    const lift=.089*smooth(1.538,1.79,age)
    const open=smooth(1.834,2.375,age)
    hinge.position.y=lower+lift
    hinge.rotation.x=-1.977*open-.029*Math.sin(open*Math.PI*2)*open
    // 照相时盖板继续绕原铜销向后放平。合盖先等镜筒缩回，再回到共用铰链轨迹。
    if(portrait){
      const tilt=index===1?.397:.263
      hinge.rotation.x-=(Math.PI+tilt-1.977)*smooth(2.19,3.46,age)*(1-smooth(.64,.91,gift.close??0))
    }
    for(const slide of slides)slide.position.y=lower+lift*.55
    const answer=action?.id==='santa'&&action.variant===2&&action.box===slot?
      smooth(2.72,2.974,action.t)*(1-smooth(3.78,4.36,action.t))*(.57+.27*Math.cos(13.86*(action.t-3.17))):0
    seam.visible=age>1.502&&age<1.943||answer>.007
    light.value=smooth(1.499,1.628,age)*(1-smooth(1.753,1.936,age))+answer
    seam.scale.set(1+.044*answer,1+lift*73+1.93*answer,1+.058*answer)
    if(answer>0)uniforms.uParcel.value.set(pos.x,pos.y+lower,pos.z+.27*d,answer*.63)
    seam.position.y=lower+.004+lift*.42
    dust(age,reduced)
    root.visible=inside.visible=active&&age>1.535
    spark.visible=box.done&&age<.62
    spark.rotation.z=frame.time*.7
    if(active){
      const power=.414*smooth(1.512,1.952,age)+.423*light.value
      uniforms.uParcel.value.set(pos.x,pos.y+h-.031,pos.z+.19,power)
    }
  }
  body.rotation.y=yaw
  const platform={point:travel,yaw:turn}
  const photoPlatform={point:photoStage,yaw:photoAngle}
  return {body,hinge,rim,root,lid:inside,anchor,focus,platform,photoPlatform,slot,spec,...dims,update}
}

function gleamPoint(body,h) {
  const star=group(body,v(0,h+.159,.049))
  const hot=shader(worldVertex,`void main(){gl_FragColor=vec4(2.7,1.61,.62,1.);}`)
  for(const axis of [-1,1]){
    const tip=mesh(star,new T.OctahedronGeometry(.061),hot)
    tip.scale.set(.13,1,.13)
    tip.rotation.z=axis<0?Math.PI*.5:0
  }
  return star
}

export function makeGifts(scene,m,clearing) {
  const g=group(scene)
  const packs=group(g)
  const parcels=gifts.map((spec,i)=>parcel(packs,spec,i,m,clearing))
  const boxes=Object.fromEntries(parcels.map(p=>[p.slot,p]))
  fallenNeedles(g,clearing)
  function update(frame){for(const parcel of parcels)parcel.update(frame)}
  return {root:g,packs,boxes,update}
}
