import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { common, group, mesh, random, shader, smooth, v } from './shared.js'
import { box, joinParts, sphere } from './craft.js'
import { worldVertex } from './materials.js'

// 以屋门的局部坐标计算光带，门向右内侧旋开。门外两阶与球内的雪共用边界。
export const porchLight=/* glsl */`
  uniform float doorAngle;
  float spill(vec2 point) {
    float lengthwise=max(0.,point.y-.88);
    float width=.43*(1.-cos(doorAngle))+.147*sin(doorAngle);
    float spread=lengthwise*.19;
    float penumbra=.008+lengthwise*.048;
    float left=.154-spread*.46;
    float right=min(.596,.154+width)+spread*1.18;
    float lit=smoothstep(left-penumbra,left+penumbra,point.x);
    lit*=1.-smoothstep(right-penumbra,right+penumbra,point.x);
    return lit*smoothstep(.0,.093,doorAngle)*exp(-sq(lengthwise*1.25));
  }
`

const cabinFragment=common+porchLight+/* glsl */`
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
      // 窗框远小于一个像素时，多重采样的像素中心可能落在三角形外面。
      vec2 uv=clamp(st,0.,1.);
      float pane=1.-.32*length(uv-.5);
      C=light*on*pane*(.84+.36*uv.y);
      C+=vec3(1.,.78,.31)*sat((uv.y-.58)*2.)*on*.48*uWindow;
    }
    if(miniature>.5) {
      float room=exp(-sq(length((local-vec3(.288,.635,-.073))*vec3(2.21,1.68,1.78))));
      if(shade==5.) {
        C=lumber*(vec3(.42,.29,.21)+light*(.87+3.32*room));
        C*=.72+.28*abs(dot(N,normalize(vec3(.3,1.,.48))));
        C*=.54+.46*smoothstep(.018,.25,local.z+.542);
        if(local.y<.204){
          vec2 legs=abs(local.xz-vec2(.288,-.118))-vec2(.161,.106);
          C*=1.-.72*exp(-sq(length(legs)*18.));
          C*=1.-.45*exp(-sq(length((local.xz-vec2(.288,-.118))*vec2(3.9,5.1))));
          C+=light*.63*spill(vec2(local.x,.9))*smoothstep(.41,.86,local.z);
        }
      }
      if(shade==6.){
        float shine=pow(sat(dot(N,normalize(cameraPosition-p+vec3(-.4,.53,.27)))),23.);
        C=vec3(.512,.226,.043)*(.24+ambient+light*(.53*signal+.48*room)+shine*1.43);
      }
      if(shade==7.){
        float rib=.93+.066*cos(st.x*100.531);
        C=light*vec3(1.93,2.17,2.51)*(.62+.58*signal+.16*N.y)*rib;
      }
      if(shade==8.)C=vec3(.314,.042,.017)*(.49+grain*room);
      if(local.z>.864&&local.y<.21) {
        float beam=spill(local.xz);
        C+=vec3(1.,.505,.146)*uWindow*beam*(.18+.86*sat(N.y));
      }
    }
    if(miniature<.5) {
      vec3 wood=C*.46, haze=mist(wood,p);
      C=shade==4.?mix(mist(C,p),C,.81):mix(haze,wood,.49);
    }
    gl_FragColor=vec4(min(C,vec3(1.64)),1.);
  }
`

export function cabin(parent,miniature,doorAngle={value:0}) {
  const frame=group(parent)
  const wall=group(frame),eaves=group(frame),flue=group(frame),windows=group(frame)
  const panels=[group(frame),group(frame)]
  const doorway=group(frame),door=group(frame)
  let root=wall
  const rnd=random(31)
  const mat=(shade,id=0)=>shader(worldVertex,cabinFragment,{
    shade:{value:shade},miniature:{value:miniature?1:0},windowId:{value:id},doorAngle,
  })
  const oak=mat(0), trim=mat(1), powder=mat(2), stone=mat(3)
  const panes=Array.from({length:4},(_,i)=>mat(4,i))
  function block(parent,x,y,z,w,h,d,m,rounded=0) {
    return mesh(parent,rounded?new RoundedBoxGeometry(w,h,d,2,rounded):box(w,h,d),m,v(x,y,z))
  }
  // 小屋留出整间进深，洞口从内墙贯通到最后一层原木。
  function frontWall(y,z,half,h,d,material,r=0) {
    if(!miniature||y-h*.5>=1.008||y+h*.5<=.187) {
      block(wall,0,y,z,2*half,h,d,material,r)
      return
    }
    for(const [a,b] of [[-half,.144],[.608,half]])
      block(wall,(a+b)*.5,y,z,b-a,h,d,material,r)
  }
  if(miniature){
    block(root,0,.619,-.803,2.02,1.116,.084,trim)
    for(const s of [-1,1])block(root,s*.964,.616,0,.09,1.12,1.63,trim)
    frontWall(.541,.807,1.01,.966,.076,trim)
    block(root,0,1.12,.807,1.01*2,.208,.076,trim)
  }else block(root,0,.43,0,2.02,1.46,1.69,trim)
  block(root,0,.016,0,2.13,.23,1.78,stone,.018)
  for(let i=0;i<18;i++){
    const y=.14+i*.109
    const half=Math.min(1.05,Math.max(.039,(2.048-y)/.809))
    for(const s of [-1,1]){
      if(s===1)frontWall(y,.849,half,.103,.084,oak,.013)
      else block(root,0,y,-.849,half*2,.103,.084,oak,.013)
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
  const hinge=v(.59,0,.846)
  if(miniature) {
    const pine=mat(5),brass=mat(6),light=mat(7),wool=mat(8)
    // 地板沿进深铺，墙板横铺。一小盏有铜座和布罩的桌灯照亮地毯与背墙。
    for(let i=0;i<12;i++) {
      block(root,-.825+i*.15,.167,.107,.148,.042,1.496,pine,.004)
      block(root,0,.207+i*.085,-.551,1.827,.081,.041,pine,.005)
    }
    for(const x of [-.625,.475])block(root,x,.686,-.501,.048,1.002,.059,oak,.006)
    block(root,.344,.19,.42,.519,.004,.514,wool)
    for(const edge of [-1,1])block(root,.344,.192,.42+edge*.216,.481,.002,.009,brass)
    const table=.288
    block(root,table,.441,-.118,.41,.041,.309,oak,.008)
    for(const x of [-1,1])for(const z of [-1,1])
      block(root,table+x*.161,.305,-.118+.106*z,.038,.236,.038,trim,.004)
    const disc=(x,y,z,top,base,h,m)=>mesh(root,new T.CylinderGeometry(top,base,h,24),m,v(x,y,z))
    disc(table,.479,-.073,.061,.086,.035,brass)
    disc(table,.549,-.073,.014,.023,.119,brass)
    disc(table,.665,-.073,.074,.119,.144,light)
    disc(table,.594,-.073,.122,.121,.009,brass)
    disc(table,.736,-.073,.076,.076,.008,brass)
    // 门洞净宽 .446。门轴固定在里侧，门板和把手只向屋里摆，避开门外台阶。
    for(const x of [.114,.636])block(root,x,.566,.87,.076,.916,.173,trim,.007)
    block(root,.375,1.049,.87,.618,.086,.173,trim,.008)
    block(root,.375,.163,.859,.454,.052,.139,oak,.005)
    for(const y of [.37,.811]){
      disc(hinge.x,y,hinge.z,.005,.005,.116,brass)
      block(root,.61,y,.846,.038,.098,.009,brass)
      block(door,.558,y,.849,.061,.061,.008,brass)
    }
    block(door,.375,.599,.871,.425,.799,.038,trim,.006)
    for(let i=0;i<6;i++)block(door,.199+i*.0704,.599,.899,.067,.795,.019,oak,.003)
    block(door,.375,.743,.916,.272,.234,.018,trim,.006)
    for(const i of [-1,1])for(const j of [-1,1])
      block(door,.375+.059*i,.743+.05*j,.929,.098,.08,.009,panes[0])
    block(door,.229,.501,.917,.051,.094,.018,brass,.006)
    mesh(door,sphere(.032,12),brass,v(.229,.512,.95))
    block(root,.75,.919,.931,.042,.203,.098,trim,.004)
    block(root,.75,.887,.978,.093,.133,.088,panes[0],.009)
    for(const side of [-1,1]){
      block(root,.75+side*.048,.887,1.023,.008,.145,.009,brass)
      block(root,.75,.887+side*.073,.978,.12,.017,.127,brass,.004)
    }
    disc(.75,.994,.978,.023,.092,.059,trim)
    mesh(root,sphere(.019,10),brass,v(.75,1.031,.978))
    for(const [x,z,y] of [[.302,1.042,.187],[.43,1.246,.122]]){
      const step=mesh(root,sphere(1,12),stone,v(x,y,z))
      step.scale.set(.029,.004,.052)
      step.rotation.y=x<.35?-.153:.153
      for(const side of [-1,0,1]){
        const toe=mesh(root,sphere(1,9),stone,v(x+.022*side,y,z-.052-.009*(1-Math.abs(side))))
        toe.scale.set(.009,.004,.012)
      }
    }
  }else{
    block(root,.375,.51,.91,.58,1.009,.078,trim,.019)
    for(let i=0;i<6;i++)block(door,.194+i*.073,.481,.979,.067,.898,.033,oak,.005)
    block(door,.376,.692,1.004,.237,.224,.023,trim)
    for(const i of [-1,1])for(const j of [-1,1])
      block(door,.376+.053*i,.692+.046*j,1.021,.091,.075,.017,panes[0])
    mesh(door,sphere(.035,9),stone,v(.527,.42,1.021))
    block(root,.75,.887,.953,.098,.142,.117,panes[3],.017)
    block(root,.75,.974,.953,.138,.032,.151,trim,.014)
  }
  for(let i=0;i<2;i++){
    const depth=miniature?.202:.31
    const z=miniature?1.037+.193*i:1+.154*i
    block(root,.371,.106-.065*i,z,.773+.18*i,.113,depth,oak,.016)
    block(root,.371,.166-.065*i,z,.79+.18*i,.045,depth+.001,powder,.018)
  }
  if(!miniature)return joinParts(frame)
  for(const piece of frame.children)joinParts(piece)
  door.name='入户门'
  doorway.name='门廊与室内'
  group(doorway,v(.75,.887,1.022)).name='门灯'
  group(doorway,hinge).name='门轴'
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
    doorAngle.value=1.438*open
    door.rotation.y=-doorAngle.value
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
