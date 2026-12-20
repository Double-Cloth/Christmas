import * as T from 'three'
import { clamp, smooth } from './shared.js'
import { settings } from './settings.js'
import { actors } from './story.js'
import { performances } from './selection.js'
import { homeBeat } from './beats.js'

const copy=settings.captions
const actorLine=act=>act.id==='santa'?copy.santa[act.variant]:copy[act.id]
const byId=id=>document.getElementById(id)

export function titles(rig,picker,contents) {
  const caption=byId('caption'),sheet=byId('letter'),expand=byId('read'),tools=byId('controls')
  const lines=copy.letter.map(text=>{
    const p=document.createElement('div')
    p.className='line'
    p.textContent=text
    sheet.append(p)
    return p
  })
  const rect=new T.Matrix4(),cameraPlane=new T.Matrix4(),screen=new T.Matrix4()
  let expanded=false,previous=null
  function read(on) {
    expanded=on
    byId('choices').inert=on
    sheet.classList.toggle('spread',on)
    expand.textContent=on?'回到小屋':'展开阅读'
    expand.setAttribute('aria-expanded',String(on))
  }
  function letter(g) {
    const writing=g?.id==='letter'&&(g.action==='door'&&g.elapsed>2.047||g.action==='cups')
    if(!writing||g.close>.101){
      sheet.hidden=expand.hidden=true
      if(expanded)read(false)
      return
    }
    const {paper,paperSize}=contents.models[g.slot]
    if(!paper)return
    const elapsed=g.action==='door'?g.elapsed:7
    sheet.hidden=false
    expand.hidden=elapsed<2.21||g.close>0
    for(let i=0;i<lines.length;i++) {
      const start=2.127+i*.556
      lines[i].style.opacity=String(smooth(start,start+.541,elapsed)*(1-smooth(0,.099,g.close)))
    }
    // 展开后由样式表按可读字号重新排版，收回才投影到三维纸页。
    if(expanded) {
      if(sheet.style.transform)sheet.style.transform=''
      return
    }
    const x=innerWidth*.5,y=innerHeight*.5
    // 将纸页平面到裁剪空间的矩阵直接映射为 CSS 透视矩阵；纸页转动时文字仍然贴着纸面。
    const {camera}=rig
    const [w,h]=paperSize
    rect.set(w/530,0,0,-w/2,0,-h/340,0,h/2,0,0,1,.002,0,0,0,1)
    cameraPlane.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(paper.matrixWorld).multiply(rect)
    screen.set(x,0,0,x,0,-y,0,y,0,0,1,0,0,0,0,1).multiply(cameraPlane)
    sheet.style.transform='matrix3d('+screen.elements.join(',')+')'
  }
  function place(text,kind='lower',item=null,note=false) {
    if(!text){
      caption.classList.remove('show')
      previous=null
      return
    }
    if(caption.textContent!==text){
      // 让短句在标点处换行。组合后仍是原来的文本，屏幕阅读器可以一次读完。
      caption.replaceChildren(...text.split(/(?<=[，、。！？])/u).filter(Boolean).map(part=>{
        const phrase=document.createElement('span')
        phrase.textContent=part
        return phrase
      }))
    }
    const final=text===copy.finale
    caption.classList.toggle('final-line',final)
    caption.classList.toggle('welcome',kind==='welcome')
    caption.classList.toggle('note',note)
    caption.classList.add('show')
    const key=[text,kind,innerWidth,innerHeight].join('|')
    if(key===previous&&item===null)return
    previous=key
    const w=caption.offsetWidth,h=caption.offsetHeight
    const pad=Math.min(28,innerWidth*.052)
    const narrow=innerWidth<740, short=innerHeight<465
    const panel=tools.getBoundingClientRect()
    let floor=panel.top-h-12
    let x=(innerWidth-w)/2,y=innerHeight-h-Math.max(28,innerHeight*.051)
    if(kind==='story'&&narrow&&!short)floor-=55
    if(kind==='story'&&short)y=pad
    if(final) {
      // 片尾脚边要留给雪兔和礼盒。窄竖屏用树尖上方，宽画面用松林前的负空间。
      if(innerWidth/innerHeight<=.6)y=innerHeight*(innerHeight>700?.05:.026)
      else {
        x=Math.max(pad,(innerWidth*.331-w)*.53)
        y=innerHeight*(innerWidth<innerHeight?.065:short?.111:.294)
      }
    }else if(kind==='story'&&!short&&innerWidth>1300&&x>581){
      floor=innerHeight-h-13
      y=innerHeight-h-Math.max(14,innerHeight*.018)
    }
    if(kind==='gift'&&!short&&innerWidth<750)y=Math.max(pad,innerHeight*.092)
    if(kind==='gift'&&short)y=10
    if(kind==='upper'||kind==='welcome'&&short)y=short?12:Math.max(pad,innerHeight*.092)
    if(kind==='actor')y=short?12:innerHeight*.106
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
    if(!final&&(kind==='gift'||kind==='lower'||kind==='welcome')&&!short&&innerWidth>878&&x>248&&x+w<panel.left-10){
      floor=innerHeight-h-13
      y=innerHeight-h-Math.max(14,innerHeight*.018)
    }
    caption.style.left=Math.round(clamp(x,pad,innerWidth-w-pad))+'px'
    caption.style.top=Math.round(clamp(y,pad,floor))+'px'
  }
  function update(scene,{selected,homeAge,review=false}={}) {
    const {mode,t,tip,tipAge,gift:g,action,reduced}=scene
    letter(g)
    if(review)return place(null)
    if(mode==='story'){
      const home=t>=46.316&&t<48.399
      return place(home?copy.home:t>=76.692?copy.finale:null,'story')
    }
    if(mode==='ending')return place(t>=homeBeat.welcome?copy.welcome:null,'welcome')
    if(mode==='gift'){
      const spec=performances[g.id]
      if(!g.action&&g.show>=spec.show-.161)return place(spec.hint,'gift',null,true)
      if(g.id!=='letter'&&spec.core.includes(g.action)&&g.elapsed>=spec.finish){
        return place(copy[g.id],'gift')
      }
      return place(null)
    }
    if(mode==='character'&&action.t>=actors[action.id]*.56)return place(actorLine(action),'actor')
    if(mode==='home'&&(homeAge>.855||reduced))return place(copy.home,'lower',0)
    if(mode==='wish'&&t>=12.789)return place(copy.wish,'lower')
    if(mode==='free'){
      if(selected>0)return place(copy.ornaments[selected-1],'lower',selected)
      if(tip==='wish'&&tipAge<3.49)return place(copy.wish)
      if(tip==='welcome'&&tipAge<.51)return place(copy.welcome,'welcome')
      if(tip==='finale'&&tipAge<1.983)return place(copy.finale,'story')
      if(tip==='explore'&&tipAge<5.15||tip==='finale'&&tipAge>=2.59&&tipAge<7.63)
        return place(copy.explore,'lower',null,true)
      if(tip?.id&&tipAge<1.936)return place(actorLine(tip),'actor')
    }
    place(null)
  }
  return {read,update,get expanded(){return expanded},get visible(){return caption.classList.contains('show')}}
}
