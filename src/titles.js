import * as T from 'three'
import { clamp, smooth } from './shared.js'
import { settings } from './settings.js'
import { actors } from './story.js'
import { performances } from './selection.js'
import { homeBeat, playSeconds } from './beats.js'

const byId=id=>document.getElementById(id)
const tipHold=1.936
const greetingStart=id=>actors[id]*.56

// 极小横屏遇到放大的字，只在完整的两段短句之间切换。即使自定了语速，仍按实际播放时长分配。
export function greetingPart(text,time,tipAge=null) {
  const pair=text.match(/^([^，。！？；：\n]{2,10}[，。！？；：])([^，。！？；：\n]{2,11}[。！？]?)$/u)
  if(!pair)return text
  const start=greetingStart('santa')
  const duration=playSeconds('character',actors.santa-start)
  const age=tipAge===null?playSeconds('character',time-start):duration+tipAge
  const share=clamp([...pair[1]].length/[...text].length,.32,.65)
  return age<(duration+tipHold)*share?pair[1]:pair[2]
}

// 只由场合和动作编号决定版式。同一句话可以同时出现在片尾、角色和礼物里。
export function captionFor(scene,{selected,homeAge,review=false}={},copy=settings.captions) {
  if(review)return null
  const {mode,t,tip,tipAge,gift:g,action,reduced}=scene
  function line(key,kind='lower',item=null,index=null) {
    const value=index===null?copy[key]:Number.isInteger(index)&&index>=0?copy[key]?.[index]:null
    return typeof value==='string'&&value?{text:value,kind,item,note:key==='explore'}:null
  }
  function actor(act){
    if(!act||!Object.hasOwn(actors,act.id))return null
    return line(act.id,'actor',null,act.id==='santa'?act.variant:null)
  }
  if(mode==='story'){
    if(t>=46.316&&t<48.399)return line('home','story')
    return t>=76.692?line('finale','finale'):null
  }
  if(mode==='ending')return t>=homeBeat.welcome?line('welcome','welcome'):null
  if(mode==='gift'&&g){
    const spec=performances[g.id]
    if(!spec)return null
    if(!g.action&&g.show>=spec.show-.161&&spec.hint)return {text:spec.hint,kind:'gift',note:true}
    if(g.id!=='letter'&&spec.core.includes(g.action)&&g.elapsed>=spec.finish)return line(g.id,'gift')
  }
  if(mode==='character'&&action&&action.t>=greetingStart(action.id))return actor(action)
  if(mode==='home'&&(homeAge>.855||reduced&&homeAge!==0))return line('home','lower',0)
  if(mode==='wish'&&t>=12.789)return line('wish')
  if(mode==='free'){
    if(Number.isInteger(selected)&&selected>0)return line('ornaments','lower',selected,selected-1)
    if(tip==='wish'&&tipAge<3.49)return line('wish')
    if(tip==='welcome'&&tipAge<.51)return line('welcome','welcome')
    if(tip==='finale'&&tipAge<1.983)return line('finale','finale')
    if(tip==='explore'&&tipAge<5.15||tip==='finale'&&tipAge>=2.59&&tipAge<7.63)return line('explore')
    if(tip?.id&&tipAge<tipHold)return actor(tip)
  }
  return null
}

// 纸张落稳后再着墨，末行至少比礼物完成早 .08 原片秒。短笺不必等到最后才看齐。
const firstInk=2.127,lastInk=performances.letter.finish-.08
export function letterOpacity(index,count,elapsed) {
  if(elapsed>=lastInk)return 1
  const interval=Math.min(.64,(lastInk-firstInk)/count)
  const start=firstInk+index*interval
  return smooth(start,start+Math.min(.54,interval),elapsed)
}

export function titles(rig,picker,contents) {
  const caption=byId('caption'),sheet=byId('letter'),expand=byId('read')
  caption.setAttribute('aria-atomic','true')
  caption.setAttribute('aria-hidden','true')
  caption.addEventListener('keydown',event=>{
    // 极矮窗口里的长文可以独立滚动，空格仍暂停主片，Tab、Esc 照常切换。
    if(caption.tabIndex===0&&['Home','End','PageDown','PageUp','ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Enter'].includes(event.key)){
      event.stopPropagation()
      // Tab 离开探索栏即将重排。先确定首尾位置，避免重排打断浏览器的滚动动画。
      if(event.key==='Home'||event.key==='End'){
        event.preventDefault()
        caption.scrollTop=event.key==='Home'?0:caption.scrollHeight
      }
    }
  })
  function captionProgress(){
    if(caption.tabIndex!==0)return
    const travel=caption.scrollHeight-caption.clientHeight
    const marker=caption.offsetWidth===caption.clientWidth?100*clamp(caption.scrollTop/Math.max(1,travel))+'%':'-100px'
    caption.style.setProperty('--progress',marker)
  }
  caption.addEventListener('scroll',captionProgress,{passive:true})
  sheet.setAttribute('aria-atomic','true')
  expand.setAttribute('aria-controls','letter')
  expand.setAttribute('aria-expanded','false')
  const writing=document.createElement('div')
  const marker=document.createElement('i')
  marker.className='bookmark'
  marker.setAttribute('aria-hidden','true')
  writing.className='writing'
  writing.setAttribute('role','region')
  writing.setAttribute('aria-label','回信正文')
  writing.addEventListener('keydown',event=>{
    // 展开时让浏览器在信内滚动，保留 Esc、Tab 和全屏键。
    if(['Home','End','PageDown','PageUp','ArrowDown','ArrowUp','ArrowLeft','ArrowRight',' '].includes(event.key)){
      event.stopPropagation()
    }
  })
  const ink=[]
  for(const text of settings.captions.letter){
    const p=document.createElement('div')
    p.className='line'
    p.textContent=text
    writing.append(p)
    if(text.trim())ink.push(p)
  }
  if(ink.length>1){
    ink[0].classList.add('salutation')
    ink.at(-1).classList.add('signature')
  }else ink[0]?.classList.add('single')
  const rect=new T.Matrix4(),cameraPlane=new T.Matrix4(),screen=new T.Matrix4()
  let expanded=false,previous=null
  let pageWidth=0,pageHeight=0,lastFrame=-1
  let area,revision=0,width=0,height=0
  function layout(next){
    area=next
    revision++
    if(expanded)layoutReading()
  }
  document.fonts.addEventListener('loadingdone',()=>{pageWidth=0;revision++})
  function fit(w,h) {
    // 量一次真实字体和折行。扩大排字平面的分辨率，再投回同一圈烫金边线内。
    function size(width){
      pageWidth=width
      pageHeight=width*h/w
      sheet.style.setProperty('--paper-width',width+'px')
      sheet.style.setProperty('--paper-height',pageHeight+'px')
    }
    let lo=420,hi=lo
    size(hi)
    while(writing.offsetHeight>pageHeight*.882&&hi<100000){
      lo=hi
      hi*=2
      size(hi)
    }
    while(hi-lo>2){
      const mid=(lo+hi)/2
      size(mid)
      if(writing.offsetHeight>pageHeight*.882)lo=mid
      else hi=mid
    }
    size(hi)
  }
  function progress() {
    if(!expanded)return
    const range=writing.scrollHeight-writing.clientHeight
    marker.hidden=range<2
    if(range>=2){
      const available=writing.clientHeight-16
      marker.style.top=writing.offsetTop+clamp(writing.scrollTop/range)*available+'px'
    }
  }
  writing.addEventListener('scroll',progress,{passive:true})
  function layoutReading() {
    const top=expand.getBoundingClientRect().bottom+10
    const floor=Math.min(area.tools.top,area.bounds.top)
    sheet.style.setProperty('--letter-top',top+'px')
    sheet.style.setProperty('--letter-bottom',innerHeight-floor+10+'px')
    progress()
  }
  function read(on) {
    if(expanded===on||on&&expand.hidden)return
    expanded=on
    byId('choices').inert=on
    byId('night').inert=on
    sheet.classList.toggle('spread',on)
    expand.textContent=on?'回到小屋':'展开阅读'
    expand.setAttribute('aria-expanded',String(on))
    writing.tabIndex=on?0:-1
    if(on){
      sheet.style.transform=''
      writing.scrollTop=0
      layoutReading()
      writing.focus({preventScroll:true})
    }else if(!expand.hidden)expand.focus({preventScroll:true})
  }
  function letter(g) {
    const open=g?.id==='letter'&&(g.action==='door'&&g.elapsed>2.047||g.action==='cups')
    if(!ink.length||!open||g.close>.101){
      if(sheet.hidden)return
      sheet.hidden=expand.hidden=true
      if(expanded)read(false)
      writing.remove()
      lastFrame=-1
      return
    }
    const {paper,paperSize}=contents.models[g.slot]
    if(!paper)return
    const elapsed=g.action==='door'?g.elapsed:lastInk
    if(sheet.hidden){
      sheet.setAttribute('aria-busy','true')
      sheet.hidden=false
      sheet.append(writing,marker)
    }
    expand.hidden=elapsed<2.21||g.close>0
    const frame=Math.min(lastInk,elapsed)
    if(lastFrame!==frame||g.close>0){
      const fade=1-smooth(0,.099,g.close)
      for(let i=0;i<ink.length;i++){
        const opacity=String(letterOpacity(i,ink.length,frame)*fade)
        if(ink[i].style.opacity!==opacity)ink[i].style.opacity=opacity
      }
      const busy=String(letterOpacity(ink.length-1,ink.length,frame)<1)
      if(sheet.getAttribute('aria-busy')!==busy)sheet.setAttribute('aria-busy',busy)
      lastFrame=frame
    }
    // 展开后由样式表按可读字号重新排版，收回才投影到三维纸页。
    if(expanded)return
    const x=innerWidth*.5,y=innerHeight*.5
    // 将纸页平面到裁剪空间的矩阵直接映射为 CSS 透视矩阵；纸页转动时文字仍然贴着纸面。
    const {camera}=rig
    const [w,h]=paperSize
    if(!pageWidth)fit(w,h)
    rect.set(w/pageWidth,0,0,-w/2,0,-h/pageHeight,0,h/2,0,0,1,.002,0,0,0,1)
    cameraPlane.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(paper.matrixWorld).multiply(rect)
    screen.set(x,0,0,x,0,-y,0,y,0,0,1,0,0,0,0,1).multiply(cameraPlane)
    sheet.style.transform='matrix3d('+screen.elements.join(',')+')'
  }
  function paragraph(kind,pad,offset) {
    // 长文不再逢逗号强制分行。宽画面借用树边的松林，窄画面留出人物和礼物所在的中段。
    const side=innerWidth>innerHeight*1.17
    const portraitEnd=!side&&kind==='finale'
    const right=kind==='actor'||portraitEnd
    const inset=Math.max(area.top,Math.min(pad,innerHeight*.038))
    const floor=Math.min(area.tools.top,area.bounds.top)-(innerHeight<=260?2:10)
    const available=floor-inset
    const goal=side?available:Math.min(available,innerHeight*(portraitEnd?.42:.216))
    const width=side?innerWidth*(right?.28:.31):portraitEnd?innerWidth*.37:Math.min(innerWidth-pad*2,840)
    const room=area.tools.right-area.left
    caption.style.maxWidth=Math.floor(Math.min(width,room))+'px'
    const largest=parseFloat(getComputedStyle(caption).fontSize)
    if(caption.offsetHeight>goal){
      let lo=12,hi=Math.ceil(largest)
      while(hi-lo>1){
        const mid=Math.floor((lo+hi)*.5)
        caption.style.fontSize=mid+'px'
        if(caption.offsetHeight<=goal)lo=mid
        else hi=mid
      }
      caption.style.fontSize=lo+'px'
    }
    if(caption.offsetHeight>available){
      caption.style.maxWidth=Math.floor(room)+'px'
      if(caption.offsetHeight>available)caption.style.lineHeight='1.06'
    }
    // 浏览器的最小字号可能让整段都放不下。只在这时接收指针和键盘。
    if(caption.offsetHeight>available){
      const line=parseFloat(getComputedStyle(caption).lineHeight)
      // 时间条换到上一排后，极矮的横屏有时连一行也放不下，借用下排左侧的空位。
      const below=available<line&&area.bounds.bottom<=area.tools.top
      const limit=below?area.tools.height:Math.max(1,Math.min(available,innerHeight*.45))
      const rows=Math.max(1,Math.floor(limit/line))
      const extent=Math.min(limit,Math.round(rows*line*1.12))
      caption.classList.add('scrollable')
      caption.tabIndex=0
      caption.style.maxHeight=extent+'px'
      caption.style.lineHeight=extent/rows+'px'
      if(below){
        caption.style.left=area.left+'px'
        caption.style.top=area.tools.top+'px'
        caption.style.maxWidth=Math.floor(area.tools.left-area.left-8)+'px'
      }
      caption.scrollTop=offset*(caption.scrollHeight-caption.clientHeight)
      captionProgress()
      if(below)return
    }
    const w=caption.offsetWidth,h=caption.offsetHeight
    const beside=side&&w<=width+1
    const x=portraitEnd&&w<=width+1?innerWidth*.59:
      beside?(right?innerWidth-w-inset:inset):(innerWidth-w)/2
    const y=beside?inset+(available-h)*.43:inset
    caption.style.left=Math.round(clamp(x,area.left,area.tools.right-w))+'px'
    caption.style.top=Math.round(Math.max(inset,y))+'px'
  }
  function place(text,kind='lower',item=null,note=false,act=null,tipAge=null) {
    if(!text){
      caption.classList.remove('show')
      if(previous!==null){
        if(caption===document.activeElement)byId('night').focus({preventScroll:true})
        // 淡出时马上归还手势和 Tab 顺序，保留阅读位置与裁剪范围直到下一句。
        caption.removeAttribute('tabindex')
        caption.setAttribute('aria-hidden','true')
      }
      previous=null
      return
    }
    const final=kind==='finale'
    const actor=act?.id
    const pad=Math.min(28,innerWidth*.052)
    const narrow=innerWidth<740,short=innerHeight<465
    const aspect=innerWidth/innerHeight
    const aside=actor&&aspect>=.52
    const compact=short&&innerWidth<480
    const knock=actor==='santa'&&act.variant===2
    const reply=short&&aspect>=1&&knock
    const split=reply&&area.fontSize>=20&&innerWidth<area.fontSize*19
    const whole=text
    if(split)text=greetingPart(whole,act.t,tipAge)
    const spoken=whole===text?null:whole
    const key=[text,spoken,kind,note,item,actor,act?.variant,act?.box,revision].join('|')
    let side=kind==='story'&&(short||innerWidth>innerHeight*.522)
    if(previous!==key){
      const offset=caption.tabIndex===0&&caption.textContent===text?
        clamp(caption.scrollTop/Math.max(1,caption.scrollHeight-caption.clientHeight)):0
      if(previous===null)caption.removeAttribute('aria-hidden')
      // 分句轮换时无障碍名称保留全文，换屏重排也不重复修改同一条名称。
      const relabel=caption.getAttribute('aria-label')!==spoken
      if(relabel){
        if(spoken)caption.setAttribute('aria-label',spoken)
        else caption.removeAttribute('aria-label')
      }
      if(previous===null||caption.textContent!==text||relabel){
        const parts=text.includes('\n')?[text]:text.split(/(?<=[，、。！？])/u)
        caption.replaceChildren(...parts.filter(Boolean).map(part=>{
          const phrase=document.createElement('span')
          phrase.textContent=part
          if(spoken)phrase.setAttribute('aria-hidden','true')
          return phrase
        }))
      }
      previous=key
      const long=text.length>28||text.includes('\n')&&text.split('\n').length>3||final&&caption.childElementCount>4
      caption.classList.toggle('final-line',final)
      caption.classList.toggle('welcome',kind==='welcome')
      caption.classList.toggle('note',note)
      caption.classList.toggle('paragraph',long)
      caption.classList.toggle('beside',side)
      caption.classList.toggle('greeting',!!aside)
      caption.classList.toggle('reply',!!reply)
      caption.classList.remove('scrollable')
      caption.classList.add('show')
      caption.style.maxWidth=''
      caption.style.maxHeight=''
      caption.style.fontSize=''
      caption.style.lineHeight=''
      if(caption.tabIndex===0)caption.tabIndex=-1
      if(long)return paragraph(kind,pad,offset)
      if(!aside&&actor==='rabbit'){
        caption.style.maxWidth=Math.floor(innerWidth*.531)+'px'
        caption.style.lineHeight='1.3'
      }
      if(compact&&knock&&!reply)caption.style.maxWidth='min(40vw, 8.25em)'
      let size=caption.getBoundingClientRect()
      if(kind==='story'&&!side){
        // 细长屏上，拉绳时兔脚最远落在中心下方约 0.53 幅宽处。给多行题字和底部手势区另留余量。
        const floor=Math.min(area.tools.top,area.bounds.top)-size.height-12
        if(floor<innerHeight*.5+innerWidth*.55+16){
          side=true
          caption.classList.add('beside')
          size=caption.getBoundingClientRect()
        }
      }
      // 大字或矮横屏里，短句也可能因侧栏太窄而超出上边缘。此时借用整幅可读宽度。
      const room=Math.min(area.tools.top,area.bounds.top)-12-Math.max(area.top+2,short?12:pad)
      if(size.height>room){
        caption.classList.add('paragraph')
        return paragraph(kind,pad,offset)
      }
      width=Math.ceil(size.width)
      height=Math.ceil(size.height)
    }else if(item===null||caption.classList.contains('paragraph'))return
    // 跟随挂球的字幕只更新屏幕投影，不在每一帧重读字号和控件矩形。
    const {tools,bounds,left,top}=area
    const w=width,h=height
    let floor=Math.min(tools.top,bounds.top)-h-12
    let x=(innerWidth-w)/2,y=innerHeight-h-Math.max(28,innerHeight*.051)
    // 横屏借用左侧空林。竖屏和方屏上方有知更鸟和提星绳，地面不够居中时靠右让开兔脚。
    if(side&&innerWidth<innerHeight*1.24){
      x=innerWidth-w-innerWidth*.065
      y=floor-5
    }else if(side){
      x=Math.max(left,short?pad:innerWidth*.074)
      y=Math.max(top+6,short?0:innerHeight*(innerWidth<innerHeight?.068:.158))
    }
    if(final) {
      // 尾镜拉远时星星从左上移回中央，竖屏将整句留在右侧天光里。
      if(innerWidth/innerHeight<=.6){
        x=innerWidth*.59
        y=innerHeight*(innerHeight>700?.05:.026)
      }
      else {
        x=Math.max(pad,(innerWidth*.331-w)*.53)
        y=innerHeight*(innerWidth<innerHeight?.065:short?.111:.294)
      }
    }
    if(kind==='gift'&&!short&&innerWidth<750)y=Math.max(pad,innerHeight*.092)
    if(kind==='gift'&&short)y=10
    if(kind==='upper'||kind==='welcome'&&short)y=short?12:Math.max(pad,innerHeight*.092)
    // 从近景直到回到树下都用同一处留白，避开叠化时的树星、左侧蓬尾与中间的兔耳。
    if(reply){
      // 白、绿两次转身时兔子留在左下，红盒的松鼠留在左上。提前给较长的后半句留三行。
      x=split?left:Math.max(pad,innerWidth*.053)
      const reserve=split?Math.min(tools.top,bounds.top)-area.fontSize*3.3-12:floor
      y=act.box==='red'?Math.min(innerHeight*.357,reserve):top
    }else if(aside){
      const edge=Math.max(pad,innerWidth*.053)
      const low=knock&&act.box!=='ivory'&&aspect>=1.5&&!compact
      const leftSide=actor==='robin'||actor==='rabbit'&&aspect>=1&&!compact||
        knock&&act.box==='ivory'&&!compact||low||actor==='deer'&&act.variant&&(compact||aspect<.67)
      x=leftSide?edge:innerWidth-edge-w
      // 小方屏借用树顶星右侧、鹿角上方的天光。
      if(compact&&knock)x=innerWidth*.532
      if(actor==='robin')y=innerHeight*.22
      else if(low)y=innerHeight*.412
      else y=compact?top:innerHeight*(short||innerWidth<550||knock?.036:.073)
    }else if(actor){
      if(actor==='rabbit')x+=innerWidth*.162
      y=innerHeight*(actor==='robin'?.36:actor==='deer'?.701:actor==='rabbit'?.026:knock?.116:.048)
    }
    if(item!==null){
      const p=picker.target(item)
      const gap=Math.max(16,innerWidth*.012)
      if(item===0)y=p.y+p.radius+Math.min(51,innerHeight*.071)
      else {
        x=p.x+p.radius+gap
        y=p.y-h/2
        if(x+w>innerWidth-pad)x=p.x-p.radius-gap-w
        if(x<pad||narrow){
          x=p.x-w/2
          y=p.y+p.radius+gap
          if(y>floor)y=p.y-p.radius-gap-h
        }
      }
    }
    if(!final&&!short&&['story','gift','lower','welcome'].includes(kind)&&innerWidth>878&&
      x>bounds.right+10&&x+w<tools.left-10){
      floor=tools.bottom-h-2
      y=Math.min(floor,innerHeight-h-Math.max(14,innerHeight*.018))
    }
    if(note&&kind==='lower'&&bounds.top<tools.top&&innerHeight<681)y=top+2
    caption.style.left=Math.round(clamp(x,reply?left:Math.max(pad,left),Math.min(innerWidth-pad,tools.right)-w))+'px'
    const ceiling=aside&&compact?top:Math.max(top+2,short?12:pad)
    caption.style.top=Math.round(clamp(y,ceiling,floor))+'px'
    if(compact&&knock&&!reply&&top<=6)caption.style.top='max(2px, env(safe-area-inset-top))'
  }
  function update(scene,display) {
    letter(scene.gift)
    const entry=captionFor(scene,display)
    const act=entry?.kind==='actor'?scene.action??scene.tip:null
    place(entry?.text,entry?.kind,entry?.item,entry?.note,act,scene.action?null:scene.tipAge)
  }
  return {read,update,layout,get expanded(){return expanded},get visible(){return caption.classList.contains('show')}}
}
