import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Raycaster, Scene } from 'three'
import { cabin } from '../src/cabin.js'
import { uniforms, v } from '../src/shared.js'
import { homeBeat as b } from '../src/beats.js'
import { flightHome, makeHomeward } from '../src/homeward.js'
import { makeRound, slots } from '../src/selection.js'
import { gifts } from '../src/layout.js'
import { snowSampler } from '../src/clearing.js'
import { soundCues } from '../src/soundScore.js'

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

const lamp=v(-1.51446,2.93818,2.553984)
const models=()=>makeHomeward(new Scene(),{
  boxes:Object.fromEntries(slots.map((key,i)=>[key,{spec:gifts[i]}])),
})

test('飞星在球外减速，光先到本帧灯面，门响后开启，停足两秒半再后退',()=>{
  const sphere=v(-1.5,3,2.39)
  assert.ok(b.arrive+.3<=b.latch&&b.open<b.welcome&&b.welcome+3<b.end)
  assert.ok(b.return-b.open>=2.5&&b.shut>b.return&&b.closed<b.end)
  for(const hz of [30,60,120]){
    let p=flightHome(b.lift,lamp),speed=v()
    for(let i=1;i<=Math.ceil((b.arrive-b.lift)*hz);i++){
      const t=b.lift+i/hz
      const next=flightHome(t,lamp),velocity=next.clone().sub(p).multiplyScalar(hz)
      assert.ok(velocity.length()<2.72)
      assert.ok(velocity.distanceTo(speed)*hz<18)
      if(t<=b.glass)assert.ok(next.distanceTo(sphere)>.347)
      if(t>b.arrive-.1)assert.ok(velocity.length()<.46)
      p=next
      speed=velocity
    }
    assert.ok(p.distanceTo(lamp)<1e-8)
  }
  const home=models(),round=makeRound()
  slots.forEach(k=>round.finish(k))
  for(const ending of [b.arrive,b.reply,b.return,b.closed,b.glass,b.latch,b.arrive]){
    const anchor=lamp.clone().addScalar(Math.sin(ending)*.014)
    const pos=home.update({round,ending,lamp:anchor})
    assert.ok(pos.distanceTo(uniforms.uGlint.value)<1e-8)
    if(ending>=b.arrive)assert.ok(pos.distanceTo(anchor)<1e-8)
    if(ending<=b.glass)assert.equal(uniforms.uHome.value,0)
    if(ending<=b.reply)assert.equal(uniforms.uHearth.value,0)
    if(ending===b.return)assert.ok(uniforms.uHearth.value>0&&uniforms.uHearth.value<.3)
    if(ending===b.closed)assert.equal(uniforms.uHearth.value,1)
  }
  const cues=soundCues({mode:'ending',round})
  const at=id=>cues.find(([,voice])=>voice===id)[0]
  assert.equal(at('glass'),b.glass)
  assert.ok(at('hinge')>b.latch&&at('hinge')<b.open)
  assert.ok(at('ember')>at('hinge')&&at('ember')<b.return)
})

test('三路足迹先后点亮且逐趾贴合当前雪面，逆向采样不遗留图案',()=>{
  const home=models(),round=makeRound({seed:0}),snow=snowSampler()
  slots.forEach(k=>round.finish(k))
  for(const ending of [b.steps,3.46,b.lift,b.arrive,b.lift,b.steps]){
    home.update({round,ending,lamp})
    home.root.updateMatrixWorld(true)
    for(const {prints,course} of Object.values(home.trails)){
      const shown=prints.filter(({dot})=>dot.visible)
      if(ending===b.steps||ending===b.arrive)assert.equal(shown.length,0)
      if(ending===3.46)assert.ok(shown.length>1&&shown.length<prints.length)
      if(ending!==b.lift)continue
      assert.equal(shown.length,12)
      assert.ok(course.getPoint(1).distanceTo(flightHome(b.lift,lamp))<1e-8)
      for(const {dot} of shown){
        const model=dot.children[0],pos=model.geometry.attributes.position
        const w=v()
        let min=Infinity,max=-Infinity
        for(let n=0;n<pos.count;n++){
          w.fromBufferAttribute(pos,n).applyMatrix4(model.matrixWorld)
          const d=w.y-snow(w.x,w.z)
          min=Math.min(min,d)
          max=Math.max(max,d)
        }
        assert.ok(min<-.004&&min>-.0047&&max>.004&&max<.0047)
      }
    }
  }
})

test('六种顺序各自引出三枚徽记和左右声像，重复锁定后跟随补齐的实际礼物',()=>{
  const home=models()
  for(const fixed of [{green:'train',ivory:'whale',red:'camera'},...['musicBox','camera'].map(id=>
    Object.fromEntries(slots.map(k=>[k,id])))]){
    for(const a of slots)for(const c of slots){
      if(a===c)continue
      const round=makeRound({fixed,seed:777})
      assert.equal(new Set(Object.values(round.map)).size,3)
      const order=[a,slots.find(k=>k!==a&&k!==c),c]
      order.forEach(k=>round.finish(k))
      const cues=soundCues({mode:'ending',round}).filter(([t])=>t<b.steps)
      for(const reduced of [false,true])for(const i of [0,1,2,1,0]){
        home.update({round,lamp,ending:b.marks[i]+.425,reduced})
        const lit=order.filter(k=>home.trails[k].symbol.visible)
        assert.deepEqual(lit,order.slice(0,i+1))
        assert.equal(new Set(lit.map(k=>home.trails[k].mat)).size,lit.length)
        const [at,voice,,pan]=cues[i*2]
        assert.ok(at>b.marks[i]&&at<b.marks[i]+.3)
        const motif={camera:'latch',train:'rail',musicBox:'tine',whale:'wave',cleats:'grass',letter:'fold'}
        assert.equal(voice,motif[round.map[order[i]]])
        assert.equal(Math.sign(pan),order[i]==='green'?-1:1)
      }
    }
  }
  home.update({ending:null})
  assert.equal(home.root.visible,false)
})
