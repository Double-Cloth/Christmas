import * as T from 'three'
import { attribute, common, group, mesh, polar, random, shader, surface, TAU, v } from './shared.js'
import { joinParts, sphere, tube } from './craft.js'
import { reflection, worldVertex } from './materials.js'
import { cabin } from './cabin.js'

const glass=reflection+/* glsl */`
  void main(){
    vec3 N=normalize(n), V=normalize(cameraPosition-p);
    vec3 R=reflect(-V,N);
    float face=sat(dot(N,V));
    float edge=1.-face;
    float fres=.009+.58*pow(edge,3.9);
    float blue=pow(sat(dot(R,normalize(vec3(-.92,.55,-.41)))),7.);
    float glint=pow(sat(dot(R,normalize(vec3(-.93,.48,-.48)))),65.);
    float arc=exp(-sq((R.y-.79)*21.))*lobe(R,vec3(.59,.714,.22),.225);
    float lamp=2.4*lobe(R,vec3(.56,.807,.22),.069)+lobe(R,vec3(.74,.67,.08),.044);
    float streak=pane(R,.036)*.076;
    vec3 tint=mix(vec3(.19,.32,.48),vec3(.68,.8,.96),blue);
    float lining=.93*exp(-sq(face*18.))+.53*exp(-sq((face-.186)*43.));
    float light=sat(.36+.42*N.y-.28*N.x);
    float alpha=sat(fres+lining*(.31+light)+.35*blue+.57*glint+streak+.39*arc+.87*lamp);
    vec3 C=tint*(.44+blue*.64)+room(R,.08)*.284;
    C+=vec3(.44,.52,.66)*glint;
    C+=vec3(1.,.58,.193)*(arc+lamp)*uLight;
    C+=mix(vec3(.52,.39,.18),vec3(.75,.81,.95),light)*lining;
    gl_FragColor=vec4(min(C,vec3(1.63)),alpha);
  }
`
const winter=common+/* glsl */`
  varying vec3 n,p,local;
  uniform float evergreen;
  void main(){
    vec3 N=normalize(n);
    vec3 V=normalize(cameraPosition-p);
    float light=sat(dot(N,normalize(vec3(-.48,.77,.42))));
    float grain=noise2(local.xz*183.+local.y*72.);
    vec3 C=ice*(.11+.52*light)+.038;
    vec3 amber=vec3(1.,.444,.139)*uWindow*(.38+uHome*.57);
    C+=amber*exp(-sq(length(local.xz-vec2(-.037,.49))*2.43))*.78;
    C*=.29+.71*smoothstep(-.98,-.551,local.y);
    if(evergreen>.5) C*=uFir*vec3(2.,2.7,3.8);
    C*=.76+.44*grain;
    C+=ice*.19*step(.92,grain)*light;
    gl_FragColor=vec4(C,1.);
  }
`

function littleTree(parent,x,z,h,wood,frost) {
  const root=group(parent,v(x,-.606,z))
  root.scale.setScalar(h)
  const rand=random(Math.floor(z*400))
  mesh(root,new T.CylinderGeometry(.008,.028,.98,8),wood,v(0,.48,0))
  const leaves=[],snow=[]
  for(let i=0;i<81;i++){
    const t=(i+.5)/81
    const a=i*2.4
    const r=.224*(1.07-t)**.85*rand(.64,1.26)
    const b=v(0,.144+.863*t,0)
    const d=polar(r,a,-.25*r)
    const end=b.clone().add(d)
    const center=b.clone().lerp(end,.56)
    const side=polar(r*.313,a+Math.PI*.5)
    const l=center.clone().add(side), q=center.clone().sub(side)
    const high=center.clone().add(v(0,r*.203,0))
    const low=center.clone().add(v(0,-r*.19,0))
    leaves.push(b,l,low,b,low,q,l,end,low,low,end,q)
    const top=rand()<.84?snow:leaves
    top.push(b,high,l,b,q,high,high,end,l,q,end,high)
    if(top===snow && i%3===0) {
      mesh(root,sphere(1,7),frost,high).scale.set(.33*r,.215*r,.35*r)
    }
  }
  for(const [points,m] of [[leaves,wood],[snow,frost]]){
    const geo=new T.BufferGeometry()
    attribute(geo,'position',points.flatMap(p=>p.toArray()),3)
    attribute(geo,'uv',new Float32Array(points.length*2),2)
    geo.computeVertexNormals()
    mesh(root,geo,m)
  }
  return root
}

function engraving(parent,material) {
  const g=group(parent)
  const rand=random(318)
  const loc=(a,h)=>polar(Math.sqrt(1.002-h*h),a,h)
  const line=(pts,r=.004)=>mesh(g,tube(pts,r,Math.max(6,pts.length*2),4),material)
  const outline=[]
  for(let i=0;i<=124;i++){
    const a=.78+(TAU-1.48)*i/124
    outline.push(loc(a,-.547+.028*Math.sin(a*5.49)))
  }
  line(outline)
  for(let i=0;i<24;i++) {
    const a=.812+(TAU-1.62)*i/23
    const y=-.547+.028*Math.sin(a*5.49)
    const h=rand(.09,.265)
    line([loc(a,y),loc(a,y+h*.6),loc(a,y+h)],.0033)
    for (let k=0;k<3;k++){
      const r=h*(.36-k*.068)
      const base=y+h*(.15+k*.25)
      line([loc(a-r,base),loc(a,base+h*.25),loc(a+r,base)],.003)
    }
  }
  joinParts(g)
}

function flurries(g) {
  const points=[],param=[],rand=random(933)
  for(let i=0;i<74;i++) {
    const a=rand(0,TAU)
    const p=polar(Math.sqrt(rand(.04,.84)),a,rand(0,1))
    points.push(...p)
    param.push(rand(.009,.024),rand(.051,.15))
  }
  const geo=new T.BufferGeometry()
  attribute(geo,'position',points,3)
  attribute(geo,'param',param,2)
  const m=shader(common+/* glsl */`
    attribute vec2 param;
    varying float opacity;
    void main(){
      vec3 p=position;
      float t=fract(p.y+uTime*param.y);
      float y=sqrt(max(0.,.941-dot(p.xz,p.xz)));
      p.y=mix(y,-y,t);
      p.x+=.026*sin(uTime*.71+position.y*51.);
      vec4 pos=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*pos;
      opacity=(.33+.63*uHome)*smoothstep(0.,.12,t)*(1.-smoothstep(.83,.98,t));
      gl_PointSize=clamp(param.x*uHeight*.41/-pos.z,.65,6.);
    }
  `,/* glsl */`
    varying float opacity;
    void main(){
      float d=distance(gl_PointCoord,vec2(.5));
      gl_FragColor=vec4(vec3(1.,.92,.87),opacity*(1.-smoothstep(.06,.5,d)));
    }
  `,{},{transparent:true,depthWrite:false})
  const particles=new T.Points(geo,m)
  particles.renderOrder=2
  g.add(particles)
}

export function makeKeepsake(hero,m) {
  const globe=group(hero.body)
  globe.rotation.y=-.25-hero.angle
  globe.scale.setScalar(hero.radius)
  const frost=shader(worldVertex,winter,{evergreen:{value:0}},{side:T.DoubleSide})
  const wood=shader(worldVertex,winter,{evergreen:{value:1}},{side:T.DoubleSide})
  const landscape=group(globe)
  const h=-.576
  const pond=surface(80,16,(s,t)=>{
    const a=s*TAU
    return polar(Math.sqrt(.998-h*h)*t,a,h+(.037*Math.cos(4*a)*t+.037*Math.sin(9*t+a*3)*t+.036)*(1.-t))
  })
  mesh(landscape,pond,frost)
  const under=surface(80,16,(s,t)=>{
    const y=h-t*.423
    return polar(Math.sqrt(Math.max(0.,.998-y*y)),s*TAU,y)
  })
  mesh(landscape,under,frost)
  littleTree(landscape,.574,.34,.913,wood,frost)
  littleTree(landscape,-.572,.268,.647,wood,frost)
  joinParts(landscape)
  const house=cabin(globe,true)
  house.position.set(-.039,h+.015,-.071)
  house.scale.setScalar(.435)
  house.rotation.y=-.422
  engraving(globe,m.metal)
  flurries(globe)
  const shell=mesh(globe,sphere(1,116),shader(worldVertex,glass,{}, {
    transparent:true, depthWrite:false, side:T.FrontSide,
  }))
  shell.renderOrder=4
  return {globe,house,shell}
}
