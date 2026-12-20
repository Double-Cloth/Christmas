import * as T from 'three'
import { clamp, mesh, mix, sequence, shader, smooth, TAU, v } from '../shared.js'
import { ring } from '../craft.js'
import { worldVertex } from '../materials.js'
import { halo, range } from './atelier.js'

function ripples(root) {
  const circles=range(4,i=>{
    const tint=shader(worldVertex,/* glsl */`
      uniform float shine;
      void main(){
        gl_FragColor=vec4(vec3(.41,.737,1.)*shine,1.);
      }
    `,{shine:{value:0}},{transparent:true,depthWrite:false,blending:T.AdditiveBlending})
    const arc=mesh(root,ring(1,.017,53),tint)
    arc.rotation.x=Math.PI*.5
    arc.renderOrder=5
    return arc
  })
  return (age,level,x,z,which=0)=>{
    for(let i=0;i<2;i++) {
      const r=circles[2*which+i]
      const f=(age-i*.127)/.492
      r.visible=f>0&&f<1
      if(!r.visible)continue
      r.position.set(x,level+.005,z)
      r.material.uniforms.shine.value=(1-smooth(.422,1,f))*.94
      const size=mix(.013,.119,f**.677)
      r.scale.set(size,.684*size,.074)
    }
  }
}

// 水滴不依赖上一帧的速度积分。拖动、回放或收纳不会遗留上一轮的星雾。
export function makeSpray(ctx,m,whale,dial) {
  const {seed,root}=ctx
  const ripple=ripples(root)
  const rnd=sequence(seed+728)
  const drops=new T.InstancedMesh(new T.SphereGeometry(1,7,5),m.drop,128)
  drops.frustumCulled=false
  root.add(drops)
  const motes=range(62,i=>({
    angle:rnd(0,TAU),radius:rnd(.029,.138),apex:rnd(.057,.196),size:rnd(.0016,.0055),
    launch:i<6?i*.023:rnd(0,.372),life:rnd(.643,.906),
  }))
  const shine=halo(root,v(),.048,'#c8efff')
  const sun=mesh(root,new T.IcosahedronGeometry(.0081,1),m.shine)
  const bead=new T.Object3D()
  const vent=v(),point=v(),end=v()
  let count=0
  function drop(pos,r,angle) {
    const edge=Math.hypot(pos.x/.441,pos.z/.287)
    if(edge>1){
      pos.x/=edge
      pos.z/=edge
    }
    bead.position.copy(pos)
    bead.rotation.z=angle
    bead.scale.set(r,1.828*r,r)
    bead.updateMatrix()
    drops.setMatrixAt(count++,bead.matrix)
  }
  function spray(origin,age,n,level,scale,reduced,jet=false){
    if(age<0||age>1.311)return
    const number=reduced?Math.ceil(n*.34):n
    for(let i=0;i<number;i++){
      const {angle,radius,apex,size,launch,life}=motes[i]
      const s=(age-launch*(jet?1:.37))/(life*(jet?1:.681))
      if(s<0||s>1)continue
      const r=radius*scale
      const x=Math.cos(angle)*r,z=Math.sin(angle)*r
      const h=apex*scale*(reduced?.624:1)
      point.set(origin.x+x*(jet?s**1.41:s),mix(origin.y,level,s*s)+4*h*s*(1-s),
        origin.z+z*s)
      drop(point,size*(1-smooth(.83,1,s))*(jet?.84:.91),x*(s-.51)*13.)
    }
  }
  const spout=halo(root,v(),.061,'#bee4ff')
  function update(frame,sea) {
    const {reduced,show,action,elapsed,close}=frame
    const {level,t}=sea
    count=0
    const mist=action==='mist'?elapsed:!action?show-5.389:-1
    let sparkle=0,foam=0
    if(close<.065){
      if(mist>=0&&mist<1.896){
        root.worldToLocal(whale.breath.getWorldPosition(vent))
        spray(vent,mist,61,level,1,reduced,true)
        foam=.273*smooth(.002,.105,mist)*(1-smooth(.318,.463,mist))
        spout.node.position.copy(vent)
        const q=clamp((mist-.173)/.781)
        if(q>0&&q<1){
          end.set(-.076,-.076,.019)
          root.worldToLocal(dial.disc.localToWorld(end))
          sun.position.lerpVectors(vent,end,q)
          sun.position.y+=.208*Math.sin(q*Math.PI)
          sun.position.z+=.064*Math.sin(q*Math.PI)
          const amount=.46+.54*Math.sin(q*Math.PI)
          sun.scale.setScalar(amount)
          shine.node.position.copy(sun.position)
          sparkle=amount
        }
      }
      if(!action)spray(vent.set(-.275,level+.024,.057),show-3.864,21,level,.544,reduced)
      if(t>=0){
        spray(vent.set(-.241,level+.006,.033),t-.853,14,level,.421,reduced)
        spray(vent.set(.087,level+.019,.041),t-1.663,17,level,.523,reduced)
        spray(vent.set(-.245,level+.016,.032),t-2.156,29,level,.748,reduced)
        spray(vent.set(.294,level+.019,.054),t-3.258,46,level,.79,reduced)
        spray(vent.set(-.126,level+.029,.019),t-3.812,24,level,.485,reduced)
      }
    }
    const age=close>.062?-1:mist>=0?mist-.781:t-3.65
    ripple(age,level,mist>=0?.186:.235,.091)
    ripple(close>.062?-1:t-2.411,level,-.221,.039,1)
    spout(foam)
    shine(sparkle)
    sun.visible=sparkle>0
    drops.visible=count>0
    drops.count=count
    if(count)drops.instanceMatrix.needsUpdate=true
  }
  return update
}

