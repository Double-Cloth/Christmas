import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DynamicDrawUsage, Group } from 'three'
import { gifts, planTree } from '../src/layout.js'
import { seedBed, seedRoot, snowAt, snowRise, terrain } from '../src/clearing.js'
import { closingBeat, sampleSeconds, untying } from '../src/beats.js'
import { makeCone } from '../src/pinecone.js'
import { growFir, trunkHeight } from '../src/branches.js'
import { makeMemory } from '../src/memory.js'
import { random, uniforms, up, v } from '../src/shared.js'
import { soundCues } from '../src/soundScore.js'
import { makeCast } from '../src/cast/index.js'
import { goldBeat, parcelBeat } from '../src/cast/blocking.js'
import { rigging } from '../src/cast/hoist.js'
import { starBeat } from '../src/cast/star.js'
import { lidTap } from '../src/cast/track.js'
import { drawbar } from '../src/cast/tow.js'
import { stage } from '../src/cast/staging.js'
import { makeMusicBox, melody } from '../src/treasures/musicBox.js'
import { makeCameraGift } from '../src/treasures/camera.js'
import { materials } from '../src/materials.js'
import { ballMotion, footMotion } from '../src/treasures/cleats.js'
import { trainDistance, railLength } from '../src/treasures/train.js'

const plan=planTree()
const score=soundCues({mode:'story'})
const times=(rows,tone,from=0,to=Infinity)=>rows.filter(([t,name])=>name===tone&&t>=from&&t<to).map(([t])=>t)
const near=(actual,target,epsilon=1e-7)=>assert.ok(Math.abs(actual-target)<epsilon,actual+' 应接近 '+target)

function giftScore(id,slot,action=null,reduced=false,state={}){
  return soundCues({mode:'gift',gift:{id,slot,action,state},reduced})
}

test('观车落脚声对准踏台，普通和减少动态的摩擦声都来自实测轨缝',()=>{
  for(const reduced of [false,true]){
    for(const slot of ['green','ivory','red']){
      const root=new Group()
      const hop=t=>stage(plan,{story:null,aspect:16/9,gift:{id:'train',root,slot,show:t-untying,close:0}}).rabbitHop
      const [land]=times(giftScore('train',slot,null,reduced),'wood',untying)
      assert.ok(hop(land-.003).air>0)
      assert.equal(hop(land+.0001).from.kind,'deck')
    }
    for(const fast of [false,true])for(const pause of [false,true]){
      const state={fast,pause}
      const rows=giftScore('train','green','engine',reduced,state)
      const joints=times(rows,'rail')
      const at=elapsed=>trainDistance({show:7,action:'engine',elapsed,state})
      assert.equal(joints.length,reduced?9:36)
      for(const [i,t] of joints.entries()){
        const index=i*(reduced?4:1)
        near(at(t)-at(0),railLength*(index+.58)/18,.000055)
        if(pause)assert.ok(t<.875||t>1.099)
      }
    }
  }
})

test('左右脚射门与慢放先触球再入网，边线两声落地各自跟随兔和松鼠',()=>{
  for(const slot of ['green','ivory','red'])for(const reduced of [false,true]){
    for(const foot of [-1,1])for(const replay of [false,true]){
      const root=new Group()
      const speed=replay?2:1,action=replay?'replay':foot<0?'left':'right'
      const rows=giftScore('cleats',slot,action,reduced,{foot})
      const [kick]=times(rows,'kick'),[net]=times(rows,'net')
      const hit=kick/speed
      near(ballMotion(foot,hit).squash,1)
      assert.ok(ballMotion(foot,hit+.005).spin>0)
      near(footMotion(-foot,foot,hit).y,0)
      near(ballMotion(foot,net/speed).point.z,-.263)
      assert.ok(ballMotion(foot,net/speed+.04).point.z<-.263)
      const landing=rows.filter(([,kind])=>kind==='snow')
      assert.equal(landing.length,2)
      const at=elapsed=>stage(plan,{story:null,aspect:16/9,gift:{
        id:'cleats',root,slot,show:7.6,close:0,action,elapsed,state:{foot},
      }})
      for(const [i,[t,,,pan]] of landing.entries()){
        const which=i?'squirrelHop':'rabbitHop'
        assert.equal(Math.sign(pan),i?1:-1)
        assert.ok(at(t-.006)[which].air>0)
        const hop=at(t)[which]
        near(hop.air,0)
        assert.equal(hop.from.kind,'snow')
      }
    }
  }
})

test('镜筒、转台与滚轮的电机声覆盖完整行程，减少动态保留曝光与回信双叩',()=>{
  for(const slot of ['green','ivory','red']){
    const root=new Group()
    const camera=makeCameraGift({root,slot,mats:materials(),width:1,depth:.78,height:.49,seed:7177})
    const body=root.getObjectByName('相机机身'),tube=root.getObjectByName('前镜片').parent
    const wheels=body.children.filter(n=>n.position.z===-.17)
    let focus
    body.traverse(n=>{if(n.material?.uniforms?.strength)focus=n.material.uniforms.strength})
    assert.equal(wheels.length,2)
    assert.ok(focus)
    const motors=rows=>rows.filter(([,voice])=>voice==='motor')
    const extension=motors(giftScore('camera',slot))
    assert.equal(extension.length,4)
    const pose=(show,elapsed=0,action=null)=>camera.update({slot,root,show,elapsed,action,state:{},close:0,serial:1})
    for(const [i,[start,,,,,seconds]] of extension.entries()){
      const value=[()=>tube.parent.position.z,()=>tube.position.z,()=>body.rotation.y,()=>focus.value][i]
      const a=start-untying,b=a+sampleSeconds('gift',seconds)
      pose(a)
      const rest=value()
      pose(a+.02)
      assert.notEqual(value(),rest)
      pose(b)
      const end=value()
      pose(b-.02)
      assert.notEqual(value(),end)
      pose(b+.02)
      near(value(),end)
    }
    const normal=giftScore('camera',slot,'shutter')
    const [[from,,,,,seconds]]=motors(normal)
    const to=from+sampleSeconds('gift',seconds)
    pose(5.6,from,'shutter')
    for(const wheel of wheels)near(wheel.rotation.x,0)
    pose(5.6,to,'shutter')
    for(const wheel of wheels)near(Math.abs(wheel.rotation.x),61)
    near(times(normal,'latch').at(-1),1.951)
    for(const reduced of [false,true]){
      assert.deepEqual(times(giftScore('camera',slot,'shutter',reduced),'shutter'),[.6])
      assert.deepEqual(times(giftScore('letter',slot,'door',reduced),'knock'),[.281,.587])
    }
    camera.dispose()
  }
})

test('棘爪每落一齿只发一声，普通和减少动态的 21 个音都由对应的簧片拨出',()=>{
  const root=new Group()
  const item=makeMusicBox({root,lid:new Group(),width:1,depth:.78,height:.49,slot:'green',seed:0})
  const pawl=root.getObjectByName('发条棘爪')
  const keys=[...new Set(melody.map(([,key])=>key))].sort((a,b)=>a-b)
  const reeds=[]
  root.traverse(n=>{
    const p=n.geometry?.attributes.position
    if(p?.usage!==DynamicDrawUsage)return
    let tip=0
    for(let i=1;i<p.count;i++)if(p.getZ(i)<p.getZ(tip))tip=i
    reeds.push({x:n.parent.parent.position.x,deflection:()=>p.getY(tip)})
  })
  reeds.sort((a,b)=>a.x-b.x)
  assert.equal(reeds.length,keys.length)
  for(const reduced of [false,true]){
    const rows=giftScore('musicBox','green','wind',reduced)
    const at=elapsed=>item.update({show:6.8,action:'wind',elapsed,reduced,close:0,state:{}})
    const teeth=times(rows,'tooth')
    assert.deepEqual(teeth,reduced?[.208,.446]:[.111,.208,.362,.446])
    for(const t of teeth){
      at(t-.001)
      assert.ok(pawl.position.y>.098506)
      at(t)
      near(pawl.position.y,.0985,.000003)
    }
    const notes=rows.filter(([,tone])=>tone==='tine').map(([t,,,,key])=>[t,key])
    assert.deepEqual(notes,melody)
    for(const [t,key] of notes){
      const {deflection}=reeds[keys.indexOf(key)]
      at(t-.05)
      const still=deflection()
      at(t)
      assert.ok(deflection()>still+.003)
      at(t+.032)
      assert.ok(deflection()<still-.002)
    }
  }
})

test('听琴时三条路线的踩雪、上板、碰窗和短跳都与姿态时钟一致',()=>{
  for(const slot of ['green','ivory','red']){
    const root=new Group()
    const action=age=>stage(plan,{story:null,aspect:16/9,gift:{id:'musicBox',root,slot,show:age-untying,close:0}})
    for(const reduced of [false,true]){
      const rows=giftScore('musicBox',slot,null,reduced)
      const steps=times(rows,'snow',untying)
      const land=times(rows,'wood',untying)
      assert.equal(steps.length,reduced?0:slot==='green'?2:1)
      assert.equal(land.length,2)
      for(const t of [...steps,...land]){
        assert.ok(action(t-.003).squirrelHop.air>0)
        const hop=action(t+.0001).squirrelHop
        assert.equal(hop.air,0)
        assert.equal(hop.from.kind,land.includes(t)?'deck':'snow')
      }
      const [glass]=times(rows,'glass')
      assert.ok(action(glass-.003).listen.touch<1)
      assert.equal(action(glass).listen.touch,1)
      assert.deepEqual(times(rows,'tine'),[5.731+untying])
    }
  }
})

test('单独取姿的收起终点回到树下，实时收盒则按含盒身滑动的完整时钟退回',()=>{
  const root=new Group(),show=6.8,before=untying+show
  root.position.set(-1.63,.692,3.85)
  const pose=extra=>stage(plan,{story:null,aspect:16/9,gift:{id:'musicBox',slot:'green',root,show,close:1,...extra}})
  const rest=stage(plan,{story:null,aspect:16/9}).rabbit
  for(const extra of [{},{age:before},{before},{age:0,before}]){
    const b=pose(extra)
    assert.deepEqual(b.rabbit,rest)
    assert.equal(b.rabbitHop,undefined)
  }
  let last
  for(let i=0;i<=300;i++){
    const f=i/300
    const age=f<=.45?before:untying*(1-f)/.55
    const b=pose({before,age,close:Math.min(1,f/.48)})
    if(i===144)assert.ok(b.rabbit.distanceTo(rest)>.4)
    if(last)assert.ok(last.distanceTo(b.rabbit)<.025)
    last=b.rabbit
  }
  assert.deepEqual(last,rest)
})

test('绿盒听众来回只响实际走过的雪步，提前返回不补发，减动保留安静的琴声',()=>{
  const root=new Group()
  const run=(show,t=0)=>{
    const before=untying+show
    const f=t/closingBeat(before),age=f<=.45?before:untying*(1-f)/.55
    const gift={id:'musicBox',slot:'green',root,show,before,age,close:Math.min(1,f/.48)}
    return stage(plan,{story:null,aspect:16/9,gift}).rabbitHop
  }
  for(const slot of ['green','ivory','red'])for(const reduced of [false,true]){
    const walking=slot==='green'&&!reduced
    const out=times(giftScore('musicBox',slot,null,reduced),'pat')
    assert.equal(out.length,walking?3:0)
    for(const t of out){
      assert.ok(run(t-untying-.002).air>0)
      assert.equal(run(t-untying+.002).air,0)
    }
    for(const [show,count] of [[.6,0],[1.231,1],[1.486,1],[1.794,2],[2.55,3],[6.8,3]]){
      const gift={id:'musicBox',slot,before:untying+show}
      const back=times(soundCues({mode:'closing',gift,reduced}),'pat')
      assert.equal(back.length,walking?count:0)
      for(const t of back){
        assert.ok(run(show,t-.002).air>0)
        assert.equal(run(show,t+.002).air,0)
      }
    }
  }
})

test('雪兔拍盒和老人叩盖只压动对应的礼盒，挖松果时没有隔空受力',()=>{
  for(let index=0;index<3;index++){
    const tap=(id,t,variant=0,box)=>lidTap({id,t,variant,box},index)
    assert.equal(tap('rabbit',2.73),index===0?1:0)
    for(let i=0;i<420;i++)assert.equal(tap('rabbit',i/120,1),0)
    for(const t of [2.74,3.17]){
      for(const [i,box] of ['green','ivory','red'].entries()){
        near(tap('santa',t,2,box),index===i?1:0)
        assert.equal(tap('santa',t,1,box),0)
      }
      assert.equal(tap('santa',t,2,null),0)
    }
  }
})

test('五个角色的回应对齐拍盖、离枝、收爪、开喙及前蹄落雪',()=>{
  const cast=makeCast(new Group(),{},plan)
  const {rabbit,robin,deer,santa}=cast.actors
  function act(id,variant=0,box='green'){
    const action={id,variant,box}
    const rows=soundCues({mode:'character',action})
    const at=(t,aspect=16/9)=>cast.update({story:null,time:t,aspect,seed:7177,quality:1,action:{...action,t}})
    return {at,hits:name=>times(rows,name)}
  }
  const tap=act('rabbit')
  for(const aspect of [16/9,390/844]){
    const height=t=>{
      const p=tap.at(t,aspect).rabbit
      return p.y-terrain(p.x,p.z)
    }
    assert.deepEqual(tap.hits('snow'),[1.154,2.063])
    for(const t of tap.hits('snow')){
      assert.ok(height(t-.01)>.01)
      near(height(t),0)
    }
    const paw=t=>{
      tap.at(t,aspect)
      return rabbit.arms[0].end.getWorldPosition(v()).y
    }
    const [t]=tap.hits('pat')
    near(lidTap({id:'rabbit',t},0),1)
    assert.ok(paw(t)<paw(t-.05)&&paw(t)<paw(t+.05))
  }
  const dig=act('rabbit',1)
  assert.deepEqual(dig.hits('pat'),[])
  const [acorn]=dig.hits('wood')
  dig.at(acorn)
  near(rabbit.cone.scale.x,1)
  dig.at(acorn-.01)
  assert.ok(rabbit.cone.scale.x<1)

  const mouse=act('squirrel')
  const branches=mouse.hits('leaf').slice(1)
  assert.equal(branches.length,4)
  for(const [i,t] of branches.entries()){
    near(mouse.at(t).perchStep.air,0)
    assert.ok(mouse.at(t+(i%2?-.01:.01)).perchStep.air>0)
  }
  const bird=act('robin')
  const [touch]=bird.hits('leaf')
  assert.equal(bird.at(touch-.001).robinRest,undefined)
  assert.equal(bird.at(touch).robinRest.id,'nest')
  const beak=t=>{bird.at(t);return robin.lower.rotation.x}
  const trills=bird.hits('bird')
  assert.equal(trills.length,2)
  for(const start of trills){
    const peak=start+sampleSeconds('character',.048)
    assert.ok(beak(peak)>.44&&beak(peak)>beak(peak-.023)&&beak(peak)>beak(peak+.023))
  }

  const scratch=act('deer')
  const toe=t=>{
    scratch.at(t)
    const hoof=deer.legs.find(l=>l.side<0&&l.fore).hoof
    const p=hoof.localToWorld(v(0,-.067,.021))
    return p.y-terrain(p.x,p.z)
  }
  assert.equal(scratch.hits('hoof').length,2)
  for(const [i,t] of scratch.hits('hoof').entries()){
    const raised=[.889,1.459][i]
    assert.ok(raised<t&&toe(raised)>.1)
    assert.ok(Math.abs(toe(t))<.012&&toe(t-.19)>toe(t))
  }
  assert.deepEqual(scratch.hits('breath'),[1.934])
  assert.deepEqual(act('deer',1).hits('powder'),[])
  for(const slot of ['green','ivory','red']){
    const giver=act('santa',2,slot)
    const d=t=>{
      const b=giver.at(t)
      return santa.arms[b.knockHand].grip.getWorldPosition(v()).distanceTo(b.lid)
    }
    assert.deepEqual(giver.hits('knock'),[2.74,3.17])
    for(const t of giver.hits('knock'))assert.ok(d(t)<d(t-.05)&&d(t)<d(t+.05))
  }
  assert.deepEqual(act('santa',2,null).hits('knock'),[])
})

test('轻响来自种子两次触雪，退跳声在其间，压窝和裂雪分别对齐最低点与破口',()=>{
  const cone=makeCone(new Group()),p=v()
  const pos=cone.kernel.geometry.attributes.position
  function clearance(t){
    cone.update(t)
    cone.root.updateMatrixWorld()
    let bottom=Infinity
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i).applyMatrix4(cone.kernel.matrixWorld)
      bottom=Math.min(bottom,p.y-snowAt(p.x,p.z,seedBed))
    }
    return bottom
  }
  const taps=times(score,'pat',9,10)
  assert.equal(taps.length,2)
  for(const t of taps){
    assert.ok(clearance(t-.008)>0)
    near(clearance(t),-.002)
  }
  assert.ok(clearance((taps[0]+taps[1])/2)>.012)
  const [rabbit,dent]=times(score,'snow',9,10.6)
  assert.ok(taps[0]<rabbit&&rabbit<taps[1])
  const surface=t=>snowAt(seedRoot.x,seedRoot.z,snowRise(t))
  near(surface(dent),seedRoot.y-.023)
  assert.ok(surface(dent-.01)>surface(dent))
  const crack=times(score,'split',9.6,11)
  assert.equal(crack.length,1)
  const [t]=crack
  assert.ok(trunkHeight(t-.004)<surface(t-.004)&&trunkHeight(t)>surface(t))
  assert.ok(snowRise(t).w>.97)
})

test('展枝由低到高，三次落粉声都有承雪后正在下落的实体，成树留出空拍',t=>{
  const fir=growFir(plan)
  const first=times(score,'grain',14,15)[0],spread=times(score,'leaf',16,17)[0]
  const opening=time=>fir.wood.filter(p=>p.layer>0&&p.begin<=time&&p.end>time).length
  assert.ok(opening(first)>0)
  assert.ok(opening(spread)>opening(first))
  assert.ok(fir.twigs.filter(p=>p.begin<spread&&p.end>spread).length>300)
  const memory=makeMemory(new Group(),null,null,fir,plan)
  const dust=memory.root.children.find(o=>o.isPoints&&o.material.defines.POWDER)
  const prior=uniforms.uVariant.value
  t.after(()=>{uniforms.uVariant.value=prior})
  const powder=times(score,'powder',18,24)
  assert.equal(powder.length,3)
  for(const seed of [7177,317,12697]){
    uniforms.uVariant.value=random(seed+3176)(0,628)
    let previous=0
    for(const at of powder){
      memory.update({story:at,effects:true})
      assert.ok(dust.visible)
      const {attributes,drawRange}=dust.geometry
      const count=drawRange.count
      let height=0
      for(let i=0;i<count;i++)height+=attributes.position.getY(i)
      assert.ok(count>0&&height/count>previous+.5)
      previous=height/count
    }
  }
  assert.ok(!score.some(([t])=>t>=23&&t<23.8))
})

// 掌垫藏在角色合批几何里。只取完全随掌骨运动的表面点，去掉腕部过渡。
function palmSkin(rabbit,palm){
  const points=[]
  for(const batch of rabbit.blocks){
    const {position,bone}=batch.geometry.attributes
    for(let i=0;i<bone.count;i++)if(bone.getX(i)===palm.userData.bone&&bone.getZ(i)<=0){
      points.push(v().fromBufferAttribute(position,i))
    }
  }
  assert.ok(points.length)
  return points
}

test('推篮先听见双掌触柄，再听到篮底滑动，落雪声只留第一跳和松爪前两处',()=>{
  const cast=makeCast(new Group(),{},plan)
  const at=t=>cast.update({story:t,time:t,aspect:16/9,seed:7177,quality:1})
  const pads=times(score,'pat',23,26)
  assert.equal(pads.length,1)
  const [touchBar]=pads
  const {rabbit}=cast.actors
  const palms=rabbit.arms.map(arm=>palmSkin(rabbit,arm.end))
  const palmGap=(t,i)=>{
    const {tow}=at(t)
    const palm=rabbit.arms[i].end,p=v()
    let gap=Infinity
    for(const pt of palms[i]){
      p.copy(pt).applyMatrix4(palm.matrixWorld).sub(tow.arms[i])
      gap=Math.min(gap,Math.hypot(p.x,p.y,Math.max(0,Math.abs(p.z)-.046))-drawbar.radius)
    }
    return gap
  }
  for(const i of [0,1]){
    assert.ok(palmGap(touchBar-.04,i)>.001)
    near(palmGap(touchBar,i),0,.001)
  }
  const grain=times(score,'grain',23,26)
  assert.equal(grain.length,2)
  const [slide,press]=grain
  const origin=at(slide-.01).basket
  near(origin.distanceTo(at(slide).basket),0)
  assert.ok(origin.distanceTo(at(slide+.001).basket)>0)
  assert.equal(at(press).tow.load,1)
  const snow=times(score,'snow',23,26)
  assert.deepEqual(snow,[24.472,25.244])
  for(const t of snow){
    assert.ok(at(t-.002).rabbitFeet.every(p=>!p.weight))
    const feet=at(t).rabbitFeet
    assert.equal(feet.length,2)
    assert.ok(feet.every(p=>p.kind==='snow'&&p.weight===1))
  }
})

test('接松绿长盒时双脚先落稳，近掌抵盖沿的瞬间才发出轻拍声',()=>{
  const cast=makeCast(new Group(),{},plan)
  const {rabbit}=cast.actors
  const palm=rabbit.arms[0].end,points=palmSkin(rabbit,palm)
  const {yaw,w}=gifts[0]
  const snow=times(score,'snow',63,67),pat=times(score,'pat',63,67)
  assert.equal(snow.length,1)
  assert.equal(pat.length,1)
  for(const aspect of [16/9,390/844]){
    const at=t=>cast.update({story:t,time:t,aspect,seed:7177,quality:1})
    const gap=t=>{
      const {boxes}=at(t)
      let distance=Infinity
      const p=v()
      for(const point of points){
        p.copy(point).applyMatrix4(palm.matrixWorld).sub(boxes[0]).applyAxisAngle(up,-yaw)
        if(p.y>=.616&&p.y<=.679)distance=Math.min(distance,-w*.5-.011-p.x)
      }
      return distance
    }
    const [land]=snow,[tap]=pat
    assert.ok(land<65.117&&tap>66.096)
    const feet=t=>at(t).rabbitFeet.map(p=>[p.kind,p.weight])
    assert.deepEqual(feet(land-.001),[['air',0],['air',0]])
    assert.deepEqual(feet(land),[['snow',1],['snow',1]])
    const closest=gap(tap)
    assert.ok(closest>=0&&closest<.001)
    assert.ok(closest<gap(tap-.001)&&closest<gap(tap+.001))
  }
})

test('踏板、双爪、攀枝和接礼的拟音对齐实际受力，腾空期间不提前踩雪',()=>{
  const cast=makeCast(new Group(),{},plan)
  const at=t=>cast.update({story:t,time:t,aspect:16/9,seed:7177,quality:1})
  const both=(feet,kind)=>feet.length===2&&feet.every(p=>p.kind===kind&&p.weight===1)
  const hits=(key,a,b)=>times(score,key,a,b)
  const {land,hook,snow}=goldBeat
  assert.deepEqual(hits('snow',26,29),[snow])
  assert.equal(hits('wood',26.5,26.8)[0],land)
  assert.ok(both(at(land).rabbitFeet,'deck')&&both(at(snow).rabbitFeet,'snow'))
  for(const t of [land,snow])assert.ok(at(t-.002).rabbitFeet.every(p=>!p.weight))
  assert.deepEqual(hits('hook',26,29),[hook])
  near(at(hook).lift.ring.distanceTo(plan.ornaments[22].anchor),0)

  const palms=t=>{
    at(t)
    const [a,b]=cast.actors.rabbit.arms.map(arm=>arm.end.localToWorld(v(0,-.011,0)))
    return a.distanceTo(b)
  }
  const claps=hits('pat',29,29.4)
  assert.equal(claps.length,2)
  for(const t of claps){
    const d=palms(t)
    assert.ok(d<palms(t-.047)&&d<palms(t+.047))
  }
  const steps=score.filter(([t,key])=>['leaf','pat'].includes(key)&&t>29.4&&t<41.28)
  assert.deepEqual(steps.map(([t])=>{
    const marks=at(t).squirrelFeet
    assert.ok(both(marks,'branch')&&marks[0].id===marks[1].id)
    assert.ok(at(t-.002).squirrelFeet.some(p=>!p.weight))
    return marks[0].id
  }),['climb2','climb3','climb4','climb5','bow','climb5','red3','red','rebound','ice1','ice2','ice3','ice','down1','down3'])
  for(const [key,index,voice,start] of [
    ['bow',3,'ribbon',33],['red',14,'hook',36],['ice',4,'crystal',39],['globe',0,'hook',47],
  ]){
    const [time]=hits(voice,start,start+1)
    assert.ok(Number.isFinite(time))
    near(at(time)[key].distanceTo(plan.ornaments[index].point),0)
  }
  const [touch]=hits('snow',39,42)
  assert.ok(both(at(touch).squirrelFeet,'snow')&&at(touch-.002).squirrelFeet.every(p=>!p.weight))

  assert.deepEqual(hits('wood',45,47),[rigging.board])
  assert.ok(both(at(rigging.board).squirrelFeet,'stirrup'))
  assert.equal(at(hits('lace',45,46)[0]).rig.tension,1)
  const turns=score.filter(([t,k])=>t>=rigging.rise&&t<rigging.hook&&['ribbon','grain'].includes(k))
  assert.equal(turns.length,4)
  for(const [t] of turns)near(at(t).rig.crank,0,.00001)
  assert.equal(at(turns[3][0]).rig.turn,1)
  assert.equal(hits('hook',47,48)[0],rigging.hook)
  assert.ok(both(at(rigging.hook).squirrelFeet,'branch'))
  const grips=hits('pat',48,51)
  assert.equal(grips.length,4)
  for(const t of [...grips,starBeat.axis]){
    assert.equal(at(t).starGrip,1)
    assert.ok(at(t-.002).starGrip<1)
  }
  assert.deepEqual(hits('latch',48,53),[starBeat.seat])
  assert.ok(at(starBeat.seat-.002).star.y>at(starBeat.seat).star.y)
  assert.equal(at(starBeat.seat).starRig.loose,0)

  assert.equal(hits('pat',67,68)[0],parcelBeat.catch)
  assert.equal(at(parcelBeat.catch).parcel.grip,1)
  assert.ok(both(at(hits('wood',67,68)[0]).squirrelFeet,'lid'))
  assert.ok(both(at(hits('snow',70,71)[0]).squirrelFeet,'snow'))
  assert.ok(both(at(hits('leaf',71,72)[0]).squirrelFeet,'branch'))
})
