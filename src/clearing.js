import * as T from 'three'
import { gifts } from './layout.js'
import { common, mesh, random, shader, smooth, surface, v } from './shared.js'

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

export function terrain(x, z) {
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
  if(d<4.52)for(const box of gifts){
    const u=x-box.x, w=z-box.z
    const c=Math.cos(box.yaw), s=Math.sin(box.yaw)
    const a=Math.abs(c*u-s*w)-box.w*.5
    const b=Math.abs(s*u+c*w)-box.d*.5
    const edge=Math.hypot(Math.max(0,a),Math.max(0,b))+Math.min(Math.max(a,b),0)
    const drift=.067+.028*noise(x*4.3,z*4.1)+.016*noise(x*9.,z*9.)
    powder=Math.max(powder,drift*Math.exp(-((edge+.046)**2)/.035))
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
  return land+close*(1.-.64*trough)+apron+powder+.308*Math.exp(-d*d*1.99)-.015
}

const snowVertex = /* glsl */ `
  varying vec3 p, norm;
  void main(){
    p=position; norm=normal;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }
`

const snowFragment = common + /* glsl */ `
  varying vec3 p, norm;
  uniform float parcels;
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
    float moonShadow=1.-.88*exp(-dot(p.xz-vec2(1.6,.8),p.xz-vec2(1.6,.8))*.076);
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
    float ao=1.-.62*exp(-sq(d/1.18));
    ao*=1.-.75*exp(-sq(d/.37));
    float contact=${gifts.map(({x,z,w,d,yaw})=>
      `boxFade(vec2(${x},${z}),vec2(${w/2},${d/2}),${yaw},.386)`
    ).join(' + ')};
    ao*=1.-.874*sat(contact)*parcels;
    vec2 lamp=p.xz-vec2(0.,1.84);
    float warm=.31*exp(-dot(lamp,lamp)*.29)+.24*exp(-sq((d-2.38)/.68));
    warm+=.15*exp(-sq((d-.66)/.68))+.09*exp(-sq((p.z-2.14)/.7)-sq(p.x*.233));
    warm*=.28+1.62*sat(dot(n,normalize(vec3(-p.x,1.15,1.4-p.z))));
    warm*=.19+.69*ripple+.82*snow;
    warm*=bulbPower(.032,.78);
    warm+=.97*landing(p);
    vec2 st=(p.xz-vec2(0.,1.98))*vec2(.889,-.529);
    float finale=smoothstep(4.5,4.91,uWish)*(1.-smoothstep(5.05,5.96,uWish));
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
  const plane = surface(410, 410, (i, j) => {
    const x = axis(i), z = axis(j)
    return v(x, terrain(x, z), z)
  })
  const parcels={value:1}
  mesh(scene, plane, shader(snowVertex, snowFragment,{parcels}))
  return parcels
}
