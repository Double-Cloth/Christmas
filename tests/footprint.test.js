import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import { makeCast } from '../src/cast/index.js'
import { terrain } from '../src/clearing.js'
import { planTree } from '../src/layout.js'

test('雪兔默认踩稳雪坡，三处合影第一张由前掌承重，第二张正常跃起',()=>{
  const cast=makeCast(new Group(),{},planTree())
  const pose=gift=>cast.update({time:7.113,quality:1,story:null,aspect:16/9,gift})
  const feet=()=>cast.actors.rabbit.legs.map(leg=>leg.end.localToWorld(leg.pad.clone()))
  function planted(b){
    assert.equal(b.rabbitFeet.length,2)
    for(const [i,p] of feet().entries()){
      const mark=b.rabbitFeet[i]
      assert.equal(mark.kind,'snow')
      assert.equal(mark.weight,1)
      assert.ok(p.distanceTo(mark.point)<1e-6)
      assert.ok(Math.abs(p.y-terrain(p.x,p.z))<1e-6)
    }
  }
  planted(pose(null))
  const rest=feet()
  for(const [slot,x] of [['green',-1.63],['ivory',0],['red',1.72]]){
    const root=new Group()
    root.position.set(x,.781,3.85)
    const gift={id:'camera',slot,root,show:5.611,action:'shutter',elapsed:.6,close:0,state:{}}
    planted(pose({...gift,serial:1}))
    pose({...gift,serial:2})
    for(const p of feet())assert.ok(p.y-terrain(p.x,p.z)>.18)
    planted(pose({...gift,serial:2,close:1}))
    for(const [i,p] of feet().entries())assert.ok(p.distanceTo(rest[i])<1e-6)
  }
})
