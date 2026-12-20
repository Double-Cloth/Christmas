import * as T from 'three'
import { gifts } from './layout.js'
import { attribute, common, mesh, random, shader, smooth, surface, v } from './shared.js'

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

// 世界坐标取木篮底部中心。压力由实际拖行和踏板着力决定，暂停和跳转时无需保留上一帧。
export const basketPressure = new T.Vector4(0,0,0,0)
const snowVertex = /* glsl */ `
  attribute vec3 drifts;
  uniform vec3 pressure;
  uniform vec4 basket;
  uniform float parcels;
  varying vec3 p, norm;
  void main(){
    p=position; norm=normal;
    vec3 h=drifts*pressure*parcels;
    p.y+=max(h.x,max(h.y,h.z))-max(drifts.x,max(drifts.y,drifts.z));
    if(basket.w>0.){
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
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
`

const snowFragment = common + /* glsl */ `
  varying vec3 p, norm;
  uniform vec4 basket;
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
    float canopy=smoothstep(12.,21.,uGrowth);
    float moonShadow=1.-.88*canopy*exp(-dot(p.xz-vec2(1.6,.8),p.xz-vec2(1.6,.8))*.076);
    float sky=.5+.5*n.y;
    vec3 c=vec3(.008,.019,.045)*sky*uSky;
    float bank=exp(-sq((p.x+6.48)*.39)-sq((p.z-1.26)*.24));
    float ridge=pow(sat(n.y-.78*n.x-.42*n.z),5.);
    c+=ice*uMoon*(.078+.179*high+.873*bank*ridge)*l*moonShadow;
    c*=1.-.76*smoothstep(3.,20.,d);
    c*=.715+.41*snow+.126*grain;
    float crystal=hash21(floor(p.xz*136.));
    float spec=pow(sat(dot(n,normalize(view+moon))),9.);
    c+=ice*(spec*.38+step(.982,crystal)*(.073+.54*spec))*moonShadow*l;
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
    warm*=bulbPower(.032,.78);
    warm+=.97*landing(p);
    if(uStory>5.&&uStory<13.&&d<1.62) {
      float r=length(p.xz-vec2(-.155,.13));
      float ring=(uStory-6.314)*.671;
      warm+=exp(-sq((r-ring)/.044))*exp(-ring*2.1)*.66;
      warm+=exp(-sq((r-ring*.83)/.141))*exp(-ring*3.1)*.27;
      ao*=1.-.681*exp(-sq(r/.164));
      c+=ice*pow(spec,1.34)*.46*grain;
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
    c+=fire*warm*(.747+grain*.358+step(.981,crystal)*.59);
    c+=vec3(.59,.76,.94)*step(.993,crystal)*(.082+warm*.79)*(.44+.76*spec);
    c*=ao*uSnow;
    float close=(1.-smoothstep(1.,12.,length(p-cameraPosition)))*smoothstep(5.,10.,d);
    c=mix(c,vec3(.006,.014,.031)*uSky+c*.36,close);
    float cabin=exp(-sq((p.x-12.52)*.57)-sq((p.z+24.64)*.86));
    c+=fire*cabin*uWindow*(.062+.017*uHome)*(.33+.67*snow);
    gl_FragColor=vec4(mist(c,p),1.);
  }
`

export function makeClearing(scene) {
  const sky = mesh(scene, new T.SphereGeometry(1, 40, 24), shader(skyVertex, skyFragment, {}, {
    side: T.BackSide, depthWrite: false,
  }))
  sky.frustumCulled = false
  sky.renderOrder = 50
  const axis = t => {
    const a = t * 2 - 1
    return 9 * a + 100 * a ** 5
  }
  const drifts=new Float32Array(411*411*3)
  let index=0
  const plane=surface(410,410,(i,j)=>{
    const x=axis(i),z=axis(j)
    const levels=Math.abs(x)<4.52&&Math.abs(z)<4.52?drifts.subarray(index,index+3):null
    index+=3
    return v(x,terrain(x,z,levels),z)
  })
  attribute(plane,'drifts',drifts,3)
  const parcels={value:1}
  const pressure={value:v(1,1,1)}
  const footprints={value:gifts.map(g=>new T.Vector4(g.x,g.z,1,0))}
  mesh(scene,plane,shader(snowVertex,snowFragment,{parcels,footprints,pressure,basket:{value:basketPressure}}))
  function contact(i,x,z,amount,track=0) {
    pressure.value.setComponent(i,amount*(1-smooth(0,.46,track)))
    footprints.value[i].set(x,z,amount,track)
  }
  return Object.assign(parcels,{contact,pressure,footprints})
}
