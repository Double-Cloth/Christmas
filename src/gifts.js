import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { common, group, instances, mesh, random, shader, surface, TAU, v } from './shared.js'
import { box, etching, joinParts, ring, tube } from './craft.js'
import { reflection, worldVertex } from './materials.js'
import { terrain } from './clearing.js'

const paperFragment=reflection+/* glsl */`
  uniform vec3 dye;
  uniform float deep;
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
    float pattern=.67+fiber*.24+.137*noise;
    vec3 lamp=vec3(-p.x*.84,1.38-p.y,2.33-p.z);
    float angle=.123+.85*sat(dot(normalize(lamp),N));
    float amber=bulbPower(.042,.85)*.8;
    float heat=exp(-sq((uWish-1.72)*5.3));
    vec3 light=ice*(.129*uSky+.47*key*uMoon);
    light+=fire*(.035+angle*(amber+heat))*1.12;
    float ao=.5+.5*smoothstep(.0,.296,p.y);
    vec3 C=dye*pattern*light*ao*cord*deep;
    C+=ice*.034*key*key+.021*pow(sat(1.-dot(normalize(cameraPosition-p),N)),3.);
    gl_FragColor=vec4(C,1.);
  }
`

// 沿盒面铺设两道绷紧的缎带；环、尾和折边各自保持连续法线。
function tie(parent,w,h,d,width,mat,trim) {
  const z=d/2+.013
  for (const dir of [-1,1]) {
    mesh(parent,box(width,h+.003,.018),mat,v(0,h/2,z*dir))
    mesh(parent,box(.018,h+.003,width),mat,v(dir*(w/2+.013),h/2,0))
  }
  mesh(parent,box(width,.017,d+.037),mat,v(0,h+.011,0))
  mesh(parent,box(w+.039,.017,width),mat,v(0,h+.019,0))
  const knot=group(parent,v(0,h+.052,0))
  const radius=Math.min(.46,w*.31)
  const rand=random(Math.floor(w*1000))
  for(let i=0;i<5;i++) {
    const a=[.19,2.86,3.77,5.81,1.38][i]
    const length=radius*rand(.86,1.21)
    const high=rand(.57,.92)*radius
    const loop=(t,s)=>{
      const q=s-.5
      const r=Math.sin(t*Math.PI)
      const p=v(r*length,.05+high*r*(.75+.62*Math.cos(t*Math.PI)),0)
      const roll=Math.sin(t*TAU)*1.1
      p.z=q*width*(.52+.43*r)*Math.cos(roll)
      p.y+=q*width*.54*Math.sin(roll)-q*q*.048
      return p.applyAxisAngle(v(0,1,0),a)
    }
    mesh(knot,surface(45,8,loop),mat)
    if(i<2)mesh(knot,tube(Array.from({length:39},(_,j)=>loop(j/38,0)),.003,40,5),trim)
  }
  mesh(knot,new RoundedBoxGeometry(width*.77,.132,width*.86,3,.055),mat,v(0,.071,0))
  for(const side of [-1,1]) {
    const path=new T.CatmullRomCurve3([
      v(0,.039,0),v(side*.159,.051,.19),v(side*.258,.019,d*.41),
      v(side*.294,-.008,d*.5+.051),v(side*.333,-h*.329,d*.5+.094),
    ])
    const flap=(t,s)=>{
      const p=path.getPoint(t)
      p.x+=(s-.5)*width*.69
      p.y+=.015*Math.sin(s*4.)+.085*Math.min(s,1.-s)*t**9
      p.z+=.026*Math.sin(s*3.-.52)
      return p
    }
    mesh(knot,surface(31,8,flap),mat)
  }
}

export function makeGifts(scene,m) {
  const g=group(scene)
  function present(x,z,yaw,w,h,d,base,width,mat,tag=false) {
    const obj=group(g,v(x,-.066,z))
    obj.rotation.y=yaw
    const paper=(deep)=>shader(worldVertex,paperFragment,{
      dye:{value:new T.Color(base)}, deep:{value:deep},
    })
    mesh(obj,new RoundedBoxGeometry(w,h-.055,d,2,.023),paper(1),v(0,h*.5-.028,0))
    mesh(obj,new RoundedBoxGeometry(w+.022,.139,d+.019,2,.017),paper(1.13),v(0,h-.07,0))
    tie(obj,w+.015,h,d+.017,width,mat,m.gold)
    if(tag) {
      const seal=group(obj,v(.21,h-.229,d/2+.069))
      seal.rotation.z=-.186
      const badge=mesh(seal,new T.CylinderGeometry(.108,.111,.024,32),m.gold)
      badge.rotation.x=Math.PI/2
      mesh(seal,ring(.091,.005),m.bronze,v(0,0,.013))
      mesh(seal,etching(.061),m.bronze,v(0,0,.014))
      mesh(obj,tube([v(.064,h+.041,.278),v(.178,h+.053,d*.5+.045),v(.222,h-.13,d/2+.071)],.006,18,5),m.gold)
    }
    return obj
  }
  present(-1.88,1.22,-.265,1.5,.699,.99,'#0e4137',.148,m.satin)
  present(1.38,1.10,.24,1.19,.876,1.035,'#e1ceb0',.216,m.velvet)
  present(2.30,1.80,.31,.938,.591,.776,'#70152a',.127,m.satin,true)
  joinParts(g)

  const rand=random(414)
  const pins=[]
  for(let i=0;i<210;i++) {
    const a=rand(0,TAU),r=rand(.61,3.63)
    const x=Math.sin(a)*r,z=Math.cos(a)*r
    pins.push(x,terrain(x,z)+.008,z,rand(0,TAU))
  }
  const ground=shader(common+/* glsl */`
    attribute vec4 pin;
    void main(){
      float s=sin(pin.w), c=cos(pin.w);
      vec3 p=pin.xyz+vec3(c*position.x-s*position.z,position.y,s*position.x+c*position.z);
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }
  `,/* glsl */`
    void main(){gl_FragColor=vec4(.012,.024,.019,1.);}
  `)
  const needle=new T.ConeGeometry(.007,.135,4).rotateX(Math.PI*.5)
  instances(g,needle,ground,{pin:[pins,4]})
  return g
}
