import * as T from 'three'
import { common, group, mesh, mix, random, shader, smooth, surface, v } from './shared.js'
import { joinParts, sphere } from './craft.js'
import { worldVertex } from './materials.js'
import { terrain } from './clearing.js'
import { arc, hold } from './cast/blocking.js'

const shell=common+/* glsl */`
  varying vec3 n,p,local;
  varying vec2 st;
  uniform float type;
  void main(){
    vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.);
    vec3 V=normalize(cameraPosition-p);
    vec3 firefly=normalize(uGlint.xyz-p);
    float back=sat(dot(N,moon));
    float key=sat(dot(N,normalize(vec3(-.37,.626,.48))));
    float grain=noise2(st*vec2(23.,91.));
    float vein=sin(st.x*31.+st.y*19.);
    float narrow=pow(sat(1.-abs(st.y-.5)*2.),.86);
    float hill=smoothstep(.29,.47,p.y);
    vec3 lum=vec3(.31,.45,.696)*(.31+key*.689)+ice*.46*back;
    lum+=fire*(.057+.36*hill+1.87*glimmer(p)*(.32+sat(dot(firefly,N))));
    vec3 wood=mix(vec3(.092,.018,.004),vec3(.341,.124,.041),sat(st.x*.74+grain*.35));
    wood*=.67+.29*narrow+.21*grain+.039*vein;
    wood*=.56+.44*smoothstep(.12,.65,st.x);
    vec3 C=lum*wood;
    C+=vec3(.29,.14,.063)*(.21+.73*key)*pow(1.-abs(dot(V,N)),2.);
    if(type>.5)C=lum*vec3(.68,.79,.92)*(.71+.29*grain);
    if(type>1.5)C=vec3(.014,.056,.034)*lum+.017*ice*key;
    if(type>2.5)C=(.3+lum)*vec3(.79,.364,.052)*(.62+.48*grain);
    gl_FragColor=vec4(C*(.47+.53*hill),1.);
  }
`

export function makeCone(parent) {
  const root=group(parent)
  const rnd=random(351)
  const paint=type=>shader(worldVertex,shell,{type:{value:type}},{side:T.DoubleSide})
  const timber=paint(0),snow=paint(1),fir=paint(2),shellac=paint(3)
  const body=group(root)
  const center=v(-.155,terrain(-.155,.13),.13)
  const core=mesh(body,sphere(.074),timber)
  core.scale.set(1,2.17,.92)
  const piles=group(body)
  for(let i=0;i<23;i++){
    const a=i*2.4, r=rnd(0,.055)
    const piece=mesh(piles,sphere(1,8),snow,v(Math.sin(a)*r,rnd(.136,.164),Math.cos(a)*r))
    piece.scale.set(rnd(.015,.027),rnd(.01,.021),rnd(.014,.029))
  }
  joinParts(piles)
  const layers=[]
  for(let row=0;row<9;row++){
    const height=row/8
    const reach=.06+.081*Math.sin((.17+height*.86)*Math.PI)
    const angle=row*2.39996
    const count=row<7?9:7
    const vertebra=group(body,v(0,-.101+.03*row,0))
    for(let i=0;i<count;i++){
      const a=angle+i*2*Math.PI/count
      const petal=group(vertebra)
      petal.rotation.y=a
      const size=reach*rnd(.941,1.084)
      const cap=rnd(.022,.042)
      const shell=(t,s)=>{
        const q=2*s-1
        const taper=.661+.51*Math.sin(t*2.186)-.119*q*q
        const u=t*(1-.086*q*q)
        return v(q*size*.371*taper,.079*u-.029*u*u+cap*u**4-.012*q*q,
          size*(.135+.827*u**1.4)-.007*q*q+.005*Math.cos(3*q))
      }
      mesh(petal,surface(11,8,shell),timber)
      const scale=mesh(petal,sphere(1,10),timber,shell(.934,.5))
      scale.scale.set(size*.319,.016,.019)
      scale.rotation.x=-.541
      if(row>2&&rnd()<.56) {
        const bank=mesh(petal,sphere(1,9),snow,shell(.94,.5))
        bank.position.y+=.01
        bank.scale.set(size*.239,.01*rnd(.54,1.41),.018)
        bank.rotation.x=-.416
      }
    }
    joinParts(vertebra)
    layers.push(vertebra)
  }
  const seed=group(root)
  mesh(seed,sphere(.026,14),shellac).scale.set(.794,.836,1.448)
  const wing=mesh(seed,sphere(.02,12),timber,v(0,.002,-.044))
  wing.scale.set(.84,.142,1.61)
  const loose=group(root)
  for(let i=0;i<21;i++){
    const x=center.x+rnd(-.294,.497),z=center.z+rnd(-.14,.22)
    const blade=mesh(loose,new T.ConeGeometry(.0037,rnd(.075,.14),5),fir,v(x,terrain(x,z)+.005,z))
    blade.rotation.set(Math.PI*.5,rnd(0,6.28),0,'YXZ')
  }
  joinParts(loose)
  function update(t) {
    root.visible=t>=5&&t<18
    if(!root.visible)return
    const shake=arc(9.203,9.646,t)
    const open=smooth(6.321,7.027,t)*.61+.39*smooth(9.172,9.404,t)
    body.position.copy(center)
    body.position.x-=.032*shake+.094*smooth(9.27,9.704,t)
    body.position.y+=.048*shake-.242*smooth(13.614,17.687,t)
    body.rotation.set(-.156+.371*shake,-.163+.133*shake,-.619+.294*shake+.393*smooth(9.324,9.844,t))
    piles.position.set(-.017*shake,-.061*shake,-.123*shake)
    for(const [i,piece] of layers.entries()) {
      const r=1+open*(.174+.016*i)
      piece.scale.set(r,1-.196*open,r)
      piece.rotation.y=.059*open
    }
    const roll=smooth(9.221,10.221,t)
    seed.visible=t>9.22&&t<10.701
    seed.position.set(mix(-.126,.061,roll),mix(.416,.313,roll)+.029*arc(9.35,9.751,t)-.058*smooth(10.174,10.55,t),mix(.25,.024,roll**2))
    seed.rotation.set(roll*5.4,.731,.69-roll*3.1)
    return hold(6.026,6.531,10.455,11.274,t)
  }
  return {root,center,update}
}
