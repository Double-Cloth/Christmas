import assert from 'node:assert/strict'
import test from 'node:test'
import { Group, Quaternion, Ray, Triangle } from 'three'
import { terrain } from '../src/clearing.js'
import { gifts, planTree } from '../src/layout.js'
import { materials } from '../src/materials.js'
import { smooth, v } from '../src/shared.js'
import { makeWrapping, wrapBounce } from '../src/wrapping.js'
import { makeCast } from '../src/cast/index.js'
import { tagAdjustment } from '../src/cast/carry.js'
import { hoofOffset, trot } from '../src/cast/riders.js'

const cast=makeCast(new Group(),{},planTree())
const {santa,deer}=cast.actors
const aspects=[16/9,390/844]

test('老人移步提盒时髋先转、靴底锁雪，两膝和双靴均不交叉',()=>{
  const last=[],prev=[]
  const axis=v(),q=new Quaternion()
  for(let j=0;j<=1740;j++){
    const t=62.35+j/120
    const b=cast.update({story:t,time:t,seed:7177,quality:1,aspect:16/9})
    axis.set(1,0,0).applyQuaternion(santa.hip.getWorldQuaternion(q))
    const [left,right]=santa.legs
    const width=joint=>right[joint].getWorldPosition(v()).sub(left[joint].getWorldPosition(v())).dot(axis)
    assert.ok(width('end')>.231&&width('lower')>.32,'跨步过窄 '+t)
    assert.ok(b.santaFeet.some(mark=>mark.weight))
    for(const [k,leg] of santa.legs.entries()){
      const ankle=leg.end.getWorldPosition(v()),knee=leg.lower.getWorldPosition(v())
      const pad=leg.end.localToWorld(leg.pad.clone()),mark=b.santaFeet[k]
      assert.ok(ankle.distanceTo(leg.upper.getWorldPosition(v()))<.596)
      assert.ok(knee.y-terrain(knee.x,knee.z)>.165,'膝盖入雪 '+t)
      assert.ok(pad.distanceTo(mark.point)<1e-7)
      if(mark.weight&&prev[k])assert.ok(pad.distanceTo(prev[k])<1e-7,'承重靴滑移 '+t)
      prev[k]=mark.weight?pad:null
      if(last[k]){
        assert.ok(ankle.distanceTo(last[k].ankle)<.142,'迈步过急 '+t)
        assert.ok(knee.distanceTo(last[k].knee)<.113,'膝盖翻转 '+t)
      }
      last[k]={knee,ankle}
    }
  }
})

test('红盒星签被指尖拨正后才回摆，左右手掌分别跟随星签和提耳',()=>{
  const spec=gifts[2]
  const locate=palm=>palm.grip.getWorldPosition(v())
  for(const aspect of aspects){
    const run=t=>cast.update({story:t,time:t,seed:7177,quality:1,aspect})
    for(const t of [0,5,72.12,72.301,72.338,73.912,80])assert.equal(tagAdjustment(t),0)
    for(let i=0;i<=80;i++){
      const t=72.34+i/365
      const {boxes}=run(t)
      const p=locate(santa.arms[0]).sub(boxes[2]).applyAxisAngle(v(0,1,0),-spec.yaw)
      const target=v(.217+.022*tagAdjustment(t),.456,.5419)
      assert.ok(p.distanceTo(target)<1e-7,'指尖与星签脱节 '+t)
    }
    const b=run(72.12)
    const hand=locate(santa.arms[1]).sub(b.boxes[2]).applyAxisAngle(v(0,1,0),-spec.yaw)
    assert.ok(Math.abs(hand.x+.5496)<1e-7&&Math.abs(hand.z+.218)<1e-7)
    run(72.438)
    assert.deepEqual(run(72.12).boxes,b.boxes)
  }
})

test('接盒和松手时腕、肘连续，最后一只手托住红盒直到落雪',()=>{
  const run=story=>cast.update({story,time:story,seed:7177,quality:1,aspect:16/9})
  for(const [start,end] of [[62.811,62.877],[66.529,66.792],[69.991,70.147],[70.753,70.872],[72.332,72.455]]){
    let before
    for(let i=0;i<=Math.ceil((end-start)*360);i++){
      const t=start+i/360
      run(t)
      const pose=santa.arms.map(({lower,end})=>({
        elbow:lower.getWorldPosition(v()),wrist:end.getWorldPosition(v()),
        bend:lower.getWorldQuaternion(new Quaternion()),
      }))
      if(before)for(const [k,{elbow,wrist,bend}] of pose.entries()){
        assert.ok(elbow.distanceTo(before[k].elbow)<.036,'肘部突然跳动 '+t)
        assert.ok(wrist.distanceTo(before[k].wrist)<.036,'腕部突然跳动 '+t)
        assert.ok(bend.angleTo(before[k].bend)<.143,'前臂翻转 '+t)
      }
      before=pose
    }
  }
  const b=run(72.12)
  const {w,d,yaw}=gifts[2]
  const palm=santa.arms[1].grip.getWorldPosition(v()).sub(b.boxes[2]).applyAxisAngle(v(0,1,0),-yaw)
  assert.ok(Math.abs(palm.x+w*.5+.0806)<1e-8)
  assert.ok(Math.abs(palm.z+d*.5-.17)<1e-8)
})

const sample=(t,aspect,variant=1,reduced=false,base=42.916)=>cast.update({
  story:null,time:base+t*1.25,seed:7177,quality:1,aspect,reduced,
  action:variant==null?null:{id:'deer',variant,t},
})
const pad=leg=>leg.hoof.localToWorld(v(0,-.067,.021))
let field
cast.root.traverse(n=>{
  if(n.renderOrder===11&&n.geometry?.attributes.pointSize)field=n.geometry
})
const powder=()=>{
  const {alphaKind,pointSize}=field.attributes,points=[]
  for(let i=0;i<field.instanceCount;i++){
    if(alphaKind.getY(i)===1)points.push(v().fromBufferAttribute(pointSize,i))
  }
  return points
}

// 从每个掌面、拇指和指端的实顶点沿手掌法线投向吻部或额头。距离为负表示皮面越过了毛面。
const vertices=(actor,node)=>{
  const points=[]
  for(const {geometry} of actor.blocks){
    const {bone,position}=geometry.attributes
    for(let i=0;i<bone.count;i++){
      if(bone.getX(i)===node.userData.bone&&!bone.getZ(i))points.push(v().fromBufferAttribute(position,i))
    }
  }
  return points
}

function separation(arm,nose){
  const target=nose?deer.nose:deer.head
  const triangles=[]
  for(const {geometry} of deer.blocks){
    const {bone,position}=geometry.attributes,indices=geometry.index.array
    for(let i=0;i<indices.length;i+=3){
      if(bone.getX(indices[i])!==target.userData.bone)continue
      const abc=[0,1,2].map(k=>v().fromBufferAttribute(position,indices[i+k]))
      if(abc.some(p=>nose?p.z>.031:p.y>.061&&p.z>.007&&Math.abs(p.x)<.096))triangles.push(abc)
    }
  }
  const outward=v(arm===santa.arms[0]?-1:1,0,0).applyQuaternion(arm.end.getWorldQuaternion(new Quaternion()))
  outward.applyQuaternion(target.getWorldQuaternion(new Quaternion()).invert())
  const ray=new Ray(v(),outward.clone().negate()),point=v()
  let gap=Infinity
  for(const node of [arm.end,arm.finger]){
    for(const p of vertices(santa,node)){
      ray.origin.copy(target.worldToLocal(node.localToWorld(p))).addScaledVector(outward,.096)
      for(const abc of triangles){
        if(ray.intersectTriangle(...abc,false,point))gap=Math.min(gap,ray.origin.distanceTo(point)-.096)
      }
    }
  }
  return gap
}

test('驯鹿耳窝、鼻梁和角叉表面朝外，鹿角两侧略有错落',()=>{
  const joints=[deer.head,deer.nose,...deer.ears].map(j=>j.userData.bone)
  const count=joints.map(()=>0)
  const face=new Triangle(),normal=v(),corner=v()
  for(const {geometry} of deer.blocks){
    const {bone,position,normal:vertexNormal}=geometry.attributes,faces=geometry.index.array
    for(let i=0;i<faces.length;i+=3){
      const k=joints.indexOf(bone.getX(faces[i]))
      if(k<0)continue
      face.a.fromBufferAttribute(position,faces[i])
      face.b.fromBufferAttribute(position,faces[i+1])
      face.c.fromBufferAttribute(position,faces[i+2])
      if(face.getArea()<1e-10)continue
      face.getNormal(normal)
      for(let j=0;j<3;j++){
        corner.fromBufferAttribute(vertexNormal,faces[i+j])
        assert.ok(normal.dot(corner)>.25)
      }
      count[k]++
    }
  }
  assert.ok(count.every(n=>n>0))
  const forks=vertices(deer,deer.head).filter(p=>p.y>.38)
  const top=side=>Math.max(...forks.filter(p=>side*p.x>0).map(p=>p.y))
  const difference=Math.abs(top(1)-top(-1))
  assert.ok(difference>.019&&difference<.037)
})


test('低头和收步时胸颈、膝和跗部蒙皮不折返，三只铃保持下垂并在各自的扣底滚动',()=>{
  const g=deer.blocks[0].geometry,faces=g.index.array
  const {bone,position,normal}=g.attributes
  const matrices=deer.mat.uniforms.bones.value
  const hinge=deer.sternum.userData.bone
  const pts=[],skin=[],ids=[],active=[]
  for(let i=0;i<bone.count;i++){
    const k=bone.getX(i)
    const leg=deer.legs.some(l=>k>=l.lower.userData.bone&&k<l.hoof.userData.bone)
    if(!leg&&k!==hinge&&bone.getY(i)!==hinge)continue
    pts[i]=v()
    skin[i]=v()
    ids.push(i)
  }
  for(let i=0;i<faces.length;i+=3)if(pts[faces[i]])active.push(i)
  assert.ok(active.length>0)
  const tri=new Triangle(),tmp=v(),n=v()
  const spans=deer.bells.map(bell=>{
    const ring=vertices(deer,bell).filter(p=>p.y>-.025&&Math.abs(p.x)<.0032)
    const fixed=vertices(deer,deer.collar).filter(p=>bell.position.distanceTo(p)<.023)
    assert.ok(ring.length&&fixed.length)
    return {bell,ring,fixed}
  })
  assert.equal(spans.length,3)
  const check=()=>{
    for(const i of ids){
      const a=matrices[bone.getX(i)],b=matrices[bone.getY(i)],w=bone.getZ(i)
      pts[i].fromBufferAttribute(position,i).applyMatrix4(a)
        .lerp(tmp.fromBufferAttribute(position,i).applyMatrix4(b),w)
      skin[i].fromBufferAttribute(normal,i).transformDirection(a)
        .lerp(tmp.fromBufferAttribute(normal,i).transformDirection(b),w).normalize()
    }
    for(const i of active){
      tri.set(pts[faces[i]],pts[faces[i+1]],pts[faces[i+2]])
      if(tri.getArea()<1e-10)continue
      tri.getNormal(n)
      for(let j=0;j<3;j++)assert.ok(n.dot(skin[faces[i+j]])>.12)
    }
    for(const {bell,ring,fixed} of spans){
      assert.ok(bell.getWorldPosition(tmp).y-bell.localToWorld(v(0,-.103,0)).y>.074)
      let near=Infinity
      for(const p of ring){
        tmp.copy(p).applyMatrix4(bell.matrix)
        for(const q of fixed)near=Math.min(near,tmp.distanceToSquared(q))
      }
      assert.ok(near>0&&near<.003**2)
    }
  }
  for(const aspect of aspects){
    for(const t of [53.74,58.5,60.865,61.169,72.43,72.765,73.3,74.15,76.38,76.735,77.519]){
      cast.update({story:t,time:t,seed:7177,quality:1,aspect})
      check()
    }
    for(const t of [.91,1.765,2.184,2.519,2.868,3.164]){
      for(const kind of [0,1]){sample(t,aspect,kind);check()}
    }
  }
})

test('跑坡、刹步和绕树时四条腿保持定长，支撑相不滑移，折返后逐关节还原',()=>{
  assert.ok(deer.nodes.length<=48)
  const soles=deer.legs.map(leg=>vertices(deer,leg.hoof).filter(p=>p.y<-.06))
  const stamps=deer.legs.map(leg=>hoofOffset(leg.side,leg.fore))
  const matrix=()=>deer.nodes.flatMap(n=>n.matrixWorld.elements)
  for(const aspect of aspects){
    const plant=[],turns=[],p=v(),posture=[]
    const seek=t=>cast.update({story:t,time:t,seed:7177,quality:1,aspect})
    for(let i=0;i<=1524;i++){
      const t=53.051+i/60
      const b=seek(t)
      if(i%93===0)posture.push([t,matrix()])
      const center=deer.body.getWorldPosition(v())
      if(turns.length===2){
        const change=turns.shift().add(center).addScaledVector(turns[0],-2)
        assert.ok(change.length()<.038)
      }
      turns.push(center)
      for(const [j,leg] of deer.legs.entries()){
        const phase=(t-stamps[j])/trot
        assert.equal(leg.upper.userData.stretch,1)
        const point=pad(leg)
        assert.ok(point.distanceTo(b.deerFeet[j].point)<1e-7)
        if(phase-Math.floor(phase)>.367){plant[j]=null;continue}
        if(plant[j])assert.ok(plant[j].distanceTo(point)<1e-7)
        plant[j]=point
        let low=Infinity
        for(const toe of soles[j]){
          p.copy(toe).applyMatrix4(leg.hoof.matrixWorld)
          low=Math.min(low,p.y-terrain(p.x,p.z))
        }
        assert.ok(low>-.011&&low<0)
      }
    }
    for(const [t,pose] of posture.reverse()){
      seek(t)
      assert.deepEqual(matrix(),pose)
    }
  }
})

test('鞍垫座面、里衬和包边闭合，落座压低软面，起身后复位',()=>{
  const g=deer.blocks[0].geometry,{bone,position}=g.attributes,faces=g.index.array
  const cushion=deer.cushion.userData.bone
  const points=[],edges=new Map()
  let upper=0,lower=0
  for(let i=0;i<bone.count;i++)if(bone.getY(i)===cushion){
    const p=v().fromBufferAttribute(position,i)
    points[i]=[p.x,p.y,p.z,bone.getZ(i)].map(x=>Math.round(x*1e5)).join('_')
    if(bone.getZ(i)===1)upper++
    if(bone.getZ(i)===0)lower++
  }
  assert.ok(upper>0&&lower>0)
  // 合并接缝上同位置同权重的点后，每条边应恰好由两侧三角形反向使用。
  for(let i=0;i<faces.length;i+=3){
    if(!points[faces[i]])continue
    for(let j=0;j<3;j++){
      const a=points[faces[i+j]],b=points[faces[i+(j+1)%3]]
      const key=[a,b].sort().join('|')
      const state=edges.get(key)??{count:0,winding:0}
      state.count++
      state.winding+=a<b?1:-1
      edges.set(key,state)
    }
  }
  assert.ok(edges.size>0)
  for(const {count,winding} of edges.values()){
    assert.equal(count,2)
    assert.equal(winding,0)
  }
  const height=t=>{
    cast.update({story:t,time:t,seed:7177,quality:1,aspect:aspects[0]})
    return deer.body.worldToLocal(deer.saddle.getWorldPosition(v())).y
  }
  const settled=height(62.45)
  for(const t of [53.65,55.141,58.315,60.207,60.729]){
    const pressure=settled-height(t)
    assert.ok(pressure>.012&&pressure<.022)
  }
  assert.ok(height(61.341)>settled&&height(61.341)-settled<.003)
  assert.ok(Math.abs(height(70.947)-settled)<1e-8)
})

test('快跑到刹停时裤座承在鞍面上，绒边压短并让开两膝和腰带',()=>{
  const {geometry}=deer.blocks[0]
  const {position,bone}=geometry.attributes,ids=geometry.index.array
  const seat=[]
  for(let i=0;i<ids.length;i+=3){
    const face=[ids[i],ids[i+1],ids[i+2]]
    if(face.every(k=>bone.getY(k)===deer.cushion.userData.bone&&bone.getZ(k)===1))
      seat.push(face.map(k=>v().fromBufferAttribute(position,k)))
  }
  assert.ok(seat.length>1000)
  const pants=vertices(santa,santa.hip)
  assert.ok(pants.length>500)
  const p=v(),touch=v(),ray=new Ray(v(),v(0,-1,0))
  let pitch,roll
  for(const t of [53.052,53.74,54.408,54.651,56.719,58.513,59.81,60.135,60.563,60.825]){
    cast.update({story:t,time:t,seed:7177,quality:1,aspect:aspects[0]})
    let gap=Infinity,area=0
    for(const ankle of santa.legs){
      const leg=deer.saddle.worldToLocal(ankle.end.getWorldPosition(v()))
      assert.ok(Math.abs(leg.x)>.429&&leg.y<-.201)
      assert.equal(ankle.upper.userData.stretch,1)
    }
    for(const point of pants){
      if(point.y>-.074)continue
      deer.cushion.worldToLocal(santa.hip.localToWorld(p.copy(point)))
      ray.origin.set(p.x,1,p.z)
      for(const triangle of seat)if(ray.intersectTriangle(...triangle,false,touch)){
        const clearance=p.y-touch.y
        gap=Math.min(gap,clearance)
        if(clearance<.006)area++
        break
      }
    }
    assert.ok(gap>0&&gap<.0002&&area>71)
    assert.ok(santa.hem.scale.y<.71&&santa.hem.position.y>.065)
    const trunk=santa.body.rotation
    pitch??=trunk.x
    if(Math.abs(trunk.x-pitch)>.036)roll=true
  }
  assert.ok(roll)
  sample(3,aspects[0],null)
  assert.equal(santa.hem.position.y,0)
})

test('离鞍时左靴从后桥上方越过，右靴先压雪，两团雪粉都留在原靴印',()=>{
  const ground=[62.289,62.058]
  const soles=santa.legs.map(l=>vertices(santa,l.end).filter(p=>p.y<-.1039))
  for(const aspect of aspects){
    const run=story=>cast.update({story,time:story,seed:7177,quality:1,aspect})
    const land=ground.map((t,i)=>run(t).santaFeet[i].point)
    let prev,over=false
    const left=santa.legs[0],near=santa.legs[1]
    const tracked=[santa.hip,santa.head,left.lower,left.end,near.lower,near.end,
      ...santa.arms.flatMap(l=>[l.lower,l.grip])]
    for(let j=0;j<=203;j++){
      const t=60.704+j/120,b=run(t)
      const pose=tracked.map(n=>n.getWorldPosition(v()))
      if(prev)pose.forEach((p,k)=>assert.ok(p.distanceTo(prev[k])<.096,'落靴前后关节骤跳 '+t))
      prev=pose
      const toe=deer.saddle.worldToLocal(pose[3].clone())
      if(Math.abs(toe.x)<.019&&toe.y>.215&&toe.z<-.38)over=true
      for(const {upper}of [...santa.legs,...santa.arms])assert.equal(upper.userData.stretch,1)
      for(const [i,leg] of santa.legs.entries()){
        let hit=Infinity
        for(const point of soles[i]){
          const p=leg.end.localToWorld(point.clone())
          hit=Math.min(hit,p.y-terrain(p.x,p.z))
        }
        assert.ok(hit>-.006)
        if(t<ground[i]-.012)assert.ok(hit>0)
        if(t>=ground[i]&&t<(i===1?62.298:62.423)){
          assert.ok(hit<0&&b.santaFeet[i].weight===1)
          assert.ok(leg.end.localToWorld(leg.pad.clone()).distanceTo(land[i])<1e-7)
        }
      }
      if(t>62.062)for(const [i,m] of b.santaPrints.entries()){
        assert.equal(m.start,ground[i])
        assert.ok(m.point.distanceTo(land[i])<1e-8)
      }
    }
    assert.ok(over)
    for(const t of [62.147,62.396]){
      run(t)
      const flakes=powder()
      assert.ok(flakes.length>0)
      run(80)
      run(t)
      assert.deepEqual(powder(),flakes)
    }
  }
})

test('左右手分别夹缰，缰头松开后扣回鞍侧，两只卷匣按各自收回的长度转动',()=>{
  const {cloth,slices,sides}=cast.bench.cords
  const {geometry}=cloth,{position}=geometry.attributes
  const p=v(),q=v()
  function patch(node){
    const triangles=[]
    for(const {geometry:g} of santa.blocks){
      const {position,bone}=g.attributes,ids=g.index.array
      for(let i=0;i<ids.length;i+=3){
        if(bone.getX(ids[i])===node.userData.bone)
          triangles.push(new Triangle(...[0,1,2].map(j=>v().fromBufferAttribute(position,ids[i+j]))))
      }
    }
    assert.ok(triangles.length>90)
    return triangles
  }
  const gloves=santa.arms.map(a=>[patch(a.end),patch(a.thumb)])
  for(const t of [0,53.055,54.413,55.629,56.775,59.394,60.894,61.062,61.331,61.447,61.586,62.35,74.301,80,null]){
    cast.update({story:t,time:t??81,seed:7177,quality:1,aspect:aspects[0]})
    const strips=geometry.drawRange.count/(sides*slices*6)
    assert.ok(strips>=4&&geometry.drawRange.count<=geometry.index.count)
    const pin=(i,j,k=0)=>v().fromBufferAttribute(position,((strips-4+i)*(slices+1)+j)*sides+k)
    const knot=(i,j)=>pin(i,j).lerp(pin(i,j,sides/2),.5)
    for(const [i,arm] of santa.arms.entries()){
      let length=0
      const side=2*i-1,start=knot(i,0),end=knot(i,slices)
      assert.ok(start.distanceTo(deer.collar.localToWorld(v(.258*side,.006,.006)))<2e-6)
      for(let j=1;j<=slices;j++)length+=knot(i,j-1).distanceTo(knot(i,j))
      const angle=(length-.527)/.027
      const expected=deer.collar.localToWorld(v(.264*side,.006+.022*Math.sin(angle),.033+.022*Math.cos(angle)))
      assert.ok(expected.distanceTo(knot(i+2,slices))<2e-5)
      if(!t||t>=arm.release+.5){
        assert.ok(end.distanceTo(deer.latch(i))<2e-6)
      }else if(t<=arm.release){
        for(const [index,node] of [arm.end,arm.thumb].entries()){
          let near=Infinity
          for(let j=0;j<sides;j++){
            node.worldToLocal(p.copy(pin(i,slices,j)))
            for(const tri of gloves[i][index]){
              tri.closestPointToPoint(p,q)
              near=Math.min(near,p.distanceTo(q))
            }
          }
          assert.ok(near>0&&near<.002,'掌侧和拇指都要扣住缰头 '+near)
        }
      }
    }
  }
})

test('红盒落定后鹿鼻压住盖面，探入和收回时全程避开绒结、缎带和星签绳',()=>{
  const spec=gifts[2],box=new Group(),wrap=makeWrapping(box,spec,materials())
  const tip=vertices(deer,deer.nose)
  const radius=Math.max(...tip.map(p=>p.length()))
  const face=new Triangle(),point=v(),center=v()
  for(let k=0;k<=100;k++){
    const t=72.16+k/60
    const b=cast.update({story:t,time:t,seed:7177,quality:1,aspect:aspects[0]})
    const move=smooth(72.143,72.401,t)*(1-smooth(72.713,73.912,t))
    wrap(-1,wrapBounce(2,t),false,move)
    box.position.copy(b.boxes[2])
    box.rotation.y=spec.yaw
    box.updateMatrixWorld(true)
    deer.nose.getWorldPosition(center)
    let near=Infinity
    box.traverseVisible(o=>{
      if(!o.isMesh)return
      const {position}=o.geometry.attributes,idx=o.geometry.index
      const q=o.worldToLocal(center.clone())
      for(let i=0;i<(idx?.count??position.count);i+=3){
        face.a.fromBufferAttribute(position,idx?idx.getX(i):i)
        face.b.fromBufferAttribute(position,idx?idx.getX(i+1):i+1)
        face.c.fromBufferAttribute(position,idx?idx.getX(i+2):i+2)
        face.closestPointToPoint(q,point).applyMatrix4(o.matrixWorld)
        near=Math.min(near,point.distanceToSquared(center))
      }
    })
    assert.ok(near>(radius+.01)**2&&Number.isFinite(near))
    let gap=Infinity
    for(const p of tip){
      point.copy(p).applyMatrix4(deer.nose.matrixWorld)
      gap=Math.min(gap,point.y-box.position.y-spec.h-.071)
    }
    assert.ok(gap>0)
    if(t>=72.739&&t<=73.221){
      assert.ok(gap<.0002)
      assert.ok(Math.abs(box.worldToLocal(center).x)+radius<spec.w*.5)
      assert.ok(Math.abs(center.z)+radius<spec.d*.5)
    }
  }
})

test('横屏刨雪和待机低头时先让开老人，角叉从帽檐外绕过',()=>{
  const antlers=vertices(deer,deer.head).filter(p=>p.y>.146)
  assert.ok(antlers.length>0)
  // 帽檐、帽冠、脸和厚大衣的包围体各自随骨骼转动。投回同一角叉坐标系再量。
  const targets=[
    [santa.head,v(0,0,.015),.351],[santa.hat,v(),.326],
    [santa.crown,v(.036,.113,-.041),.288],[santa.body,v(0,.241,.009),.439],
  ]
  for(const base of [0,105.2])for(const active of [false,true]){
    for(let i=0;i<=96;i++){
      const t=(active?1:2.19)+i/48
      const b=cast.update({
        story:null,time:base+t,seed:7177,aspect:aspects[0],quality:1,
        action:active?{id:'deer',variant:0,t}:null,
      })
      for(const [node,center,r] of targets){
        const q=deer.head.worldToLocal(node.localToWorld(center.clone()))
        let distance=Infinity
        for(const p of antlers)distance=Math.min(distance,p.distanceToSquared(q))
        assert.ok(distance>r*r)
      }
      for(const [j,leg] of deer.legs.entries()){
        assert.ok(leg.upper.userData.stretch<1.08)
        assert.ok(pad(leg).distanceTo(b.deerFeet[j].point)<1e-7)
      }
    }
  }
})

test('两次落蹄后雪粉从原脚印扬起，倒拖可复采，减少动态不喷粉',()=>{
  const leg=deer.legs[0]
  assert.ok(leg.fore&&leg.side<0)
  for(const aspect of aspects)for(const variant of [0,1]){
    for(const [raise,land] of [[.889,1.141],[1.459,1.688]]){
      sample(raise,aspect,variant)
      const p=pad(leg)
      assert.ok(p.y-terrain(p.x,p.z)>.1)
      if(raise<1)assert.equal(powder().length,0)
      const b=sample(land,aspect,variant)
      const print=pad(leg)
      const target=b.scrapes.find(mark=>mark.time===land)
      assert.ok(print.distanceTo(target.point)<1e-7)
      assert.ok(Math.abs(print.y-terrain(print.x,print.z))<.008)
      sample(land+.061,aspect,variant)
      const snow=powder()
      assert.ok(snow.length>5&&snow.every(point=>point.distanceTo(print)<.15))
      sample(3.37,aspect,variant)
      sample(land+.061,aspect,variant)
      assert.deepEqual(powder(),snow)
      sample(land+.061,aspect,variant,true)
      assert.equal(powder().length,0)
    }
  }
})

test('会合与回转沿雪坡锁定四蹄和双靴，出入待机时关节连续',()=>{
  const feet=deer.legs.map(leg=>vertices(deer,leg.hoof).filter(p=>p.y<-.055))
  const world=()=>[deer,santa].flatMap(a=>a.nodes.flatMap(n=>n.matrixWorld.elements))
  const p=v()
  for(const aspect of aspects){
    for(const t of [0,5.18]){
      sample(t,aspect,null,true)
      const idle=world()
      sample(t,aspect,1,true)
      assert.ok(world().every((x,i)=>Math.abs(x-idle[i])<1e-8))
    }
    const last=[]
    for(let n=0;n<=208;n++){
      const b=sample(n/40,aspect)
      for(const [i,leg] of deer.legs.entries()){
        const mark=b.deerFeet[i],point=pad(leg)
        assert.ok(point.distanceTo(mark.point)<1e-7)
        assert.ok(leg.upper.userData.stretch<1.08)
        if(mark.lift>1e-10){last[i]=null;continue}
        if(last[i])assert.ok(point.distanceTo(last[i])<1e-7)
        last[i]=point
        let low=Infinity
        for(const toe of feet[i]){
          p.copy(toe).applyMatrix4(leg.hoof.matrixWorld)
          low=Math.min(low,p.y-terrain(p.x,p.z))
        }
        assert.ok(low<0&&low>-.011)
      }
      for(const [i,leg] of santa.legs.entries()){
        const mark=b.santaFeet[i]
        if(!mark.weight){last[4+i]=null;continue}
        const point=leg.end.localToWorld(leg.pad.clone())
        assert.ok(point.distanceTo(mark.point)<1e-7)
        if(last[4+i])assert.ok(point.distanceTo(last[4+i])<1e-7)
        last[4+i]=point
      }
    }
  }
})

test('老人先用掌心接鼻，再沿鹿额轻抚，等待时长不改变手套的实际间隙',()=>{
  for(const aspect of aspects){
    const arm=santa.arms[aspect<.77?1:0]
    for(const base of [0,93.29])for(const t of [2.014,2.114,2.48,2.614,2.83]){
      sample(t,aspect,1,false,base)
      const gap=separation(arm,t<2.2)
      assert.equal(arm.upper.userData.stretch,1)
      assert.ok(gap>=0&&gap<.0009,`第 ${t} 秒手套离鹿面 ${gap}`)
    }
  }
})

test('叩红盒时鹿侧退给礼袋让路，负重的两瓣蹄底锁在雪坡上，去回不蹬直膝盖',()=>{
  const toes=deer.legs.map(leg=>vertices(deer,leg.hoof).filter(p=>p.y<-.055))
  const action={id:'santa',variant:2,box:'red'}
  const show=(t,base,reduced)=>{
    action.t=t
    return cast.update({story:null,time:base+t*1.25,seed:7177,quality:1,aspect:16/9,reduced,action})
  }
  // 按节点读出蒙皮混合后的轮廓，求礼袋与鹿头在分离轴上的最近投影。
  const contour=(actor,parts,sign)=>{
    const ids=new Set(parts.map(node=>node.userData.bone))
    const cloud=[],bones=actor.mat.uniforms.bones.value
    for(const {geometry} of actor.blocks){
      const {position,bone}=geometry.attributes
      for(let j=0;j<position.count;j++)if(ids.has(bone.getX(j))){
        cloud.push([v().fromBufferAttribute(position,j),bones[bone.getX(j)],bones[bone.getY(j)],bone.getZ(j)])
      }
    }
    assert.ok(cloud.length>0)
    const p=v(),q=v()
    return ()=>{
      let near=Infinity
      for(const [point,base,other,weight] of cloud){
        p.copy(point).applyMatrix4(base)
        if(weight)p.lerp(q.copy(point).applyMatrix4(other),weight)
        near=Math.min(near,sign*p.x)
      }
      return near
    }
  }
  const muzzle=contour(deer,[deer.neck,deer.head,deer.nose,...deer.ears],1)
  const bag=contour(santa,[santa.sack,santa.drawstring,santa.mouth],-1)
  const p=v()
  let last=[],back,velocity
  const start=show(0,7.677,false).deerFeet.map(({leg})=>pad(leg))
  for(let n=0;n<=372;n++){
    const t=n/60
    const b=show(t,7.677,false)
    if(t>=.4&&t<=5.59&&n%3===0)assert.ok(muzzle()+bag()>.118,'礼袋贴近鹿脸 '+t)
    const body=deer.body.getWorldPosition(v())
    const speed=back&&body.clone().sub(back).multiplyScalar(60)
    if(velocity)assert.ok(speed.distanceTo(velocity)*60<7,'鹿背突然升降 '+t)
    back=body
    velocity=speed
    let load=0
    for(const [i,leg] of deer.legs.entries()){
      const mark=b.deerFeet[i],point=pad(leg)
      assert.ok(point.distanceTo(mark.point)<1e-7)
      assert.equal(leg.upper.userData.stretch,1)
      if(mark.lift>1e-9){last[i]=null;continue}
      load++
      if(last[i])assert.ok(point.distanceTo(last[i])<1e-7)
      last[i]=point
      let low=Infinity
      for(const toe of toes[i]){
        p.copy(toe).applyMatrix4(leg.hoof.matrixWorld)
        low=Math.min(low,p.y-terrain(p.x,p.z))
      }
      assert.ok(low<0&&low>-.011)
      if(n===372)assert.ok(point.distanceTo(start[i])<1e-7)
    }
    assert.ok(load>=2)
  }
  for(const base of [0,93.29])for(const t of [5.42,5.351,4.416,1.61,.804,.74,.617,.519]){
    show(t,base,true)
    assert.ok(muzzle()+bag()>.118)
  }
})
