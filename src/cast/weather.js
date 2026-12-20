import * as T from 'three'
import { clamp, common, instances, mesh, sequence, shader, smooth, TAU, uniforms, v } from '../shared.js'
import { terrain } from '../clearing.js'
import { along, arc, goldBeat, hold } from './blocking.js'

const pearl=0, powder=1, mist=2, spark=3, flare=4, flake=5
const grainVertex=/* glsl */`
  attribute vec4 pointSize;
  attribute vec4 alphaKind;
  varying vec2 q;
  varying vec4 traits;
  void main(){
    vec4 point=viewMatrix*vec4(pointSize.xyz,1.);
    point.xy+=pointSize.w*position.xy;
    q=position.xy;
    traits=alphaKind;
    gl_Position=projectionMatrix*point;
  }
`
const grainFragment=common+/* glsl */`
  varying vec2 q;
  varying vec4 traits;
  void main(){
    float d=dot(q,q),r=sqrt(d);
    float alpha=traits.x,kind=traits.y;
    vec3 light=vec3(.52,.697,.986);
    float a=atan(q.x,q.y)+traits.z;
    if(kind<.5){
      alpha*=1.-smoothstep(.182,.926,d);
    }else if(kind<1.5){
      alpha*=1.-smoothstep(.013,.84,d);
      light*=1.632;
    }else if(kind<2.5){
      float f=noise2(q*2.7+traits.z)*.533+noise2(q*4.3+traits.w)*.2;
      alpha*=exp(-4.51*d)*(.45+f);
    }else if(kind<3.5){
      float spikes=pow(abs(cos(2.*a)),9.);
      alpha*=exp(-9.52*d)+spikes*exp(-4.64*d)*.437;
      light=vec3(2.64,1.541,.51);
    }else if(kind<4.5){
      alpha*=exp(-4.637*d)-.007;
      light=vec3(2.761,1.456,.496);
    }else{
      float ridge=pow(abs(cos(3.*a)),6.0);
      float rim=smoothstep(.01,.36,r)*(1.-smoothstep(.49,.87,r));
      alpha*=max(ridge,1.-smoothstep(.0,.52,d))*(1.-smoothstep(.624,.99,d))+.37*rim;
      light=vec3(1.31,1.55,1.876);
    }
    gl_FragColor=vec4(light,sat(alpha));
  }
`

function grains(root) {
  const count=528
  const shape=new T.PlaneGeometry(2,2)
  const mat=shader(grainVertex,grainFragment,{},{
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  })
  const dust=instances(root,shape,mat,{
    pointSize:[new Float32Array(count*4),4],alphaKind:[new Float32Array(count*4),4],
  })
  const {pointSize,alphaKind}=dust.geometry.attributes
  pointSize.setUsage(T.DynamicDrawUsage)
  alphaKind.setUsage(T.DynamicDrawUsage)
  dust.renderOrder=11
  let next=0
  const rnd=sequence(2067)
  const values=Array.from({length:173},()=>[rnd(),rnd(),rnd(),rnd(),rnd()])
  function add(point,size,opacity,type,turn=0,drift=0) {
    if(next>=count||opacity<.001||size<.0007)return
    pointSize.setXYZW(next,point.x,point.y,point.z,size)
    alphaKind.setXYZW(next++,opacity,type,turn,drift)
  }
  function commit() {
    dust.visible=next>0
    dust.geometry.instanceCount=next
    if(next>0)alphaKind.needsUpdate=pointSize.needsUpdate=true
    next=0
  }
  const p=v()
  function spray(point,age,count=22,yaw=0,strength=1,down=false,fall=.547){
    if(age<0||age>fall)return
    const s=age/fall
    for(let j=0;j<count;j++){
      const [a,b,c,d,e]=values[j]
      const f=clamp((s-.254*e)*1.236)
      const move=down?.184:.483
      const angle=down?TAU*a:yaw+Math.PI+(a-.5)*3.58
      const dist=(.073+move*f)*(.274+.913*b)
      p.copy(point)
      p.x+=Math.sin(angle)*dist
      p.z+=Math.cos(angle)*dist
      p.y+=down?.041*b-.67*f*f:.013+4*f*(1-f)*(.046+.182*b)
      const alpha=.627*hold(0,.071,.438,1,f)*strength
      add(p,.006+.014*c,alpha,down?flake:powder,13*d+f*5)
      if(j%3===2)add(p,.039+.047*c,alpha*.163,mist,c*4+f,d+f)
    }
  }
  function breath(point,age,yaw,weight=1) {
    if(age<0||age>1.236)return
    for(let j=0;j<10;j++) {
      const [a,b,c,d,e]=values[37+j]
      const f=clamp((age-.247*e)*1.037)
      if(f===0||f===1)continue
      const alpha=hold(.019,.241,.423,.995,f)
      const h=(.087+.271*f+.087*b)*weight
      const u=yaw+.394*(a-.5)
      p.copy(point)
      p.x+=Math.sin(u)*h-.118*f
      p.z+=Math.cos(u)*h
      p.y+=(-.021+.16*f*f+.114*(c-.5))*weight
      add(p,(.117+.194*f+.05*d)*weight,alpha*(.037+.037*e),mist,a*6+f,8*c+f)
    }
  }
  return {add,commit,spray,breath,values}
}

function makeWish(root) {
  const pos=[]
  const push=(p,q,r)=>pos.push(...p,...q,...r)
  const corner=(i,k=1,z=0)=>v(Math.sin(i*Math.PI/5)*k*(i%2?.454:1),
    Math.cos(i*Math.PI/5)*k*(i%2?.454:1),z)
  for(let i=0;i<10;i++){
    for(const side of [-1,1]) {
      const a=corner(i,1,.043*side),b=corner(i+1,1,.043*side)
      push(a,b,v(0,0,.391*side))
      if(side===1){
        const c=corner(i,1,-.043),d=corner(i+1,1,-.043)
        push(c,a,b)
        push(c,b,d)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.computeVertexNormals()
  const star=mesh(root,geo,shader(/* glsl */`
    varying vec3 n;
    void main(){
      n=normalize(mat3(modelMatrix)*normal);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }
  `,/* glsl */`
    varying vec3 n;
    void main(){
      float f=.34+1.53*pow(abs(dot(normalize(n),normalize(vec3(-.48,.51,.723)))),4.);
      gl_FragColor=vec4(vec3(1.66,.812,.263)*f+vec3(.473,.236,.14),1.);
    }
  `,{},{side:T.DoubleSide}))
  star.visible=false
  return star
}

function wishEffect(star,grains,elder,t) {
  const active=t>1.272&&t<5.473
  star.visible=active&&t>=3.039&&t<4.297
  if(!active)return
  const yaw=elder.root.rotation.y
  const hand=elder.arms[0].grip.getWorldPosition(v()).lerp(elder.arms[1].grip.getWorldPosition(v()),.5)
  hand.y+=.099
  const reach=along(elder.root.position,yaw,-.214,1.791,1.172)
  const flight=smooth(2.478,3.231,t)
  const glow=hold(1.336,1.847,4.019,4.843,t)
  const turn=smooth(3.064,4.244,t)
  const form=hold(2.992,3.282,4.039,4.296,t)
  star.position.copy(hand).lerp(reach,flight)
  star.position.y+=.144*arc(2.466,3.196,t)
  star.rotation.set(.116*Math.sin(t*4.1),yaw+Math.PI*turn,.079*Math.sin(t*6.5),'YXZ')
  star.scale.setScalar(.151*form)
  grains.add(star.position,.391,.237*glow,flare)
  if(uniforms.uGlint)uniforms.uGlint.value.set(...star.position,.882*glow)
  const p=v()
  for(let i=0;i<88;i++){
    const [a,b,c,d,e]=grains.values[i]
    const lift=hold(1.373+.497*e,1.907+.421*e,3.119+.19*c,3.553+.22*c,t)
    const scatter=clamp((t-4.067-.126*e)/1.124)
    const float=hold(4.088,4.347,4.686,5.227+.192*a,t)
    const angle=a*TAU+t*(.461+2.423*b)
    const spread=.091*(1-.894*form)+.227*(1-form)*arc(2.248,3.402,t)
    const radius=(spread+.937*scatter)*(.249+.81*d)
    p.copy(star.position)
    p.x+=Math.sin(angle)*radius
    p.z+=Math.cos(angle)*radius
    p.y+=(c-.414)*spread*1.71+scatter*(.86*(b-.354)-.913*scatter)
    grains.add(p,.009+.032*a,lift*.907,spark,TAU*c)
    grains.add(p,.012+.018*c,float*.479,flake,7*b+scatter*4)
  }
}

export function makeWeather(root) {
  const field=grains(root)
  const star=makeWish(root)
  function update(f,b,actors,marks) {
    const {clock,action,story,seed=0}=f
    const t=story??0
    const {deer:d,santa:s,rabbit:r}=actors
    const act=id=>action?.id===id?action.t:-1
    const paw=act('deer'),hop=act('rabbit')
    wishEffect(star,field,s,action?.variant===1?act('santa'):-1)
    if(f.reduced){field.commit();return}
    if(d.root.visible){
      const nose=d.nose.getWorldPosition(v())
      const yaw=b.deerYaw+d.neck.rotation.y+d.head.rotation.y
      for(const start of [54.067,55.975,57.778,59.013,60.701,62.57,72.294])field.breath(nose,t-start,yaw)
      field.breath(nose,paw-1.934,yaw,1.176)
      if(paw>0){
        const heel=d.legs[0].hoof.getWorldPosition(v())
        heel.y=terrain(heel.x,heel.z)+.014
        for(const start of [.889,1.459])field.spray(heel,paw-start,23,b.deerYaw)
        if(action?.variant===0)for(const side of [-1,1]) {
          const tip=d.head.localToWorld(v(side*.311,.427,-.138))
          field.spray(tip,paw-2.862-.047*side,18,0,.861,true,.765)
        }
      }
      const lantern=hold(53.69,54.227,55.329,56.761,t)
      if(lantern){
        for(const [i,bell] of d.bells.entries()){
          const at=bell.localToWorld(v(0,-.066,.044))
          const shine=lantern*(.682+.279*Math.sin(clock*12.553+i*.815))
          field.add(at,.107,shine*.261,flare)
          field.add(at,.031,shine,spark,clock*.382)
        }
      }
      if(t>53.2&&t<77.76)for(const mark of marks) {
        const age=t-mark.start
        if(age>=0&&age<.543)field.spray(mark.at,age,14,mark.yaw,mark.strength)
      }
    }
    if(s.root.visible){
      for(const start of [62.036,62.167])field.spray(s.root.position,t-start,22,b.santaYaw)
      for(const start of [74.308,74.606])field.spray(s.arms[1].grip.getWorldPosition(v()),t-start,16,b.santaYaw,.752,true)
      for(const [j,start] of [63.08,67.09,70.49].entries()) {
        const age=t-start
        if(age<0||age>.842)continue
        for(let k=0;k<38;k++) {
          const [a,c,d,e]=field.values[k]
          const w=(j===0?.861:j===1?.74:.59)*Math.sin(TAU*c)
          const q=along(b.boxes[j],0,w,.661+age*(1.026*d-.992),.572*Math.cos(TAU*c))
          field.add(q,.018+.013*e,.784*hold(.04*a,.21+.119*a,.314+.186*d,.616+.199*a,age),spark,e*TAU)
        }
      }
    }
    if(r.root.visible) {
      for(const start of [8.172,8.721,9.742,goldBeat.snow])field.spray(b.rabbit,t-start,18,b.rabbitYaw,.738)
      // 起跳后，上一处落脚扬起的雪仍从原地扩散。第二次轻抖从举起的松果上落雪。
      if(b.pawPrints){
        for(const [,when,at,yaw] of b.pawPrints)field.spray(at,hop-when,21,yaw,.826)
        if(action.variant){
          const snow=along(b.rabbit,b.rabbitYaw,0,0,.243)
          snow.y=terrain(snow.x,snow.z)
          field.spray(snow,hop-2.096,13,b.rabbitYaw,.75)
          if(b.powder)field.spray(b.powder,hop-2.802,13,b.rabbitYaw,.75,true,.467)
        }
      }
      field.breath(r.nose.getWorldPosition(v()),t-7.609,b.rabbitYaw,.527)
      field.spray(b.lift.ring,t-goldBeat.hook-.023,23,0,.814,true,.729)
    }
    if(story==null&&!action&&!f.gift&&f.ending==null&&!(f.wish>=0)) {
      const age=(clock+Math.abs(Number(seed)||0)%7)%16.732
      if(age<1.3)field.breath(d.nose.getWorldPosition(v()),age,b.deerYaw)
      if(age>7.243&&age<8.53)field.breath(r.nose.getWorldPosition(v()),age-7.243,b.rabbitYaw,.49)
      if(age>12.541&&age<13.84)field.breath(s.head.localToWorld(v(0,-.103,.323)),age-12.541,b.santaYaw,.782)
    }
    field.commit()
  }
  return {update}
}
