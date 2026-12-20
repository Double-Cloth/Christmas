import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Group, Line3, Ray } from 'three'
import { growFir } from '../src/branches.js'
import { makeLights } from '../src/illumination.js'
import { planTree, stringLights } from '../src/layout.js'
import { v } from '../src/shared.js'

const plan=planTree(),tree=growFir(plan)
Object.assign(plan,stringLights(plan,tree.twigs))
const lights=makeLights(new Group(),plan)
const {path,radius,tubularSegments:steps}=lights.wire.geometry.parameters

test('铜管沿同样的线长绕开树干，三百盏灯座与脚蹬校准区保持原位',()=>{
  const source=plan.cord.getPoints(steps)
  const line=new Line3(),q=v(),p=v(),axis=v(),ray=new Ray(),box=new Box3()
  const wood=tree.wood.map(({a,b,r,tip},id)=>({a,b,r,tip,id,
    bounds:new Box3().setFromPoints([a,b]).expandByScalar(Math.max(r,tip)+radius)}))
  let was=0,now=0
  assert.equal(steps,299*7)
  assert.equal(radius,.00335)
  for(let i=0;i<=steps;i++){
    const end=path.getPointAt(i/steps)
    if(i%7===0)assert.ok(end.distanceTo(plan.lights[i/7].base)<1e-10)
    if(i>=78*7&&i<=83*7)assert.ok(end.distanceTo(source[i])<1e-10)
    if(!i)continue
    const start=path.getPointAt((i-1)/steps)
    line.set(start,end)
    const len=line.distance()
    assert.ok(len>1e-6)
    now+=len
    was+=source[i].distanceTo(source[i-1])
    for(const bulb of plan.lights){
      line.closestPointToPoint(bulb.center,true,p)
      assert.ok(p.distanceTo(bulb.center)>bulb.radius+radius,'铜管进入玻璃罩 '+i)
    }
    box.setFromPoints([start,end])
    ray.origin.copy(start)
    ray.direction.subVectors(end,start).normalize()
    for(const {bounds,a,b,r,tip,id}of wood){
      if(!bounds.intersectsBox(box))continue
      ray.distanceSqToSegment(a,b,p,q)
      line.set(a,b)
      if(p.distanceTo(start)>len)line.closestPointToPoint(p.copy(end),true,q)
      const t=line.closestPointToPointParameter(q,true)
      if(q.distanceTo(p)>=r*(1-t)+tip*t+radius)continue
      // 座脚夹紧铜管和短梢。接触点必须在真实铜套的内径与轴向范围内。
      const lamp=plan.lights[Math.round((i-.5)/7)]
      const d=axis.subVectors(p,lamp.base).dot(lamp.axis)
      const radial=axis.addScaledVector(lamp.axis,-d).length()
      assert.ok(Math.abs(d)+radius<.013&&radial+radius<.013,'管段 '+i+' 穿木段 '+id)
      // 最近点在套内，整段仍可能从套口外切进短枝。用与灯罩着色器相同的七边截面复核。
      const x=v().crossVectors(lamp.axis,Math.abs(lamp.axis.z)>.93?v(1,0,0):v(0,0,1)).normalize()
      const z=v().crossVectors(x,lamp.axis),sector=Math.PI*2/7
      const low=.003-.0185*lamp.size,high=.003+.0185*lamp.size+lamp.extension
      const n=Math.ceil(len/.00025)
      for(let j=0;j<=n;j++){
        p.lerpVectors(start,end,j/n)
        const f=line.closestPointToPointParameter(p,true)
        if(line.at(f,q).distanceTo(p)>=r*(1-f)+tip*f+radius)continue
        const y=axis.subVectors(p,lamp.base).dot(lamp.axis)
        const angle=(Math.atan2(axis.dot(x),axis.dot(z))+sector*7)%sector-sector*.5
        const rim=(.013+.003*(y-low)/(high-low))*lamp.size*Math.cos(sector*.5)/Math.cos(angle)
        assert.ok(y>low&&y<high&&axis.addScaledVector(lamp.axis,-y).length()<rim,'铜套外碰到木段 '+id)
      }
    }
  }
  assert.ok(Math.abs(now-was)<1e-7)
})

test('弯折处的铜管保持正向三角面，短段不翻转',()=>{
  const {index,attributes:{position,normal}}=lights.wire.geometry
  const p=v(),q=v(),r=v(),n=v(),d=v()
  for(let k=0;k<index.count;k+=3){
    const i=index.getX(k),j=index.getX(k+1),l=index.getX(k+2)
    p.fromBufferAttribute(position,i)
    q.fromBufferAttribute(position,j).sub(p)
    r.fromBufferAttribute(position,l).sub(p)
    n.fromBufferAttribute(normal,i).add(d.fromBufferAttribute(normal,j)).add(d.fromBufferAttribute(normal,l))
    assert.ok(q.cross(r).normalize().dot(n.normalize())>.24,'铜管第 '+k/3+' 面翻转或塌缩')
  }
})
