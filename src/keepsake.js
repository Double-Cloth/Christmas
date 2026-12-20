import * as T from 'three'
import { attribute, common, group, mesh, polar, random, shader, smooth, surface, TAU, v } from './shared.js'
import { joinParts, sphere, tube } from './craft.js'
import { reflection, worldVertex } from './materials.js'
import { cabin, porchLight } from './cabin.js'
import { homeBeat } from './beats.js'

const glass=reflection+/* glsl */`
  void main(){
    vec3 N=normalize(n), V=normalize(cameraPosition-p);
    vec3 R=reflect(-V,N);
    float face=sat(dot(N,V));
    float edge=1.-face;
    float fres=.006+.55*pow(edge,3.9);
    float blue=pow(sat(dot(R,normalize(vec3(-.92,.55,-.41)))),7.);
    float glint=pow(sat(dot(R,normalize(vec3(-.93,.48,-.48)))),57.);
    float arc=exp(-sq((R.y-.83+.127*R.z)*53.))*lobe(R,vec3(.539,.784,.314),.286);
    float lamp=1.86*lobe(R,vec3(.561,.782,.314),.042)+lobe(R,vec3(.74,.67,.08),.029);
    float streak=pane(R,.031)*.095;
    float window=smoothstep(2.82,3.66,uStory)*(1.-smoothstep(4.42,4.99,uStory));
    vec3 curved=normalize(R+vec3(.57*(uStory-4.),.056*(uStory-4.),0.));
    streak+=pane(curved,.014)*window*.314;
    float localGlow=glimmer(p);
    // 只在星光贴近前壁时留下一圈短促的弧形反光，让门灯在弧光退去后接亮。
    float touch=uGlint.w*exp(-sq(length(p-uGlint.xyz)*8.19));
    float reflection=touch*(.31+exp(-sq((length(p-uGlint.xyz)-.081)*39.)));
    streak+=.13*localGlow+.71*reflection;
    float filament=lobe(R,vec3(-.88,.17,-.964),.146)*1.19;
    vec3 tint=mix(vec3(.152,.277,.429),vec3(.68,.8,.96),blue);
    // 薄壳表面的菲涅耳亮边和内壁反光之间留出一道清晰的深线。
    float gradient=max(fwidth(face)*.36,.028);
    float rim=exp(-sq((face-.066)/max(.061,gradient)));
    float lining=exp(-sq((face-.216)/gradient));
    float light=sat(.47+.41*N.y-.26*N.x);
    vec3 silver=mix(vec3(.69,.431,.19),vec3(.74,.84,1.),light);
    float line=(rim*.91+lining*.59)*(.54+.54*light);
    float alpha=sat(fres+line+.26*blue+.62*glint+streak+.74*arc+.89*lamp+.51*filament);
    vec3 C=tint*(.35+blue*.59)+room(R,.08)*.259;
    C+=vec3(.44,.52,.66)*(glint+.81*filament);
    C+=vec3(1.,.59,.213)*(1.62*arc+lamp)*bulbPower(.26,.91);
    C+=silver*line+fire*(localGlow*.42+reflection*1.76+.27*window*streak);
    gl_FragColor=vec4(min(C,vec3(1.63)),alpha);
  }
`
const winter=common+porchLight+/* glsl */`
  varying vec3 n,p,local;
  uniform float evergreen;
  float shadow(vec2 p,vec2 size,float softness) {
    vec2 q=max(abs(p)-size,vec2(0.));
    return exp(-dot(q,q)/(softness*softness));
  }
  void main(){
    vec3 N=normalize(n);
    float light=sat(dot(N,normalize(vec3(-.48,.77,.42))));
    float grain=noise2(local.xz*183.+local.y*72.);
    float surface=smoothstep(-.788,-.589,local.y);
    float level=smoothstep(-.959,-.624,local.y);
    vec3 C=ice*(.126+.55*light)+.028;
    vec3 amber=vec3(1.,.484,.164)*uWindow*(.31+uHome*.66);
    float doorstep=exp(-sq(length(local.xz-vec2(-.208,.49))*3.24));
    C+=amber*doorstep*surface*(.69+.48*sat(N.y));
    C*=.085+.914*level;
    C+=ice*.019*smoothstep(-1.,-.71,local.y);
    if(evergreen>.5) C*=uFir*vec3(1.86,2.43,3.74);
    if(local.y<-.51 && evergreen<.5) {
      vec2 q=mat2(.912,-.409,.409,.912)*(local.xz+vec2(.039,.071));
      float house=shadow(q,vec2(.458,.394),.061);
      float porch=shadow(q-vec2(.161,.491),vec2(.193,.133),.034);
      float tree=shadow(local.xz-vec2(.556,.313),vec2(.014),.099)
        +shadow(local.xz+vec2(.586,-.264),vec2(.012),.075);
      C*=1.-.73*sat(max(house,porch)+tree*.84);
      float window=shadow(q-vec2(-.183,.552),vec2(.129,.072),.072);
      window*=.52+.48*smoothstep(0.,.043,abs(q.x+.178));
      C+=amber*window*level*.39;
      float beam=spill(q/.435)*smoothstep(.538,.58,q.y);
      C+=vec3(1.,.494,.122)*beam*level*uWindow*.88;
    }
    C*=.74+.45*grain;
    C+=ice*.24*step(.922,grain)*light;
    gl_FragColor=vec4(C,1.);
  }
`

function littleTree(parent,x,z,h,wood,frost) {
  const root=group(parent,v(x,-.694,z))
  root.scale.setScalar(h)
  const rand=random(Math.floor(z*400))
  mesh(root,new T.CylinderGeometry(.008,.028,.98,8),wood,v(0,.48,0))
  const leaves=[],snow=[]
  function spray(a,angle,r,k,load){
    const end=a.clone().add(polar(r,angle,-.37*r))
    const center=a.clone().lerp(end,.57).add(v(0,-r*.068,0))
    const side=polar(r*k,angle+Math.PI*.5)
    const l=center.clone().add(side),q=center.clone().sub(side)
    const high=center.clone().add(v(0,r*.168,0))
    const low=center.clone().add(v(0,-r*.138,0))
    leaves.push(a,l,low,a,low,q,l,end,low,low,end,q)
    const top=load?snow:leaves
    top.push(a,high,l,a,q,high,high,end,l,q,end,high)
    if(load && r>.09) {
      const bank=mesh(root,sphere(1,8),frost,high)
      bank.scale.set(k*r*.93,r*.132,r*.371)
      bank.rotation.order='YXZ'
      bank.rotation.set(.31,angle,.08)
    }
    return center
  }
  for(let i=0;i<81;i++){
    const t=(i+.5)/81
    const a=i*2.39996
    const r=.229*(1.07-t)**.86*rand(.67,1.19)
    const b=v(0,.144+.863*t,0)
    const load=rand()<.79
    const c=spray(b,a,r,.268,load)
    for(const sign of [-1,1]){
      spray(c,a+sign*rand(.48,1.12),r*rand(.281,.54),.28,load&&rand()<.69)
      const start=b.clone().lerp(c,.67)
      spray(start,a+sign*rand(.91,1.34),r*rand(.21,.46),.269,rand()<.44)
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
  const loc=(a,h)=>polar(Math.sqrt(1.003-h*h),a,h)
  const line=(pts,r=.0044)=>mesh(g,tube(pts,r,Math.max(6,pts.length*2),4),material)
  const outline=[]
  for(let i=0;i<=124;i++){
    const a=.711+(TAU-1.422)*i/124
    outline.push(loc(a,-.547+.028*Math.sin(a*5.49)))
  }
  line(outline)
  for(let i=0;i<24;i++) {
    const a=.758+(TAU-1.516)*i/23
    const y=-.547+.028*Math.sin(a*5.49)
    const h=rand(.09,.265)
    line([loc(a,y),loc(a,y+h*.6),loc(a,y+h)],.0043)
    for (let k=0;k<3;k++){
      const r=h*(.36-k*.068)
      const base=y+h*(.15+k*.25)
      line([loc(a-r,base),loc(a,base+h*.25),loc(a+r,base)],.0039)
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
  return particles
}

export function makeKeepsake(hero,m) {
  const globe=group(hero.body)
  globe.rotation.y=-.25-hero.angle
  globe.scale.setScalar(hero.radius)
  const doorAngle={value:0}
  const frost=shader(worldVertex,winter,{evergreen:{value:0},doorAngle},{side:T.DoubleSide})
  const wood=shader(worldVertex,winter,{evergreen:{value:1},doorAngle},{side:T.DoubleSide})
  const landscape=group(globe)
  // 让雪在门前稍稍隆起，在球壁处过渡到一条崎岖的弧线。
  const h=-.579
  const shoreline=a=>-.717+.028*Math.cos(4.*a+.45)+.016*Math.sin(9.*a+1.6)
  const pond=surface(112,24,(s,t)=>{
    const a=s*TAU, coast=shoreline(a)
    const rough=(.026*Math.sin(13*t+4*a)+.014*Math.sin(18*a-t*7)+.011*Math.cos(t*31+a*5))*t*(1-t)
    const y=h+.032+(coast-h-.032)*t**4+rough
    return polar(Math.sqrt(.997-coast*coast)*t,a,y)
  })
  mesh(landscape,pond,frost)
  const under=surface(112,24,(s,t)=>{
    const a=s*TAU
    const y=shoreline(a)*(1-t)-.998*t
    return polar(Math.sqrt(Math.max(0.,.997-y*y)),a,y)
  })
  mesh(landscape,under,frost)
  joinParts(landscape)
  const trees=[group(globe),group(globe)]
  littleTree(trees[0],.556,.313,1.004,wood,frost)
  littleTree(trees[1],-.586,.264,.696,wood,frost)
  trees.forEach(joinParts)
  const house=cabin(globe,true,doorAngle)
  const lamp=house.getObjectByName('门灯')
  house.position.set(-.039,h+.015,-.071)
  house.scale.setScalar(.435)
  house.rotation.y=-.422
  engraving(globe,m.inlay)
  const snow=flurries(globe)
  const shell=mesh(globe,sphere(1,116),shader(worldVertex,glass,{}, {
    transparent:true, depthWrite:false, side:T.FrontSide,
  }))
  shell.renderOrder=4
  const window=group(house,v(-.381,.739,.969))
  function update(story,ending,effects) {
    // 只有序章和自由浏览已经归家。装挂前的球壳是空的，雪地和小屋按原节拍逐件长出。
    const t=story==null||story<5?80:story
    const ground=smooth(42.181,42.969,t)
    landscape.visible=ground>0
    landscape.scale.set(.36+.64*ground,.28+.72*ground,.36+.64*ground)
    landscape.position.y=-.719*(1-ground)
    house.visible=t>42.716
    const {latch,open,shut,closed}=homeBeat
    const door=smooth(latch,open,ending??0)*(1-smooth(shut,closed,ending??0))
    house.userData.pose(t,door)
    for(let i=0;i<2;i++) {
      const rise=smooth(44.031+i*.22,44.694+i*.21,t)
      trees[i].visible=rise>0
      trees[i].position.y=-.68*(1-rise)
      trees[i].scale.y=.034+.966*rise
    }
    snow.visible=effects&&t>44.75
  }
  return {globe,house,shell,snow,window,lamp,update}
}
