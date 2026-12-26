import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { gifts } from './layout.js'
import { trunkPoint } from './branches.js'
import { attribute, common, mesh, random, shader, smooth, surface, TAU, v } from './shared.js'

const skyVertex = /* glsl */ `
  varying vec3 direction;
  void main(){
    direction=position;
    gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    gl_Position.z=gl_Position.w;
  }
`
const skyFragment = common + /* glsl */ `
  varying vec3 direction;
  void main(){
    vec3 d=normalize(direction);
    vec2 p=d.xz/(.45+d.y*.45);
    float n=fbm(p*4.+1.);
    float drift=fbm(p*9.-n*2.);
    float h=d.y+.062*(n-.45)+.042*(drift-.48);
    vec3 night=mix(uNight*1.29,uNight*.51,smoothstep(.019,.34,h));
    float cloud=exp(-sq((h+.014)*7.8));
    vec3 air=mix(vec3(.014,.049,.112),vec3(.052,.121,.232),smoothstep(.15,.9,drift));
    vec3 c=mix(night,air,cloud);
    c+=ice*pow(max(0.,dot(d,normalize(vec3(-.86,.42,-.71)))),15.)*.015;
    vec2 grid=p*147.;
    float id=hash21(floor(grid));
    float size=length(fract(grid)-.5);
    c+=ice*(1.-smoothstep(0.,.21,size))*step(.996,id)*smoothstep(.06,.25,h)*.18;
    gl_FragColor=vec4(c*uSky,1.);
  }
`

const noiseTable = new Float32Array(256*256)
const r = random(204)
for (let i = 0; i < noiseTable.length; i++) noiseTable[i] = r(-1, 1)
function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z)
  const dx = smooth(0, 1, x - ix), dz = smooth(0, 1, z - iz)
  const a = ((iz & 255) << 8), b = (((iz + 1) & 255) << 8)
  const j = ix & 255, k = (ix + 1) & 255
  return (1 - dz) * (noiseTable[a+j]*(1-dx) + noiseTable[a+k]*dx)
      + dz * (noiseTable[b+j]*(1-dx) + noiseTable[b+k]*dx)
}

export function terrain(x, z, drifts=null) {
  const d = Math.hypot(x, z)
  const ridge = smooth(4, 19, d)
  const base = (1.17 + .65 * Math.sin(x * .22 - z * .08) + noise(x*.11, z*.11)*1.38
    + noise(x*.32, z*.32)*.46 + noise(x*.67,z*.67)*.18) * ridge
  const bank = smooth(19, 56, d) * (3.4 + noise(x*.042+5,z*.042)*5 + Math.sin(z*.15))
  const close = (noise(x*1.3,z*1.3)*.048+noise(x*2.7,z*2.7)*.026+noise(x*7,z*7)*.011)
  const hummock=(noise(x*1.02,z*1.11)+noise(x*3.64,z*3.27)*.26+noise(x*6,z*7)*.074)
  const trough=Math.exp(-((x*.68)**2+((z-2.43)*.59)**2))
  const apron=Math.exp(-Math.pow((d-3.93)/1.56,2))*(.134+.153*hummock)*(1.-trough*.86)
  const snowdrift=smooth(4,10,Math.abs(x))*(1.-smooth(12,29,d))*(.61+noise(x*.39,z*.56)*.57+.31*Math.sin(x*.68+z*1.33))
  let powder=0
  if(d<4.52)for(const [index,box] of gifts.entries()){
    const u=x-box.x, w=z-box.z
    const c=Math.cos(box.yaw), s=Math.sin(box.yaw)
    const a=Math.abs(c*u-s*w)-box.w*.5
    const b=Math.abs(s*u+c*w)-box.d*.5
    const edge=Math.hypot(Math.max(0,a),Math.max(0,b))+Math.min(Math.max(a,b),0)
    const drift=.067+.028*noise(x*4.3,z*4.1)+.016*noise(x*9.,z*9.)
    const h=drift*Math.exp(-((edge+.046)**2)/.035)
    powder=Math.max(powder,h)
    if(drifts)drifts[index]=h
  }
  // 在可环绕的内圈压低过陡的雪坡，留出朝向树脚的视线，越过林缘再逐渐升高。
  const slope=base+bank+snowdrift
  const start=d*(.067+.011*noise(x*.14,z*.107))
  const room=.036*d
  let land=slope
  if(d>4&&slope>start) {
    const rounded=start+room*Math.tanh((slope-start)/room)
    land+=(rounded-slope)*smooth(4,8,d)*(1.-smooth(33,48,d))
  }
  // 雪沟从林缘弯到屋前，留出能从兔子眼高看清四格窗的视线。
  const glade=smooth(11,17,-z)*(1-smooth(21,26,-z))*Math.exp(-(((x+.5*z+.59)/2.54)**2))
  let height=land*(1-.59*glade)+close*(1.-.64*trough)+apron+powder+.308*Math.exp(-d*d*1.99)-.015
  // 林间的鹿径被往来的蹄子踩实，跨过雪沟时保持缓坡。地面、蹄底和蹄印都取同一高度。
  if(x>3.37&&d<29) {
    const across=z+.82*(x-7)+.035*Math.max(0,d-10)**2
    const road=smooth(3.37,4.073,x)*(1-smooth(24,29,d))*(1-smooth(1.74,4.37,Math.abs(across)))
    const grade=.107+1.014*smooth(4.65,14.62,d)-.278*smooth(16.32,23,d)
    height+=road*((grade-height)*.928+.17*close)
  }
  return height
}

// 用种子所在处的雪面反求树轴交点，松果、光点、压窝和嫩芽始终指向同一处。
export const seedRoot=trunkPoint(.32)
for(let i=0;i<12;i++){
  const y=terrain(seedRoot.x,seedRoot.z)
  if(y===seedRoot.y)break
  seedRoot.copy(trunkPoint(y))
}
export const coneContact=new T.Vector4(0,0,0,0)
export const seedContact=new T.Vector4(0,0,0,0)
export const chips=Array.from({length:9},()=>new T.Vector4(0,0,0,0))
export const seedBed=new T.Vector4(0,0,0,0)
export function snowRise(t,target=new T.Vector4()){
  const pit=smooth(9.993,10.294,t)*(1-smooth(10.358,10.668,t))
  const crown=smooth(10.352,10.684,t)*(1-smooth(10.724,11.104,t))
  const rim=smooth(10.519,10.831,t)*(1-smooth(11.319,13.147,t))
  const split=smooth(10.592,10.798,t)*(1-smooth(11.486,12.83,t))
  return target.set(pit,crown,rim,split)
}
// 滚落的种子和碎雪取样同一条雪面剖面。第四个分量打开根颈处的裂口。
export function snowAt(x,z,bed) {
  const u=x-seedRoot.x,w=z-seedRoot.z
  const r=Math.hypot(u,w)*(1+.083*Math.sin(45*u+63*w)+.057*Math.sin(82*u-37*w))
  const dent=1-smooth(0,.063,r)
  const cap=1-smooth(.005,.093,r)
  const rim=smooth(.014,.046,r)*(1-smooth(.046,.101,r))
  const opening=1-smooth(.005,.027,r)
  return terrain(x,z)-.023*dent*bed.x+.032*cap*bed.y+.012*rim*bed.z-.026*opening*bed.w
}

// 世界坐标取木篮底部中心。压力由实际拖行和踏板着力决定，暂停和跳转时无需保留上一帧。
export const basketPressure = new T.Vector4(0,0,0,0)
const snowVertex = /* glsl */ `
  attribute vec3 drifts;
  #ifdef FALLEN_NEEDLE
    attribute float offsetY;
    attribute vec3 driftsB,driftsC;
  #endif
  uniform vec3 pressure;
  uniform vec4 basket;
  uniform float parcels;
  uniform vec3 root;
  uniform vec4 bed;
  uniform float uStory;
  varying vec3 p, norm;
  // 月光与天光的正交影图会跨帧复用，只烘焙原雪坡。礼盒雪唇、种窝和篮底随当前画面受力。
  float press(vec3 drift,bool live){
    vec3 h=live?drift*pressure*parcels:vec3(0.);
    return max(h.x,max(h.y,h.z))-max(drift.x,max(drift.y,drift.z));
  }
  float profile(vec2 p){
    float r=length(p)*(1.+.083*sin(45.*p.x+63.*p.y)+.057*sin(82.*p.x-37.*p.y));
    vec4 shape=vec4(1.-smoothstep(0.,.063,r),1.-smoothstep(.005,.093,r),
      smoothstep(.014,.046,r)*(1.-smoothstep(.046,.101,r)),1.-smoothstep(.005,.027,r));
    return dot(shape*vec4(-.023,.032,.012,-.026),bed);
  }
  void main(){
    p=position; norm=normal;
    bool live=projectionMatrix[3][3]<.5;
    p.y+=press(drifts,live);
    #ifdef FALLEN_NEEDLE
      // 礼盒边缘的雪堆可能相交，先分别求三个顶点的受压高度，再插值。
      p.y+=press(driftsB,live)+press(driftsC,live)-offsetY;
    #endif
    if(live&&uStory>9.99&&uStory<13.15){
      vec2 offset=p.xz-root.xz;
      if(length(offset)<.122){
        p.y+=profile(offset);
        vec2 e=vec2(.002,0.);
        norm.x-=(profile(offset+e)-profile(offset-e))/.004;
        norm.z-=(profile(offset+e.yx)-profile(offset-e.yx))/.004;
        norm=normalize(norm);
      }
    }
    if(live&&basket.w>0.){
      vec2 d=(p.xz-basket.xz)/vec2(.324,.251);
      float r2=dot(d,d);
      if(r2<1.96){
        // 顺着椭圆形篮底压实粉雪，在外沿推起低矮的雪唇。外围仍接原来的坡面。
        float w=(1.-smoothstep(.68,1.51,r2))*min(1.,basket.w);
        float lip=smoothstep(.63,1.04,r2)*(1.-smoothstep(1.04,1.89,r2));
        p.y=mix(p.y,basket.y+.001+.013*r2,w)+.014*lip*basket.w;
        norm=normalize(mix(norm,vec3(-.081*d.x,1.,-.104*d.y),w));
      }
    }
    #ifdef FALLEN_NEEDLE
      p.y+=offsetY;
    #endif
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
`

const snowFragment = common + /* glsl */ `
  varying vec3 p, norm;
  uniform vec4 basket;
  uniform vec3 root;
  uniform vec4 bed,cone,seed,crumbs[${chips.length}];
  uniform float parcels;
  uniform vec4 footprints[3];
  uniform vec3 pressure;
  float boxFade(vec2 center, vec2 halfSize, float theta, float softness) {
    vec2 t=p.xz-center;
    float s=sin(theta), c=cos(theta);
    t=mat2(c,s,-s,c)*t;
    vec2 q=abs(t)-halfSize;
    float d=length(max(q,0.))+min(max(q.x,q.y),0.);
    return 1.-smoothstep(-.03,softness,d);
  }
  float starShape(vec2 t) {
    float a=atan(t.x,t.y);
    float k=mod(a+.6283185,1.256637)-.6283185;
    float f=cos(k)+2.57*abs(sin(k));
    return 1.-smoothstep(.57,1.17,length(t)*f);
  }
  // 将雪面折至一个 72° 扇区。线条按距离展开，雪粒与物体的遮挡仍由原雪面给出。
  float lineStar(vec2 st,float t) {
    float a=mod(atan(st.x,-st.y)+.62831853,1.25663706)-.62831853;
    vec2 q=vec2(abs(sin(a)),cos(a))*length(st);
    float l=length(q-vec2(0.,clamp(q.y,0.,smoothstep(.09,.56,t))));
    vec2 turn=vec2(.251,-.655);
    vec2 e=q-vec2(0.,1.);
    float k=length(e-turn*clamp(dot(e,turn)/dot(turn,turn),0.,smoothstep(.46,.91,t)));
    float outline=.92*exp(-sq(k/.018))+.27*exp(-sq(k/.074));
    float ray=.51*exp(-sq(l/.013))+.15*exp(-sq(l/.062));
    return (ray*smoothstep(.06,.22,t)+outline*smoothstep(.38,.52,t))*(1.-smoothstep(1.21,2.61,t));
  }
  void main(){
    float d=length(p.xz);
    float grain=noise2(p.xz*156.);
    float snow=fbm(p.xz*9.);
    vec3 n=normalize(norm+vec3((grain-.5)*.114,0.,(snow-.5)*.263));
    vec3 view=normalize(cameraPosition-p);
    float l=sat(dot(n,moon));
    l=pow(l,1.71);
    float ripple=fbm(p.xz*.47);
    float high=smoothstep(.14,.88,ripple);
    // 光点离开树下，先让雪面的灯影和树冠投影渐退，月光在前后两段里保持一致。
    float shade=uStory<5.?1.-smoothstep(4.316,4.991,uStory):1.;
    float canopy=smoothstep(15.12,21.66,uGrowth)*shade;
    float moonShadow=1.-.88*canopy*exp(-dot(p.xz-vec2(1.6,.8),p.xz-vec2(1.6,.8))*.076);
    float sky=.5+.5*n.y;
    vec3 c=vec3(.008,.019,.045)*sky*uSky;
    float bank=exp(-sq((p.x+6.48)*.39)-sq((p.z-1.26)*.24));
    float ridge=pow(sat(n.y-.78*n.x-.42*n.z),5.);
    c+=ice*uMoon*(.078+.179*high+.873*bank*ridge)*l*moonShadow;
    c*=1.-.76*smoothstep(3.,20.,d);
    c*=.715+.41*snow+.126*grain;
    float crystal=hash21(floor(p.xz*136.));
    float fleck=step(.982,crystal),glitter=step(.993,crystal);
    if(d<1.2&&uStory>5.&&uStory<15.){
      // 雪面近景用圆粒晶光，退镜时过渡回远景的采样密度。
      float near=(1.-smoothstep(2.5,5.,length(cameraPosition-p)))*(1.-smoothstep(.62,1.19,d));
      vec2 cell=p.xz*481.;
      float sparkle=hash21(floor(cell));
      float spot=1.-smoothstep(.12,.45,length(fract(cell)-.5));
      fleck=mix(fleck,step(.941,sparkle)*spot,near);
      glitter=mix(glitter,step(.981,sparkle)*spot,near);
      c*=1.+near*.23*(noise2(p.xz*621.)-.5);
    }
    float spec=pow(sat(dot(n,normalize(view+moon))),9.);
    c+=ice*(spec*.38+fleck*(.073+.54*spec))*moonShadow*l;
    float ao=1.-.62*canopy*exp(-sq(d/1.18));
    ao*=1.-.75*smoothstep(10.8,16.,uGrowth)*exp(-sq(d/.37));
    if(basket.w>0.){
      vec2 delta=p.xz-basket.xz;
      vec2 base=delta/vec2(.324,.251);
      vec2 penumbra=(delta-vec2(.078,.091))/vec2(.605,.483);
      float contact=.92*(1.-smoothstep(.84,1.97,dot(base,base)));
      float shade=.68*(1.-smoothstep(.187,1.87,dot(penumbra,penumbra)));
      ao*=(1.-contact*min(basket.w,1.))*(1.-shade*basket.w);
    }
    float contact=${gifts.map(({w,d,yaw},i)=>
      `footprints[${i}].z*boxFade(footprints[${i}].xy,vec2(${w/2},${d/2}),${yaw},.386)`
    ).join(' + ')};
    ao*=1.-.874*sat(contact)*parcels;
    if(parcels>.5&&d<5.)for(int i=0;i<3;i++){
      vec4 mark=footprints[i];
      vec2 tail=p.xz-mark.xy;
      float u=clamp(-tail.y,0.,mark.w);
      float skid=abs(tail.x)-.329;
      ao*=1.-.24*smoothstep(0.,.29,mark.w)*exp(-sq(skid/.066)-sq((tail.y+u)/.21));
    }
    vec2 lamp=p.xz-vec2(0.,1.84);
    float warm=.31*exp(-dot(lamp,lamp)*.29)+.24*exp(-sq((d-2.38)/.68));
    warm+=.15*exp(-sq((d-.66)/.68))+.09*exp(-sq((p.z-2.14)/.7)-sq(p.x*.233));
    warm*=.28+1.62*sat(dot(n,normalize(vec3(-p.x,1.15,1.4-p.z))));
    warm*=.19+.69*ripple+.82*snow;
    warm*=bulbPower(.032,.78)*shade;
    warm+=.97*landing(p);
    if(uStory>5.&&uStory<18.&&d<1.62) {
      float r=length(p.xz-vec2(-.155,.13));
      float ring=(uStory-6.314)*.671;
      warm+=exp(-sq((r-ring)/.044))*exp(-ring*2.1)*.66;
      warm+=exp(-sq((r-ring*.83)/.141))*exp(-ring*3.1)*.27;
      ao*=1.-cone.w*exp(-sq(length(p.xz-cone.xy)/max(.0001,cone.z)));
      ao*=1.-seed.w*exp(-sq(length(p.xz-seed.xy)/max(.0001,seed.z)));
      c+=ice*pow(spec,1.34)*.46*grain*(1.-smoothstep(12.41,13.61,uStory));
      vec2 local=p.xz-root.xz;
      float q=length(local);
      if(q<.185){
        // 雪壳被顶起后向外裂开，细缝分叉随雪粒略微转弯。
        float angle=atan(local.y,local.x+.000001);
        float fracture=abs(sin(2.5*angle+.32*sin(3.*angle)+.26*sin(107.*q)+.31*grain));
        float spread=bed.w*(1.-smoothstep(.048,.094,q))*(1.-smoothstep(.061,.241,fracture));
        ao*=1.-.79*spread;
        ao*=1.-(.41*bed.x+.5*bed.w)*(1.-smoothstep(.006,.047,q));
        c+=ice*(.048+.125*grain)*(.83*bed.z+bed.y)*smoothstep(.008,.039,q)*(1.-smoothstep(.047,.091,q));
        if(uStory>10.6&&uStory<13.1)for(int i=0;i<${chips.length};i++){
          vec4 chip=crumbs[i];
          ao*=1.-chip.w*exp(-sq(length(p.xz-chip.xy)/max(.0001,chip.z)));
        }
      }
    }
    vec2 st=(p.xz-uLanding.xz+vec2(0.,.1))*vec2(.889,-.529);
    float finale=uRadiance*step(0.,uWish);
    if(uWish>2.7 && uWish<5.5 && uStill<.5 && d<5.){
      vec2 q=p.xz-uLanding.xz;
      float t=uWish-2.8;
      warm+=lineStar(q/.94,t)*1.68;
      warm+=exp(-sq(length(q)*4.6))*1.56*exp(-sq(t*4.));
      warm+=.28*starShape(q/.94)*smoothstep(.37,.91,t)*(1.-smoothstep(1.1,2.4,t));
    }
    warm+=1.36*boxLight(p)+glimmer(p)*.64;
    warm*=1.-.22*finale;
    warm+=starShape(st)*finale*1.89*(1.-uStill*.81);
    c+=fire*warm*(.747+grain*.358+fleck*.59);
    c+=vec3(.59,.76,.94)*glitter*(.082+warm*.79)*(.44+.76*spec);
    c*=ao*uSnow;
    float close=(1.-smoothstep(1.,12.,length(p-cameraPosition)))*smoothstep(5.,10.,d);
    c=mix(c,vec3(.006,.014,.031)*uSky+c*.36,close);
    float cabin=exp(-sq((p.x-12.52)*.57)-sq((p.z+24.64)*.86));
    c+=fire*cabin*uWindow*(.062+.017*uHome+.387*uHearth)*(.33+.67*snow);
    gl_FragColor=vec4(mist(c,p),1.);
  }
`

// 保留原来所有坡面采样点，只在中心六格加密，足以表现种子下方约两厘米的浅窝。
const ticks=[]
for(let i=0;i<=410;i++){
  const divisions=i>=202&&i<208?8:1
  for(let k=0;k<divisions;k++){
    const a=2*((i+k/divisions)/410)-1
    ticks.push(9*a+100*a**5)
  }
}

// 与实际绘制的三角形同一条对角线。只在创建落针和归家脚印时缓存周围网格。
export function snowSampler() {
  const grid=new Map()
  function lower(x){
    let left=0,right=ticks.length-1
    while(left+1<right){
      const mid=(left+right)>>1
      if(ticks[mid]>x)right=mid
      else left=mid
    }
    return left
  }
  function point(i,j){
    const key=j*ticks.length+i
    if(!grid.has(key)){
      const drift=[0,0,0]
      const y=terrain(ticks[i],ticks[j],drift)
      grid.set(key,{y,drift})
    }
    return grid.get(key)
  }
  return (x,z,depths,depthsB,depthsC)=>{
    const i=lower(x),j=lower(z)
    const f=(x-ticks[i])/(ticks[i+1]-ticks[i]),g=(z-ticks[j])/(ticks[j+1]-ticks[j])
    const far=f+g>1
    const A=far?point(i+1,j+1):point(i,j),B=point(i+1,j),C=point(i,j+1)
    const b=far?1-g:f,c=far?1-f:g,h=1-b-c
    if(depths)for(let k=0;k<3;k++){
      depths.push(h*A.drift[k])
      depthsB.push(b*B.drift[k])
      depthsC.push(c*C.drift[k])
    }
    return h*A.y+b*B.y+c*C.y
  }
}

export function needleSampler() {
  const height=snowSampler()
  return (x,z,a,length,width)=>{
    const depths=[],depthsB=[],depthsC=[],lift=[]
    const geo=surface(8,6,(s,q)=>{
      const radius=width*(.27+.82*Math.sin(.22+2.84*s)),u=(s-.5)*length
      const side=.006*Math.sin(s*Math.PI)+radius*Math.cos(q*TAU)
      const px=x+u*Math.sin(a)+side*Math.cos(a),pz=z+u*Math.cos(a)-side*Math.sin(a)
      const y=radius*(.57+Math.sin(q*TAU))
      lift.push(y)
      return v(px,height(px,pz,depths,depthsB,depthsC)+y,pz)
    })
    attribute(geo,'drifts',depths,3)
    attribute(geo,'driftsB',depthsB,3)
    attribute(geo,'driftsC',depthsC,3)
    attribute(geo,'offsetY',lift,1)
    return geo
  }
}

export function fallenNeedles(parent,clearing) {
  const rand=random(414),shape=needleSampler(),parts=[]
  for(let i=0;i<126;i++){
    const a=rand(0,TAU),r=rand(.61,3.63)
    const x=Math.sin(a)*r,z=Math.cos(a)*r
    parts.push(shape(x,z,-rand(0,TAU),.112,.0021))
  }
  const ground=shader(snowVertex,common+/* glsl */`
    varying vec3 p,norm;
    void main(){
      float facing=sat(dot(moon,normalize(norm)));
      vec3 color=vec3(.021,.046,.036)*(.62+.37*uSky+.61*facing*uMoon);
      gl_FragColor=vec4(color,1.);
    }
  `,{parcels:clearing,pressure:clearing.pressure??{value:v()},basket:{value:basketPressure},
    root:{value:seedRoot},bed:{value:seedBed}},{defines:{FALLEN_NEEDLE:1},side:T.DoubleSide})
  return mesh(parent,mergeGeometries(parts),ground)
}

export function makeClearing(scene) {
  const sky = mesh(scene, new T.SphereGeometry(1, 40, 24), shader(skyVertex, skyFragment, {}, {
    side: T.BackSide, depthWrite: false,
  }))
  sky.frustumCulled = false
  sky.renderOrder = 50
  const n=ticks.length-1
  const drifts=new Float32Array((n+1)*(n+1)*3)
  let index=0
  const plane=surface(n,n,(i,j)=>{
    const x=ticks[Math.round(i*n)],z=ticks[Math.round(j*n)]
    const levels=Math.abs(x)<4.52&&Math.abs(z)<4.52?drifts.subarray(index,index+3):null
    index+=3
    return v(x,terrain(x,z,levels),z)
  })
  attribute(plane,'drifts',drifts,3)
  // 远处雪坡只需稀疏网格。共用完整顶点、法线与脚印属性，质量变化时只换索引。
  const full=plane.index
  const grids=new Map([[1,full]])
  function detail(quality){
    const stride=quality<.6?3:quality<.85?2:1
    if(!grids.has(stride)){
      const ids=[]
      for(let j=0;j<n;j+=stride)for(let i=0;i<n;i+=stride){
        const a=j*(n+1)+i,b=Math.min(j+stride,n)*(n+1)+i
        const w=Math.min(stride,n-i)
        ids.push(a,b,a+w,b,b+w,a+w)
      }
      grids.set(stride,new T.Uint32BufferAttribute(ids,1))
    }
    plane.setIndex(grids.get(stride))
  }
  const parcels={value:1}
  const pressure={value:v(1,1,1)}
  const footprints={value:gifts.map(g=>new T.Vector4(g.x,g.z,1,0))}
  mesh(scene,plane,shader(snowVertex,snowFragment,{parcels,footprints,pressure,basket:{value:basketPressure},
    root:{value:seedRoot},bed:{value:seedBed},cone:{value:coneContact},seed:{value:seedContact},crumbs:{value:chips}}))
  function contact(i,x,z,amount,track=0) {
    pressure.value.setComponent(i,amount*(1-smooth(0,.46,track)))
    footprints.value[i].set(x,z,amount,track)
  }
  return Object.assign(parcels,{contact,pressure,footprints,detail})
}
