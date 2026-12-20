import * as T from 'three'
import { clamp, common, group, mesh, mix, random, shader, smooth, surface, TAU, v } from './shared.js'
import { joinParts, sphere } from './craft.js'
import { worldVertex } from './materials.js'
import { chips, coneContact, seedBed, seedContact, seedRoot, snowAt, snowRise, terrain } from './clearing.js'
import { arc, hold, path } from './cast/track.js'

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
    float fiber=noise2(st*vec2(14.,78.));
    float grain=.62*fiber+.38*noise2(p.xz*371.+p.y*151.);
    float vein=sin(st.y*39.+st.x*7.+fiber*2.);
    float narrow=pow(sat(1.-abs(st.y-.5)*2.),.86);
    float hill=smoothstep(.29,.47,p.y);
    vec3 lum=vec3(.31,.45,.696)*(.31+key*.689)+ice*.46*back;
    lum+=fire*(.057+.36*hill+1.87*glimmer(p)*(.32+sat(dot(firefly,N))));
    vec3 wood=mix(vec3(.092,.018,.004),vec3(.341,.124,.041),sat(st.x*.74+grain*.35));
    wood*=.62+.27*narrow+.31*grain+.071*vein;
    wood*=.46+.54*smoothstep(.12,.65,st.x);
    vec3 C=lum*wood;
    C+=vec3(.29,.14,.063)*(.21+.73*key)*pow(1.-abs(dot(V,N)),2.);
    if(type>.5)C=(.14+lum)*vec3(.64,.76,.92)*(.64+.41*noise2(p.xz*431.+p.y*273.));
    if(type>1.5)C=vec3(.043,.117,.062)*lum+.032*ice*key;
    if(type>2.5)C=(.3+lum)*vec3(.79,.364,.052)*(.78+.16*grain+.12*vein)+.18*fire*pow(key,7.);
    if(type>3.5)C=(.43+lum)*vec3(.69,.39,.144)*(.61+.22*grain+.24*narrow+.079*sin(41.*st.y+2.45*st.x));
    gl_FragColor=vec4(C*(.47+.53*hill),1.);
  }
`

// 从松果内侧弹出，第一次落地后沿坡滚入树轴正下方。
function placeSeed(seed,kernel,t,bed) {
  const turn=smooth(9.184,10.163,t)
  const roll=smooth(9.554,10.196,t)
  const x=2.367-2.105*turn+.123*arc(9.658,9.81,t)
  const z=.16-2.12*turn-3.35*roll
  seed.rotation.set(x,.76-1.274*turn,z,'YXZ')
  const radius=.026*Math.hypot(.794*Math.cos(x)*Math.sin(z),.836*Math.cos(x)*Math.cos(z),1.448*Math.sin(x))
  const p=path(t,[9.146,-.148,0,.14],[9.317,-.113,0,.24],[9.676,-.039,0,.17],
    [9.888,.011,0,.082],[10.141,seedRoot.x,0,seedRoot.z])
  const rise=smooth(9.166,9.323,t)
  const flight=.149*rise*(1-clamp((t-9.323)/.353)**2)+.016*arc(9.676,9.818,t)
  const sink=smooth(10.128,10.455,t)
  const contact=hold(9.461,9.649,10.276,10.421,t)
  p.y=snowAt(p.x,p.z,bed)+radius
  if(contact){
    // 滚动时坡度和椭球朝向都在变。用实际外壳顶点中最先接触雪面的一个支撑重心。
    const pos=kernel.geometry.attributes.position,q=v()
    let support=-Infinity
    for(let i=0;i<pos.count;i++){
      q.fromBufferAttribute(pos,i).multiply(kernel.scale).applyQuaternion(seed.quaternion)
      if(q.y>0)continue
      support=Math.max(support,snowAt(p.x+q.x,p.z+q.z,bed)-q.y)
    }
    p.y=mix(p.y,support,contact)
  }
  p.y+=flight-.002-.102*sink
  seed.position.copy(p)
  seedContact.set(p.x,p.z,.046+flight,.74*(1-sink)*hold(9.28,9.61,10.33,10.47,t)/(1+19*flight))
}

function brokenSnow(root,paint) {
  const rand=random(6241)
  const bits=chips.map((_,i)=>({
    angle:i*2.39996+rand(-.237,.237),width:rand(.009,.018),start:rand(10.654,10.805),
    extent:rand(.071,.137),time:rand(.323,.581),lift:rand(.003,.022),
  }))
  const flakes=new T.IcosahedronGeometry(1,1)
  const pos=flakes.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const scale=1+.192*Math.sin(3*x+5*z)+.141*Math.cos(4*y-6*x)
    pos.setXYZ(i,x*scale,y*(.61+.18*x)+.11*z,z*scale*(.74+.28*x))
  }
  flakes.computeVertexNormals()
  const pieces=new T.InstancedMesh(flakes,paint,bits.length)
  pieces.instanceMatrix.setUsage(T.DynamicDrawUsage)
  pieces.frustumCulled=false
  root.add(pieces)
  const piece=new T.Object3D()
  return (t,reduced)=>{
    pieces.visible=t>10.6&&t<13.1
    if(!pieces.visible)return
    for(const [i,{angle,width,start,extent,time,lift}] of bits.entries()){
      const f=clamp((t-start)/time)
      const slide=smooth(0,1,f)
      const r=mix(.022,extent,slide)
      const yaw=angle+.18*Math.sin(Math.PI*f)
      const x=seedRoot.x+r*Math.sin(yaw),z=seedRoot.z+r*Math.cos(yaw)
      const rise=smooth(start-.034,start+.068,t)
      const bury=smooth(11.493+.03*i,12.792+.029*i,t)
      const drift=(reduced?.17:.71)*lift*arc(0,.63,f)
      const y=snowAt(x,z,seedBed)+width*(2.19*rise-1.98-2.5*bury)+drift
      piece.position.set(x,y,z)
      piece.rotation.set((1-slide)*angle*.65+.2*Math.sin(angle),yaw,.33*Math.sin(slide*4.37))
      piece.scale.set(width*1.17,.82*width,width*(1+.24*Math.cos(angle)))
      piece.updateMatrix()
      pieces.setMatrixAt(i,piece.matrix)
      chips[i].set(x,z,width*1.29,.561*rise*(1-bury)/(1+drift*46))
    }
    pieces.instanceMatrix.needsUpdate=true
  }
}

// 木鳞末端有短脊，两肩内折。积雪沿肩面摊薄，保留参差的结晶边缘。
function scaleTip(icy=false) {
  const geometry=sphere(1,18)
  const pos=geometry.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
    const ridge=Math.exp(-x*x*19)
    const edge=icy?.12*Math.sin(6*x+7*z)+.061*Math.sin(8*y-9*z):0
    const reach=z*(1-.22*x*x+edge)+.176*ridge
    pos.setXYZ(i,x*(1+.12*z+edge),y*(.89+.31*ridge+edge)-.47*x*x+.107*z,reach)
  }
  geometry.computeVertexNormals()
  return geometry
}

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
  const tip=scaleTip(),crust=scaleTip(true)
  for(let i=0;i<23;i++){
    const a=i*2.4, r=rnd(0,.055)
    const piece=mesh(piles,crust,snow,v(Math.sin(a)*r,rnd(.136,.164),Math.cos(a)*r))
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
      const scale=mesh(petal,tip,timber,shell(.919,.5))
      scale.scale.set(size*.365,.011,.021)
      scale.rotation.x=-.541
      if(row>2&&rnd()<.56) {
        const bank=mesh(petal,crust,snow,shell(.93,.5))
        bank.position.y+=.008
        bank.scale.set(size*.266,.009*rnd(.54,1.41),.017)
        bank.rotation.x=-.416
      }
    }
    joinParts(vertebra)
    layers.push(vertebra)
  }
  const seed=group(root)
  const kernel=mesh(seed,sphere(.026,18),shellac)
  kernel.scale.set(.794,.836,1.448)
  mesh(seed,surface(14,8,(a,b)=>{
    const q=2*b-1
    const width=.006+.012*Math.sin(2.81*a)
    return v(width*q+.008*a*a,.003*q*q-.006*a*a,-.023-.056*a+.005*a*q*q)
  }),paint(4))
  const crumble=brokenSnow(root,snow)
  const loose=group(root)
  for(let i=0;i<21;i++){
    let x=center.x+rnd(-.294,.497)
    const z=center.z+rnd(-.14,.22)
    if(Math.hypot(x-seedRoot.x,z-seedRoot.z)<.177)x+=x<seedRoot.x?-.187:.187
    const length=rnd(.061,.114),a=rnd(0,TAU)
    mesh(loose,surface(8,6,(s,q)=>{
      const r=.00194*(.27+.82*Math.sin(.22+2.84*s)),u=(s-.5)*length
      const cross=.006*Math.sin(s*Math.PI)+r*Math.cos(q*TAU)
      const px=x+u*Math.sin(a)+cross*Math.cos(a),pz=z+u*Math.cos(a)-cross*Math.sin(a)
      return v(px,terrain(px,pz)+r*(.69+Math.sin(q*TAU)),pz)
    }),fir)
  }
  joinParts(loose)
  function update(t,reduced=false) {
    root.visible=t>=5&&t<18
    if(!root.visible)return
    const shake=arc(9.203,9.646,t)
    const open=smooth(6.321,7.027,t)*.61+.39*smooth(9.172,9.404,t)
    body.position.copy(center)
    body.position.x-=.032*shake+.094*smooth(9.27,9.704,t)
    const bury=smooth(13.614,17.687,t)
    body.position.y=terrain(body.position.x,body.position.z)+.019+.039*shake-.363*bury
    coneContact.set(body.position.x,body.position.z,.183+.017*shake,.837*(1-bury))
    loose.position.y=-.014*bury
    body.rotation.set(-.156+.371*shake,-.163+.133*shake,-.619+.294*shake+.393*smooth(9.324,9.844,t))
    const slip=smooth(9.206,9.64,t)
    piles.position.set(-.017*slip,-.016*slip,-.031*slip)
    for(const [i,piece] of layers.entries()) {
      const r=1+open*(.174+.016*i)
      piece.scale.set(r,1-.196*open,r)
      piece.rotation.y=.059*open
    }
    snowRise(t,seedBed)
    placeSeed(seed,kernel,t,seedBed)
    crumble(t,reduced)
    return hold(6.026,6.531,10.455,11.274,t)
  }
  return {root,center,seed,kernel,body,update}
}
