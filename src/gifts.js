import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { common, group, instances, mesh, random, shader, surface, TAU, v } from './shared.js'
import { etching, joinParts, ring, tube } from './craft.js'
import { reflection, worldVertex } from './materials.js'
import { terrain } from './clearing.js'
import { gifts } from './layout.js'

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
    float pattern=.66+fiber*.28+.117*noise;
    float thread=sin(st.x*379.1+st.y*117.)*cos(st.y*449.3-st.x*76.7);
    pattern+=.031*thread;
    vec3 lamp=vec3(-p.x*.84,1.38-p.y,2.33-p.z);
    float angle=.127+.94*sat(dot(normalize(lamp),N));
    float amber=bulbPower(.042,.85)*.886;
    float heat=landing(p)*1.79;
    vec3 light=ice*(.185*uSky+.66*key*uMoon);
    float edge=min(.5-abs(st.x-.5),.5-abs(st.y-.5));
    float foldLight=1.-smoothstep(.0,.026,edge);
    float bounce=exp(-sq((p.y-.054)/.34))*sat(N.z*.62+.58);
    light+=vec3(.433,.627,.97)*(.04+.096*foldLight)*(.54+.46*top)*uMoon;
    light+=fire*(.035+angle*(amber+heat))*1.12;
    light+=fire*amber*bounce*.39;
    float ao=.24+.76*smoothstep(-.024,.294,p.y);
    vec3 C=dye*pattern*light*ao*cord*deep;
    C+=ice*.034*key*key+.029*pow(sat(1.-dot(normalize(cameraPosition-p),N)),3.);
    C+=fire*(.043*foldLight+.011)*angle*amber;
    gl_FragColor=vec4(C,1.);
  }
`

// 沿盒面连续绕过盒盖、圆角与侧壁。缎带的两侧留下极细的卷边。
function tie(parent,w,h,d,width,mat,trim) {
  function band(depth,offset,yaw) {
    const z=depth*.5
    const front=[
      [0,z-.002],[h*.25,z-.002],[h*.6,z-.002],[h-.18,z+.002],
      [h-.134,z+.01],[h-.054,z+.011],[h-.016,z+.009],
      [h+.003,z-.003],[h+.009+offset,z-.036],[h+.009+offset,z*.58],
    ]
    const back=front.map(([y,z])=>[y,-z]).reverse()
    const curve=new T.CatmullRomCurve3([...front,[h+.01+offset,0],...back].map(([y,z])=>v(0,y,z)))
    const wrap=(t,s)=>{
      const q=s*2-1
      const p=curve.getPoint(t)
      const tangent=curve.getTangent(t)
      const n=v(0,-tangent.z,tangent.y)
      const wrinkle=.0031*Math.cos(q*4.9+.81*Math.sin(t*12.))+.0047*Math.abs(q)**7
      p.addScaledVector(n,.0037+wrinkle)
      p.x=q*width*(.492+.011*Math.cos(t*7.1))+.0021*Math.sin(t*17.4)
      return p
    }
    mesh(parent,surface(100,22,wrap),mat).rotation.y=yaw
  }
  band(d,0,0)
  band(w,.019,Math.PI*.5)

  const knot=group(parent,v(0,h+.041,0))
  const radius=Math.min(.451,w*.346)
  const rand=random(Math.floor(w*1000))
  const dirs=w>1.4?[.13,2.86,4.01,5.32]:[.38,2.71,3.73,5.61]
  for(const [i,a] of dirs.entries()) {
    const length=radius*rand(.83,1.07)*(i>1?.791:1.)
    const high=rand(.52,.686)*radius*(i>1?.748:1.)
    const loop=(t,s)=>{
      const q=(s-.5)*2
      const r=Math.sin(t*Math.PI)
      const u=Math.sin(t*TAU)
      const p=v(r*length*(1.-q*q*.065),.029+high*r*(.787+.99*Math.cos(t*Math.PI)),.082*u)
      const roll=1.035*u+.56*Math.cos(t*3.67+i*.71)
      const spread=q*width*(.358+.235*r)
      p.z+=spread*Math.cos(roll)
      p.y+=spread*Math.sin(roll)*.69-.019*q*q+.011*Math.cos(q*3.65+t)
      return p.applyAxisAngle(v(0,1,0),a)
    }
    mesh(knot,surface(62,17,loop),mat)
    if(i<2)mesh(knot,tube(Array.from({length:56},(_,j)=>loop(j/55,0)),.0026,64,5),trim)
  }
  const middle=mesh(knot,new RoundedBoxGeometry(width*.971,.132,width*.92,4,.058),mat,v(0,.061,0))
  middle.rotation.z=.163
  middle.rotation.y=.297
  for(const side of [-1,1]) {
    const reach=side*(w>.98?.255:side>0?.123:.199)
    const length=w<1&&side>0?.219:side>0?.369:.426
    const path=new T.CatmullRomCurve3([
      v(0,.044,0),v(reach*.52,.046,.155),v(reach*.878,.014,d*.343),
      v(reach,.009,d*.478),v(reach*1.046,-.029,d*.5+.046),
      v(reach*1.116,-h*.145,d*.5+.081),v(reach*1.293,-h*length,d*.5+.129),
    ])
    const flap=(t,s)=>{
      const p=path.getPoint(t)
      const q=(.5-s)*2
      const tangent=path.getTangent(t)
      const across=v(1.,0,0).applyAxisAngle(tangent,.225*side+.396*Math.sin(5*t))
      const n=tangent.clone().cross(across)
      p.addScaledVector(across,width*q*(.306+.114*t))
      p.addScaledVector(n,.014*Math.cos(q*3.48+t*2.)-.006*q*q)
      p.y+=(.068*(1-Math.abs(q))+.012*q)*t**18
      return p
    }
    mesh(knot,surface(53,16,flap),mat)
  }
}

export function makeGifts(scene,m) {
  const g=group(scene)
  function present(x,z,yaw,w,h,d,base,width,mat,tag=false) {
    const obj=group(g,v(x,-.137,z))
    h+=.071
    obj.rotation.y=yaw
    const paper=(deep)=>shader(worldVertex,paperFragment,{
      dye:{value:new T.Color(base)}, deep:{value:deep},
    })
    mesh(obj,new RoundedBoxGeometry(w,h-.055,d,2,.023),paper(1),v(0,h*.5-.028,0))
    mesh(obj,new RoundedBoxGeometry(w+.022,.139,d+.019,2,.017),paper(1.13),v(0,h-.07,0))
    tie(obj,w+.015,h,d+.017,width,mat,m.gold)
    if(tag) {
      const seal=group(obj,v(.272,h-.238,d/2+.069))
      seal.rotation.z=-.186
      const badge=mesh(seal,new T.CylinderGeometry(.108,.111,.024,48),m.gold)
      badge.rotation.x=Math.PI/2
      mesh(seal,ring(.102,.006,48),m.metal,v(0,0,.011))
      mesh(seal,ring(.088,.003,44),m.bronze,v(0,0,.013))
      mesh(seal,etching(.061),m.bronze,v(0,0,.014))
      mesh(obj,tube([
        v(0,h+.071,0),v(.164,h+.039,.19),v(.261,h+.016,d*.49),
        v(.284,h-.023,d*.5+.046),v(.29,h-.147,d*.5+.061),
      ],.005,33,5),m.metal)
      mesh(seal,ring(.012,.004,16),m.bronze,v(0,.09,.012))
    }
    return obj
  }
  for(const {x,z,yaw,w,h,d,dye,band,velvet,tag} of gifts){
    present(x,z,yaw,w,h,d,dye,band,velvet?m.velvet:m.satin,tag)
  }
  joinParts(g)

  const rand=random(414)
  const pins=[]
  for(let i=0;i<126;i++) {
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
  const needle=new T.ConeGeometry(.0047,.112,4).rotateX(Math.PI*.5)
  instances(g,needle,ground,{pin:[pins,4]})
  return g
}
