import assert from 'node:assert/strict'
import test from 'node:test'
import { prepareCaptions, settings } from '../src/settings.js'
import { captionFor, letterOpacity } from '../src/titles.js'
import { actors, makeStory } from '../src/story.js'
import { giftIds, performances } from '../src/selection.js'
import { homeBeat, playSeconds, untying } from '../src/beats.js'

const original=settings.captions

test('文案检查保留编号、标明错误字段，空字符串隐藏，回信内保留空行',()=>{
  const errors=[]
  const copy=prepareCaptions({...original,wish:'',photo:null,home:12,welcome:undefined,
    santa:['','第二句'],ornaments:[false,'二',{},'四'],letter:['称呼，\r\n正文','',null,'落款']},
    path=>errors.push(path))
  assert.deepEqual(copy.santa,['','第二句',''])
  assert.deepEqual(copy.ornaments,['','二','','四'])
  assert.deepEqual(copy.letter,['称呼，','正文','','落款'])
  for(const key of ['wish','home','welcome','photo'])assert.equal(copy[key],'')
  assert.deepEqual(errors.sort(),[
    'captions.home','captions.welcome','captions.photo','captions.santa[2]',
    'captions.ornaments[0]','captions.ornaments[2]','captions.letter[2]',
  ].sort())
  assert.deepEqual(prepareCaptions({...original,letter:''},assert.fail).letter,[])
  assert.deepEqual(prepareCaptions({...original,letter:['','']},assert.fail).letter,[])
  assert.deepEqual(prepareCaptions(original,assert.fail),original)
  for(const invalid of [null,undefined,0,{}, {santa:'非数组',letter:false,ornaments:12}]){
    const safe=prepareCaptions(invalid,()=>{})
    assert.deepEqual(safe.letter,[])
    assert.equal(safe.santa.length,3)
    assert.equal(safe.ornaments.length,4)
    assert.ok(Object.values(safe).flat().every(line=>line===''))
  }
})

test('相同文字只按用途决定片尾、纪念球、星愿、角色、归家和相机的位置',()=>{
  const same='同一句话，\n不同的场合。'
  const copy={...original,home:same,finale:same,wish:same,welcome:same,camera:same,santa:[same]}
  const scenes=[
    [{mode:'story',t:47},'story'],[{mode:'story',t:78},'finale'],
    [{mode:'free',tip:'finale',tipAge:1},'finale'],[{mode:'home',reduced:true},'lower'],
    [{mode:'wish',t:13},'lower'],[{mode:'free',tip:'wish',tipAge:0},'lower'],
    [{mode:'ending',t:homeBeat.welcome},'welcome'],[{mode:'free',tip:'welcome',tipAge:.3},'welcome'],
    [{mode:'character',action:{id:'santa',variant:0,t:4}},'actor'],
    [{mode:'gift',gift:{id:'camera',action:'shutter',elapsed:4.8}},'gift'],
  ]
  for(const [scene,kind] of scenes){
    const entry=captionFor(scene,{},copy)
    assert.equal(entry.kind,kind)
    assert.equal(entry.text,same)
    assert.equal(captionFor(scene,{review:true},copy),null)
  }
  assert.equal(captionFor({mode:'ending',t:homeBeat.welcome-.001}),null)
  assert.equal(captionFor({mode:'ending',t:homeBeat.welcome},{},{...copy,welcome:''}),null)
})

test('四颗祝福球和五位伙伴使用稳定编号，缺台词不改变老人的三次动作',()=>{
  for(let selected=1;selected<=4;selected++){
    const line=captionFor({mode:'free'},{selected})
    assert.equal(line.item,selected)
    assert.equal(line.text,original.ornaments[selected-1])
  }
  for(const selected of [-1,0,1.2,5,'1',null])assert.equal(captionFor({mode:'free'},{selected}),null)
  for(const id of Object.keys(actors)){
    const story=makeStory()
    for(let i=0;i<6;i++){
      story.character(id)
      const action=story.s.action
      assert.equal(captionFor(story.s),null)
      action.t=actors[id]*.8
      const text=id==='santa'?original.santa[i%3]:original[id]
      assert.equal(captionFor(story.s).text,text)
      assert.equal(captionFor({mode:'free',tip:action,tipAge:.3}).text,text)
      if(id==='santa'){
        assert.equal(action.variant,i%3)
        const entry=captionFor(story.s,{},{...original,santa:['仅第一句']})
        assert.equal(entry?.text??null,i%3===0?'仅第一句':null)
      }
    }
  }
})

test('六款操作提示只在待操作时显示，核心动作结束后回信不叠第二条祝福',()=>{
  assert.deepEqual(Object.keys(settings.hints),giftIds)
  for(const id of giftIds){
    const {show,core,finish}=performances[id]
    const gift={id,show}
    const scene={mode:'gift',gift}
    assert.deepEqual(captionFor(scene),{text:settings.hints[id],kind:'gift',note:true})
    for(const action of core){
      gift.action=action
      gift.elapsed=finish-.001
      assert.equal(captionFor(scene),null)
      gift.elapsed=finish
      if(id==='letter')assert.equal(captionFor(scene),null)
      else assert.equal(captionFor(scene).text,original[id])
    }
  }
})

test('不同长度的信件从首行依次显字，完成前已呈现全文，回看早期帧也能还原',()=>{
  const {finish}=performances.letter
  for(const count of [1,3,8,24,200]){
    const rows=Array.from({length:count},(_,i)=>i)
    const previous=rows.map(()=>0)
    for(let t=2;t<=finish;t+=1/120){
      for(const i of rows){
        const alpha=letterOpacity(i,count,t)
        assert.ok(alpha>=previous[i]&&alpha<=1)
        if(i>0)assert.ok(alpha<=previous[i-1])
        previous[i]=alpha
      }
    }
    for(const i of rows){
      assert.equal(letterOpacity(i,count,finish-.08),1)
      assert.equal(letterOpacity(i,count,2.1),0)
    }
  }
  assert.ok(letterOpacity(0,8,2.4)>0&&letterOpacity(0,8,2.4)<1)
  assert.equal(letterOpacity(1,8,2.4),0)
})

test('回信在完整呈现和动作收尾之间退出不计完成，走完动作只记一次',()=>{
  const {finish,show}=performances.letter
  for(const leave of [true,false]){
    const story=makeStory({fixed:{green:'letter'}})
    story.open('green')
    story.tick(playSeconds('gift',untying+show))
    assert.equal(story.operate('door'),true)
    story.tick(playSeconds('gift',finish-.001))
    assert.equal(letterOpacity(23,24,story.s.gift.elapsed),1)
    assert.deepEqual(story.s.round.order,[])
    if(leave)story.close()
    story.tick(playSeconds('gift',.001))
    assert.deepEqual(story.s.round.order,leave?[]:['green'])
    story.tick(5)
    assert.deepEqual(story.s.round.order,leave?[]:['green'])
  }
})
