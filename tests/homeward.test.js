import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Raycaster, Scene } from 'three'
import { cabin } from '../src/cabin.js'
import { v } from '../src/shared.js'

test('转轴固定，正反开合全程门板、窗棂和把手在两侧门框、门槛与横梁之间',()=>{
  const house=cabin(new Scene(),true)
  const door=house.getObjectByName('入户门')
  const pivot=house.getObjectByName('门轴')
  const axis=pivot.getWorldPosition(v())
  const bounds=new Box3()
  for(const reverse of [false,true])for(let i=0;i<=180;i++){
    const q=reverse?1-i/180:i/180
    house.userData.pose(80,q)
    house.updateMatrixWorld(true)
    assert.ok(door.localToWorld(axis.clone()).distanceTo(axis)<1e-8)
    bounds.setFromObject(door,true)
    assert.ok(bounds.min.x>.152&&bounds.max.x<.598)
    assert.ok(bounds.min.y>.194&&bounds.max.y<1.006)
    assert.ok(bounds.min.z>.4&&bounds.max.z<.986)
    assert.ok(Math.abs(door.rotation.y+q*1.438)<1e-8)
  }
})

test('门后真实贯通至室内台灯和墙板，门灯锚点固定在灯罩外表面',()=>{
  const house=cabin(new Scene(),true)
  const cast=(x,y)=>new Raycaster(v(x,y,1.8),v(0,0,-1)).intersectObject(house,true)[0]
  for(const open of [0,1,0,1]){
    house.userData.pose(null,open)
    house.updateMatrixWorld(true)
    const lamp=house.getObjectByName('门灯').getWorldPosition(v())
    assert.ok(lamp.distanceTo(cast(lamp.x,lamp.y).point)<1e-5)
    const inside=cast(.288,.667),wall=cast(.315,.87)
    if(open){
      assert.equal(inside.object.material.uniforms.shade.value,7)
      assert.ok(inside.point.z<.06&&wall.point.z<-.5)
    }else{
      assert.ok(inside.point.z>.85&&wall.point.z>.85)
    }
  }
})
