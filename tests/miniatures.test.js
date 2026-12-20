import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { Scene } from 'three'
import { makeCamera } from '../src/camera.js'
import { eyeOf, giftView } from '../src/cinematography.js'
import { makeContents } from '../src/contents.js'
import { makeGifts } from '../src/gifts.js'
import { materials } from '../src/materials.js'
import { performances, slots } from '../src/selection.js'
import { makeStory, untying } from '../src/story.js'
import { playSeconds } from '../src/beats.js'
import { ballMotion } from '../src/treasures/cleats.js'
import { turfY } from '../src/treasures/atelierPitch.js'
import { whalePose } from '../src/treasures/atelierCetacean.js'
import { trainDistance, trainHead, railLength } from '../src/treasures/train.js'
import { v } from '../src/shared.js'

globalThis.matchMedia=()=>({matches:false})
after(()=>{delete globalThis.matchMedia})

const sizes=[[1366,768],[390,844],[320,960],[768,1024],[568,320]]
const span=shot=>shot.radius*Math.tan(shot.fov*Math.PI/360)

function studio(){
  const scene=new Scene(),mats=materials(),clearing={contact(){},value:1}
  const gifts=makeGifts(scene,mats,clearing)
  const contents=makeContents(gifts,{scene,mats,clearing})
  return {gifts,contents,rig:makeCamera()}
}

// 按观众实际秒计算连续镜头速度，保留动作切换的第一帧。没有剪接时每一帧都须检查。
function compare(a,b,hz,id,t) {
  const cos=Math.cos(a.pitch)*Math.cos(b.pitch)*Math.cos(a.yaw-b.yaw)+Math.sin(a.pitch)*Math.sin(b.pitch)
  const degrees=Math.acos(Math.min(1,cos))*180/Math.PI*hz
  const lens=Math.abs(a.fov-b.fov)*hz
  const speed=Math.abs(Math.log(span(b)/span(a)))*hz
  if(!(degrees<23&&lens<12&&speed<1.1&&b.focus>0&&eyeOf(b).y>.39))
    assert.fail(`${id} 第 ${t} 秒 转向 ${degrees} 视场 ${lens} 相对推拉 ${speed}`)
}

test('火车、球鞋与鲸跃的展示、动作、复玩及左右脚回看保持取景连续',()=>{
  const {gifts,contents,rig}=studio()
  for(const id of ['cleats','train','whale']){
    const story=makeStory({pool:[id],seed:777},7177),{s}=story,spec=performances[id]
    contents.prepare(s.round)
    for(const slot of slots){
      story.free()
      story.open(slot)
      const gift=s.gift,pack=gifts.boxes[slot],item=contents.models[slot]
      gift.age=untying
      gift.show=0
      const frame={story:null,time:0,round:s.round,gift,reduced:false}
      gifts.update(frame)
      contents.update(frame)
      const actions=id==='cleats'?['right','left','replay']:[spec.core[0],spec.core[0]]
      for(const [w,h]of sizes){
        rig.resize(w,h)
        rig.frame(-2.988)
        const base=rig.freeView(),hz=120
        gift.state={}
        item.onOpen?.(gift.state)
        let last,still
        for(const action of [null,...actions]){
          gift.action=action
          if(action)item.onAction?.(action,gift.state)
          const duration=action?(action==='replay'?7.2:spec.duration):spec.show
          const count=Math.round(playSeconds('gift',duration)*hz)
          for(let i=0;i<=count;i++){
            const t=duration*i/count
            gift.elapsed=action?t:0
            gift.show=action?spec.show+t:t
            gift.age=untying+gift.show
            gift.time=playSeconds('gift',gift.age)
            if(id==='whale'&&action)gift.state.fullMoon=t>=spec.finish
            const view=giftView(gift,pack,item,base,w/h)
            if(last)compare(last,view,hz,id,t)
            last=view
            if(i%12===0||i===count){
              const stable=giftView(gift,pack,item,base,w/h,true)
              if(still)assert.deepEqual(stable,still)
              still=stable
            }
            if(!action||i%3)continue
            rig.direct(view)
            let marker
            if(id==='train')marker=trainHead(gift)
            else if(id==='whale'){
              const {x,y,z}=whalePose(gift)
              marker=v(x,y,z)
            }else{
              marker=ballMotion(action==='right'?1:-1,action==='replay'?t*.5:t).point
              marker.y+=turfY
            }
            const p=pack.root.localToWorld(marker).project(rig.camera)
            if(!(Math.max(Math.abs(p.x),Math.abs(p.y))<.95&&Math.abs(p.z)<1))
              assert.fail(`${id} ${slot} ${action} ${w}×${h} 第 ${t} 秒关键动作出画 ${p.toArray()}`)
          }
        }
      }
    }
  }
})

test('减少动态时列车不压缩到最后一小段急驶，停拍与加速仍然有效',()=>{
  for(const fast of [false,true])for(const pause of [false,true]){
    const distance=(elapsed,reduced)=>trainDistance({show:7,action:'engine',elapsed,reduced,state:{fast,pause}})
    let previous=distance(0,true)
    for(let i=1;i<=912;i++){
      const next=distance(i/120,true)
      assert.equal(next,distance(i/120,false))
      assert.ok(next>=previous-1e-9&&(next-previous)*120/railLength<.42)
      previous=next
    }
    assert.ok(Math.abs((previous-distance(0,true))/railLength-2)<1e-8)
  }
})
