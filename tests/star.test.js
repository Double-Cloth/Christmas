import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Matrix4, Raycaster } from 'three'
import { v } from '../src/shared.js'
import { starPoint } from '../src/craft.js'
import { growFir } from '../src/branches.js'
import { planTree } from '../src/layout.js'
import { makeCast } from '../src/cast/index.js'
import { makeOrnaments } from '../src/ornaments.js'
import { materials } from '../src/materials.js'
import { cradle, guideStar, starBeat } from '../src/cast/star.js'

const plan=planTree()
growFir(plan)
const cast=makeCast(new Group(),{},plan)
const {tray,tab,rig}=cast.bench.pulley
const {robin}=cast.actors
const decor=makeOrnaments(new Group(),plan,materials()),{star}=decor
const at=n=>n.getWorldPosition(v())
const near=(a,b,eps=1e-5)=>assert.ok(a.distanceTo(b)<eps,`${a.toArray()} 未对齐 ${b.toArray()}`)
function run(t) {
  const b=cast.update({story:t,aspect:16/9,quality:1,time:t??0})
  decor.update(t??0,-1,false,t,b)
  star.updateMatrixWorld(true)
  return b
}

test('金星随支座转出，套筒唇口安放在真实铜托平肩，向上提清短销才向外飞',()=>{
  const {depth,pin}=cradle
  run(23.2)
  assert.equal(star.visible,false)
  assert.equal(rig.root.visible,false)
  const {enter,clear}=starBeat
  const ray=new Raycaster()
  run(enter)
  // 托台和短销按实际关节查截面，不能只把两个空的轴心放在相同位置。
  const vertices=[]
  for(const mesh of rig.blocks){
    const {position,bone}=mesh.geometry.attributes
    for(let i=0;i<position.count;i++)if(bone.getX(i)===tray.userData.bone){
      vertices.push(v().fromBufferAttribute(position,i))
    }
  }
  assert.ok(vertices.filter(p=>Math.abs(p.y)<1e-6&&Math.hypot(p.x,p.z)>.072).length>=24)
  assert.ok(Math.abs(Math.max(...vertices.map(p=>p.y))-pin)<1e-6)
  assert.ok(vertices.filter(p=>p.y>0).every(p=>Math.hypot(p.x,p.z)<.025))
  const rest=at(tray)
  for(let j=0;j<12;j++){
    const a=j*Math.PI/6
    ray.set(rest.clone().add(v(.048*Math.sin(a),-.11,.048*Math.cos(a))),v(0,1,0))
    const hit=ray.intersectObject(star)[0]
    assert.ok(Math.abs(hit.point.y-rest.y)<1e-5)
  }
  const elapsed=[23.24,23.56,23.92,31.181,33.14,37.48,40.653,...Array.from({length:242},(_,i)=>44+i/60),enter,clear]
  const bands=cast.root.children.find(o=>o.geometry?.attributes.tint)
  for(const t of [...elapsed,...elapsed.toReversed()]){
    const b=run(t)
    assert.ok(star.visible&&rig.root.visible&&tray.visible)
    assert.ok(bands.geometry.drawRange.count<=bands.geometry.index.count)
    const rim=star.localToWorld(v(0,-depth,0))
    if(t<=enter)near(rim,at(tray))
    if(t>=enter&&t<=clear){
      assert.ok(Math.hypot(rim.x-rest.x,rim.z-rest.z)<1e-5)
      assert.ok(rim.y>=rest.y-1e-6)
      assert.equal(b.starRig.rotation.z,0)
    }
    if(t>=clear)assert.ok(rim.y>rest.y+pin+.04)
  }
})

test('知更鸟先衔铜耳再提星，牵住时喙尖、铜耳和绳长一致，松喙后卷簧回收',()=>{
  const {catch:grasp,enter,release,free}=starBeat
  const start=run(grasp).star
  const rim=[]
  for(const mesh of rig.blocks){
    const {position,bone}=mesh.geometry.attributes
    for(let i=0;i<position.count;i++)if(bone.getX(i)===tab.userData.bone)rim.push(v().fromBufferAttribute(position,i))
  }
  assert.ok(Math.min(...rim.map(p=>p.length()))<.0046)
  for(const dir of [1,-1]){
    let previous
    const n=Math.ceil((free-grasp)*60)
    for(let j=0;j<=n;j++){
      const t=grasp+(dir===1?j:n-j)*(free-grasp)/n
      const b=run(t)
      const eye=star.localToWorld(v(0,.547,.004)),ring=at(tab)
      const length=eye.distanceTo(ring)
      if(t<=enter)near(start,b.star)
      if(t<=release){
        near(ring,at(robin.bill))
        assert.ok(Math.abs(length-.346)<1e-6)
      }
      if(previous)assert.ok((length-previous)*dir<1e-6)
      previous=length
    }
  }
  for(const t of [free,null,0,4.588,78.46,free]){
    run(t)
    near(star.position,v(.003,9.442,0))
    near(at(tab),star.localToWorld(v(0,.598,.004)))
    assert.equal(star.visible,true)
    assert.equal(star.scale.x,1)
  }
  for(const rate of [30,60,120]){
    for(const cut of [grasp,enter,starBeat.clear,release,free]){
      const a=guideStar(cut-1/rate),b=guideStar(cut+1/rate)
      assert.ok(a.star.distanceTo(b.star)<.23)
      const l=guideStar(cut-.00001),r=guideStar(cut+.00001)
      near(l.star,r.star,.0001)
    }
  }
})

// 星面以十个扇区拼成。用顶点到该边的投影换算半径，分别核对凸面和包边的厚度。
const edges=Array.from({length:10},(_,i)=>{
  const a=starPoint(i,1),b=starPoint(i+1,1)
  const n=v(a.y-b.y,b.x-a.x)
  return n.divideScalar(a.dot(n))
})
function insideStar(p) {
  if(p.y<-.454||Math.abs(p.z)>.188)return false
  const i=Math.floor(Math.atan2(p.x,p.y)*5/Math.PI)
  const r=edges[(i+10)%10].dot(p)
  if(r>.56)return false
  const height=r<.533?.188-.154*r/.533:.034-.012*(r-.533)/.027
  return Math.abs(p.z)<height
}
function tubeGap({x,y,z}) {
  const r=Math.hypot(x,z)
  const outer=.038+.014*Math.min(1,Math.max(0,(-y-.222)/.221))
  return Math.min(Math.max(r-outer,-cradle.depth-y,y+.2175),
    Math.hypot(r-.05,y+.41)-.006,Math.hypot(r-.05,y+.44)-.006,Math.hypot(r-.041,y+.255)-.006)
}

test('松鼠逐枝双手贴住套筒，转脸和收掌都让开星角，手臂保持原长',()=>{
  const {squirrel}=cast.actors
  const {arms,head,nose,eyes}=squirrel
  const joints=[...arms.map(a=>a.end),head,nose,...eyes].map(node=>node.userData.bone)
  const points=[]
  for(const mesh of squirrel.blocks){
    const {position,bone}=mesh.geometry.attributes
    for(let i=0;i<position.count;i++){
      const k=bone.getX(i),id=joints.indexOf(k)
      if(id>=0)points.push({local:v().fromBufferAttribute(position,i),id,k,j:bone.getY(i),w:bone.getZ(i)})
    }
  }
  for(let j=0;j<joints.length;j++)assert.ok(points.some(d=>d.id===j))
  const local=new Matrix4(),p=v(),q=v(),bones=squirrel.mat.uniforms.bones.value
  const holds=new Set()
  const times=Array.from({length:219},(_,i)=>48.53+i/60)
  for(const t of [...times,...times.toReversed()]){
    const b=run(t)
    local.copy(star.matrixWorld).invert()
    const gap=[Infinity,Infinity]
    for(const d of points){
      p.copy(d.local).applyMatrix4(bones[d.k])
      if(d.w)p.lerp(q.copy(d.local).applyMatrix4(bones[d.j]),d.w)
      p.applyMatrix4(local)
      if(insideStar(p))assert.fail(`${t} 秒第 ${d.k} 号关节擦入星面 ${p.toArray()}`)
      if(d.id<2)gap[d.id]=Math.min(gap[d.id],tubeGap(p))
    }
    for(const [i,a] of arms.entries()){
      assert.equal(a.upper.userData.stretch,1)
      assert.equal(a.lower.userData.stretch,1)
      assert.ok(gap[i]>=0,`${t} 秒第 ${i} 只爪与金属交叠 ${-gap[i]}`)
      if(b.starGrip===1){
        holds.add(b.perchStep.from)
        assert.ok(gap[i]<.001,`${t} 秒未贴住套筒 ${gap[i]}`)
      }
    }
  }
  assert.equal(holds.size,5)
})

test('知更鸟抬头寻环，衔住前张喙，对准提耳后受力再起飞，离开时翅尾避开星面',()=>{
  const {catch:grasp,release}=starBeat
  const direction=()=>at(robin.bill).sub(at(robin.head)).normalize()
  run(47.128)
  assert.ok(direction().y>.21)
  for(const t of [grasp-.105,grasp-.074,release+.084]){
    const b=run(t)
    assert.ok(robin.lower.rotation.x>.226)
    const aim=b.starRig.ring.clone().sub(at(robin.head)).normalize()
    assert.ok(aim.dot(direction())>.954)
  }
  run(grasp)
  assert.ok(robin.lower.rotation.x<.104)
  const local=new Matrix4(),p=v(),q=v()
  const bones=robin.mat.uniforms.bones.value
  for(const dir of [1,-1]){
    for(let j=0;j<=146;j++){
      const t=51.684+(dir===1?j:146-j)/120
      run(t)
      local.copy(star.matrixWorld).invert()
      for(const mesh of robin.blocks){
        const {position,bone}=mesh.geometry.attributes
        for(let i=0;i<position.count;i++){
          p.fromBufferAttribute(position,i).applyMatrix4(bones[bone.getX(i)])
          const w=bone.getZ(i)
          if(w)p.lerp(q.fromBufferAttribute(position,i).applyMatrix4(bones[bone.getY(i)]),w)
          p.applyMatrix4(local)
          if(insideStar(p))assert.fail(`${t} 秒羽毛碰到星角 ${p.toArray()}`)
        }
      }
    }
  }
})

test('金星从绞盘上行时空叉避开星面，归巢枝不横穿扶星和回程的松鼠',()=>{
  const {beds,sprigs}=cast.bench.roost
  const list=[]
  const {head,eyes,nose}=cast.actors.squirrel
  const local=new Matrix4(),p=v(),q=v()
  for(const bed of beds){
    const ids=new Set()
    for(const s of sprigs){
      if(!bed.nodes.includes(s.twig)||!s.id?.startsWith('star')&&s.id!=='crown'&&s.bird!=='nest')continue
      ids.add(s.twig.userData.bone)
      ids.add(s.tip.userData.bone)
    }
    const bones=bed.mat.uniforms.bones.value
    for(const mesh of bed.blocks){
      const {position,bone}=mesh.geometry.attributes
      for(let i=0;i<position.count;i++){
        const k=bone.getX(i)
        if(!ids.has(k))continue
        list.push({a:v().fromBufferAttribute(position,i),from:bones[k],to:bones[bone.getY(i)],w:bone.getZ(i)})
      }
    }
  }
  assert.ok(list.length>2000)
  for(const dir of [1,-1]){
    for(let i=0;i<=167;i++){
      const n=dir===1?i:167-i
      const t=n<108?48.114+n/30:55.166+(n-108)/30
      run(t)
      local.copy(star.matrixWorld).invert()
      const center=at(head),chin=at(nose),left=at(eyes[0]),right=at(eyes[1])
      for(const {a,from,to,w} of list){
        p.copy(a).applyMatrix4(from)
        if(w)p.lerp(q.copy(a).applyMatrix4(to),w)
        if(Math.abs(p.y-center.y)<.219&&(p.distanceToSquared(center)<.11**2||
          p.distanceToSquared(chin)<.023**2||p.distanceToSquared(left)<.027**2||p.distanceToSquared(right)<.027**2)){
          assert.fail(`${t} 秒枝尖擦脸 ${p.toArray()}`)
        }
        if(Math.abs(p.y-star.position.y)>.59)continue
        p.applyMatrix4(local)
        if(insideStar(p)||tubeGap(p)<0)assert.fail(`${t} 秒空载脚杈碰星 ${p.toArray()}`)
      }
    }
  }
})
