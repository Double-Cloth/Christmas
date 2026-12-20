import * as T from 'three'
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
    vec3 night=mix(uNight*1.7,uNight*.44,smoothstep(.018,.37,h));
    float cloud=exp(-sq((h+.014)*7.8));
    vec3 air=mix(vec3(.023,.064,.148),vec3(.091,.169,.304),smoothstep(.15,.9,drift));
    vec3 c=mix(night,air,cloud);
    c+=ice*pow(max(0.,dot(d,normalize(vec3(-.86,.42,-.71)))),15.)*.015;
    vec2 grid=p*176.;
    float id=hash21(floor(grid));
    float size=length(fract(grid)-.5);
    c+=ice*(1.-smoothstep(0.,.21,size))*step(.992,id)*smoothstep(.06,.25,h)*.24;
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
    + noise(x*.32, z*.32)*.57 + noise(x*.67,z*.67)*.21) * ridge
  const bank = smooth(19, 56, d) * (3.4 + noise(x*.042+5,z*.042)*5 + Math.sin(z*.15))
  const close = (noise(x*1.3,z*1.3)*.065+noise(x*2.7,z*2.7)*.035+noise(x*7,z*7)*.009)
  const hummock=(noise(x*1.02,z*1.11)+noise(x*3.64,z*3.27)*.26+noise(x*6,z*7)*.074)
  const apron=Math.exp(-Math.pow((d-3.57)/1.51,2))*(.131+.165*hummock)
  const snowdrift=smooth(4,10,Math.abs(x))*(1.-smooth(12,29,d))*(.58+noise(x*.39,z*.56)*.47)
  return base+bank+close+apron+snowdrift+.21*Math.exp(-d*d*1.48)-.015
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
    float f=cos(k)+1.376*abs(sin(k));
    return 1.-smoothstep(.46,1.07,length(t)*f);
  }
  void main(){
    float d=length(p.xz);
    float grain=noise2(p.xz*156.);
    float snow=fbm(p.xz*9.);
    vec3 n=normalize(norm+vec3(grain-.5,0.,snow-.5)*.32);
    vec3 view=normalize(cameraPosition-p);
    float l=sat(dot(n,moon));
    l=pow(l,1.71);
    float ripple=fbm(p.xz*.47);
    float high=smoothstep(.14,.88,ripple);
    float moonShadow=1.-.88*exp(-dot(p.xz-vec2(1.6,.8),p.xz-vec2(1.6,.8))*.076);
    float sky=.5+.5*n.y;
    vec3 c=vec3(.011,.025,.064)*sky*uSky;
    c+=ice*uMoon*(.131+.235*high)*l*moonShadow;
    c*=1.-.76*smoothstep(3.,20.,d);
    c*=.71+.4*snow+.17*grain;
    float crystal=hash21(floor(p.xz*136.));
    float spec=pow(sat(dot(n,normalize(view+moon))),9.);
    c+=ice*(spec*.27+step(.971,crystal)*(.092+.35*spec))*moonShadow*l;
    float ao=1.-.84*exp(-sq(d/1.73));
    ao*=1.-.85*exp(-sq(d/.52));
    float contact=boxFade(vec2(-1.88,1.22),vec2(.78,.52),-.265,.43)
       +boxFade(vec2(1.38,1.10),vec2(.60,.54),.24,.41)
       +boxFade(vec2(2.30,1.80),vec2(.49,.42),.31,.27);
    ao*=1.-.91*sat(contact);
    vec2 lamp=p.xz-vec2(0.,1.61);
    float warm=.348*exp(-dot(lamp,lamp)*.32)+.166*exp(-sq((d-2.27)/.59));
    warm*=.28+1.62*sat(dot(n,normalize(vec3(-p.x,1.15,1.4-p.z))));
    warm*=.21+.89*ripple+.61*snow;
    warm*=bulbPower(.032,.78);
    float wave=uWish-1.4;
    if(uStill<.5 && wave>-.12 && wave<1.1) {
      float rad=length(p.xz-vec2(0.,2.08));
      warm+=.86*exp(-sq((rad-wave*5.)/.50))*exp(-3.*max(0.,wave))*smoothstep(-.12,0.,wave);
    }
    vec2 st=(p.xz-vec2(0.,2.08))*vec2(.91,-.88);
    warm+=starShape(st)*smoothstep(4.5,4.91,uWish)*(1.-smoothstep(5.05,5.96,uWish))*.9;
    c+=fire*warm*(.73+grain*.6);
    c*=ao*uSnow;
    c=mix(c,vec3(.019,.038,.076)*uSky,.8*smoothstep(5.,12.,p.z));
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
  mesh(scene, plane, shader(snowVertex, snowFragment))
}
