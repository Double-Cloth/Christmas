import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Group, Quaternion, Ray, Triangle } from 'three'
import { growFir } from '../src/branches.js'
import { makeCast } from '../src/cast/index.js'
import { planTree, stringLights } from '../src/layout.js'
import { materials } from '../src/materials.js'
import { makeOrnaments } from '../src/ornaments.js'
import { uniforms, v } from '../src/shared.js'

const plan=planTree(),tree=growFir(plan)
Object.assign(plan,stringLights(plan,tree.twigs))
const root=new Group(),cast=makeCast(root,{},plan)
const deco=makeOrnaments(root,plan,materials())
const {clasp,cinch,pivot,item}=deco.entries[3]
const {knot,loops,ends}=pivot.userData
const {squirrel}=cast.actors
const {roll,cords:{cloth,sides,slices}}=cast.bench
const world=node=>node.getWorldPosition(v())

function show(t,wind=0,still=false) {
  uniforms.uWind.value=wind
  uniforms.uTime.value=t
  const b=cast.update({story:t,time:t,eye:v(1.2,5.3,3.2),aspect:still?390/844:16/9,
    quality:still?.7:1,reduced:still})
  deco.update(t,-1,still,t,b)
  return b
}

function points(nodes,filter=()=>true) {
  const set=new Set(nodes.map(n=>n.userData.bone))
  const list=[]
  for(const {geometry}of squirrel.blocks){
    const {bone,position}=geometry.attributes
    for(let i=0;i<position.count;i++){
      const id=bone.getX(i)
      if(!set.has(id)||bone.getZ(i))continue
      const p=v().fromBufferAttribute(position,i)
      if(filter(p))list.push({p,m:squirrel.mat.uniforms.bones.value[id]})
    }
  }
  assert.ok(list.length)
  return list
}

test('肩上绒卷避开肘和腹毛，后掌站稳才抽带，卷径随放料减小',()=>{
  // 入场前任意回看，卷轴不能提前在松鼠的上一处落点出现。
  show(29.006)
  assert.equal(squirrel.root.visible,false)
  const before=roll.matrixWorld.clone()
  assert.ok(roll.scale.x<.001&&roll.scale.y<.001)
  show(29.013)
  assert.ok(squirrel.root.visible&&roll.scale.y>.99)
  show(31.497)
  show(29.006)
  assert.deepEqual(roll.matrixWorld,before)
  const fore=squirrel.arms.flatMap(a=>[a.lower,a.end])
  const body=points([squirrel.head,squirrel.body,...fore])
  const p=v()
  let radius=2
  for(let i=0;i<=229;i++){
    const t=29.046+i/60,b=show(t)
    if(t<31.16){
      assert.equal(pivot.visible,false)
      assert.ok(roll.scale.y>.99)
    }else{
      assert.equal(b.perchStep.from,'bow')
      assert.equal(b.perchStep.to,'bow')
      assert.ok(b.squirrelFeet.every(f=>f.kind==='branch'&&f.weight===1))
      assert.ok(roll.scale.y<=radius)
      radius=roll.scale.y
    }
    if(roll.scale.y<.018)continue
    const inv=roll.matrixWorld.clone().invert()
    for(const {p:vertex,m}of body){
      p.copy(vertex).applyMatrix4(m).applyMatrix4(inv)
      if(Math.abs(p.x)<.06)assert.ok(p.y*p.y+p.z*p.z>.086**2,'肩卷穿体 '+t)
    }
  }
  assert.ok(radius<.001)
})

const pos=cloth.geometry.attributes.position
const index=cloth.geometry.index
function ears() {
  const list=[],point=v(),center=world(cinch)
  for(let i=0;i<cloth.geometry.drawRange.count/(sides*slices*6);i++){
    // 量取实际绒带两端的中心，排除同时在画面的背带、放带和吊索。
    const ends=[0,slices].map(j=>{
      const sum=v()
      for(let k=0;k<sides;k++)sum.add(point.fromBufferAttribute(pos,(i*(slices+1)+j)*sides+k))
      return sum.divideScalar(sides)
    })
    if(ends.every(p=>p.distanceTo(center)<.000002))list.push(i)
  }
  return list
}

const pads=squirrel.arms.map(a=>points([a.end],p=>p.z>.025))
function contact(i,part) {
  const triangle=new Triangle(),p=v(),q=v()
  const offset=part*slices*sides*6
  let nearest=Infinity
  for(const {p:tip,m}of pads[i]){
    p.copy(tip).applyMatrix4(m)
    for(let k=offset;k<offset+slices*sides*6;k+=3){
      triangle.a.fromBufferAttribute(pos,index.getX(k))
      triangle.b.fromBufferAttribute(pos,index.getX(k+1))
      triangle.c.fromBufferAttribute(pos,index.getX(k+2))
      triangle.closestPointToPoint(p,q)
      nearest=Math.min(nearest,q.distanceToSquared(p))
    }
  }
  return Math.sqrt(nearest)
}

test('先折出两耳再向外抽紧，双爪贴住实际带面，收掌退回不翻腕',()=>{
  const last=[null,null]
  const spread=()=>world(squirrel.arms[0].end).distanceTo(world(squirrel.arms[1].end))
  let held=0
  for(let j=0;j<=244;j++){
    const t=31.113+j/90
    show(t)
    const clasped=t>=31.554&&t<33.409
    const active=ears()
    if(clasped){assert.equal(active.length,2);held++}
    if(t>33.622)assert.equal(active.length,0)
    for(const [i,arm]of squirrel.arms.entries()){
      const hand=world(arm.end),rot=arm.end.getWorldQuaternion(new Quaternion())
      if(last[i]){
        assert.ok(hand.distanceTo(last[i].hand)<.017,'跳掌 '+t)
        assert.ok(rot.angleTo(last[i].rot)<.154,'翻腕 '+t)
      }
      last[i]={hand,rot}
      if(!clasped)continue
      const d=contact(i,active[i])
      assert.ok(d>.00002&&d<.00053,'掌垫离开带面 '+t+' '+i+' '+d)
    }
  }
  assert.ok(held>160)
  show(32.132)
  const loose=spread()
  show(32.844)
  assert.ok(spread()>loose+.115)
  show(33.68)
  assert.ok(spread()<.16)
})

test('左右满风时翻过绒结脊线，活动带的背边也要给指尖留缝',()=>{
  for(const wind of [-.046,.046]){
    for(let i=0;i<=98;i++){
      const t=31.86+i/120
      show(t,wind)
      const active=ears()
      assert.equal(active.length,2)
      for(let j=0;j<2;j++){
        const d=contact(j,active[j])
        assert.ok(d>.00021&&d<.00034,'翻带时的掌距 '+t+' '+wind+' '+j+' '+d)
      }
    }
  }
  uniforms.uWind.value=0
})

test('承重环与结心同向受风，左右绒翼依次打开，逆向定位不串帧',()=>{
  show(31.151)
  assert.ok(clasp.visible&&!pivot.visible)
  show(32.423)
  assert.ok(loops[0].scale.x>loops[1].scale.x)
  show(32.972)
  assert.ok(ends[0].scale.y>ends[1].scale.y)
  const poses=new Map()
  const times=[31.169,31.628,32.288,32.844,33.019,33.409,33.731,34.22,65.493]
  for(const t of [...times,...times.toReversed()]){
    const wind=.046*Math.sin(t*13.3)
    const b=show(t,wind,t>33.1)
    if(t>32){
      const a=world(clasp).sub(item.anchor),p=world(pivot).sub(item.point)
      assert.ok(a.distanceTo(p)<1e-7)
    }
    if(t>=33.409)assert.ok(b.bow.distanceTo(item.point)<1e-8)
    const snapshot=[roll,clasp,pivot,knot,cinch,...loops,...ends,...squirrel.arms.map(a=>a.end)].map(node=>{
      node.updateWorldMatrix(true,false)
      return node.matrixWorld.toArray()
    })
    if(poses.has(t))assert.deepEqual(snapshot,poses.get(t))
    else poses.set(t,snapshot)
  }
  uniforms.uWind.value=0
})

test('两侧来风和退手时，掌指、腕、鼻尖和面颊都留在结芯套筒之外',()=>{
  const fore=squirrel.arms.flatMap(a=>[a.lower,a.end])
  const face=points([squirrel.head,squirrel.nose,...fore])
  const geo=knot.geometry,{position}=geo.attributes
  geo.computeBoundingBox()
  const coords=Array.from({length:position.count},(_,i)=>v().fromBufferAttribute(position,i))
  const idx=geo.index.array
  const at=v(),ray=new Ray(),hit=v()
  for(const wind of [-.046,.046]){
    for(let i=0;i<=166;i++){
      const t=31.163+i/60
      show(t,wind)
      const inv=knot.matrixWorld.clone().invert()
      for(const {p,m}of face){
        at.copy(p).applyMatrix4(m).applyMatrix4(inv)
        if(!geo.boundingBox.containsPoint(at))continue
        // 结面是沿 X 贯通的绒筒。由顶点沿径向往外找相交面，避开两端的敞口。
        ray.origin.copy(at)
        ray.direction.set(0,at.y-.023,at.z-.087).normalize()
        for(let k=0;k<idx.length;k+=3){
          if(ray.intersectTriangle(coords[idx[k]],coords[idx[k+1]],coords[idx[k+2]],false,hit)){
            assert.fail('松鼠穿入绒面 '+t+' '+wind)
          }
        }
      }
    }
  }
  uniforms.uWind.value=0
})

// 在绒带的局部空间划分静态三角形，逐帧把两根承重枝实际蒙皮后的面送入同一空间。
function split(faces) {
  const box=new Box3()
  for(const f of faces)box.union(f.box)
  if(faces.length<=12)return {box,faces}
  const {x,y,z}=box.getSize(v()),axis=x>y&&x>z?'x':y>z?'y':'z'
  faces.sort((a,b)=>a.box.min[axis]-b.box.min[axis])
  const m=faces.length>>1
  return {box,left:split(faces.slice(0,m)),right:split(faces.slice(m))}
}

function hemFaces(group) {
  const faces=[]
  for(const {geometry:g}of group.children){
    const {position:p}=g.attributes
    const vertices=Array.from({length:p.count},(_,i)=>v().fromBufferAttribute(p,i))
    for(let i=0;i<g.index.count;i+=3){
      const tri=[0,1,2].map(j=>vertices[g.index.getX(i+j)])
      faces.push({tri,box:new Box3().setFromPoints(tri)})
    }
  }
  assert.ok(faces.length>5000)
  return split(faces)
}

function branchFaces(name) {
  const {beds,sprigs}=cast.bench.roost
  const {twig,tip}=sprigs.find(s=>s.id===name)
  const bed=beds.find(g=>g.nodes.includes(twig))
  const bones=bed.mat.uniforms.bones.value
  const points=[],faces=[]
  for(const {geometry:g}of bed.blocks){
    const {bone,position}=g.attributes,indices=g.index.array
    const cache=new Map()
    const vertex=i=>{
      if(cache.has(i))return cache.get(i)
      const point=v()
      points.push({point,src:v().fromBufferAttribute(position,i),
        a:bones[bone.getX(i)],b:bones[bone.getY(i)],w:bone.getZ(i)})
      cache.set(i,point)
      return point
    }
    for(let k=0;k<indices.length;k+=3){
      const node=bed.nodes[bone.getX(indices[k])]
      if(node===twig||node===tip)faces.push([vertex(indices[k]),vertex(indices[k+1]),vertex(indices[k+2])])
    }
  }
  assert.ok(faces.length>2000)
  return {points,faces}
}

test('左右满风下，展开的右侧绒带和金线避开松鼠脚下及下一层承重枝',()=>{
  const right=ends[1],cloth=hemFaces(right)
  const branches=['bow','climb5'].map(branchFaces)
  const ray=new Ray(),hit=v(),box=new Box3(),q=v()
  function cuts(points,face){
    for(let j=0;j<3;j++){
      const a=points[j],b=points[(j+1)%3]
      ray.origin.copy(a)
      ray.direction.subVectors(b,a)
      if(ray.intersectTriangle(...face,false,hit)&&a.distanceToSquared(hit)<=a.distanceToSquared(b)+1e-13)return true
    }
    return false
  }
  function intersects(node,tri){
    if(!node.box.intersectsBox(box))return false
    if(!node.faces)return intersects(node.left,tri)||intersects(node.right,tri)
    return node.faces.some(f=>f.box.intersectsBox(box)&&(cuts(tri,f.tri)||cuts(f.tri,tri)))
  }
  for(const wind of [-.046,.046]){
    for(let i=0;i<=96;i++){
      const t=32.58+i/60
      show(t,wind)
      const inverse=right.matrixWorld.clone().invert()
      for(const {points,faces}of branches){
        for(const {point,src,a,b,w}of points){
          point.copy(src).applyMatrix4(a)
          if(w)point.lerp(q.copy(src).applyMatrix4(b),w)
          point.applyMatrix4(inverse)
        }
        for(const tri of faces){
          box.setFromPoints(tri)
          if(intersects(cloth,tri))assert.fail('垂带与承重枝交叉 '+t+' '+wind)
        }
      }
    }
  }
  uniforms.uWind.value=0
})
