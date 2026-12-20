import * as T from 'three'
import { attribute, group, mix, polar, random, TAU, up, v } from '../shared.js'
import { half, press, star } from './heritage.js'

// 雕像以车削的木胎为芯。细颈、鼓腹、眼窝和尾巴的截面各自塑形。
function carved(b,parent,coat,p,profile,depth=1) {
  const geo=new T.LatheGeometry(profile.map(([y,r])=>new T.Vector2(r,y)),26)
  const obj=b.part(parent,geo,coat,p)
  obj.scale.z=depth
  return obj
}

function ears(g,b,side,rabbit) {
  const ear=group(g,v(side*.012,.014,-.004))
  const r=rabbit?.009:.011,h=rabbit?.052:.022
  const profile=[[0,.39],[.17,.77],[.54,1],[.8,.8],[.94,.47],[1,0]]
  carved(b,ear,rabbit?'fur':'russet',v(),profile.map(([k,w])=>[h*k,r*w]),.64)
  b.oval(ear,rabbit?'timber':'ivory',0,.56*h,.005,r*.51,.33*h,.0017)
  ear.rotation.z=-side*(rabbit?.18:.31)
  ear.rotation.x=side*(rabbit?.127:.06)
}

export function figure(parent,b,rabbit) {
  const doll=group(parent)
  const body=group(doll),head=group(doll,v(0,.089,0))
  const coat=rabbit?'fur':'russet'
  carved(b,body,coat,v(),[[.004,0],[.006,.022],[.021,.027],[.031,.027],
    [.046,.023],[.058,.017],[.066,.009],[.066,0]],.87)
  if(!rabbit)b.oval(body,'fur',0,.034,.018,.016,.024,.008)
  for(const side of [-1,1]) {
    b.oval(body,coat,side*.018,.015,.0,.015,.019,.017)
    b.oval(body,rabbit?'fur':'cedar',side*.017,.007,.016,.012,.009,.019)
    b.oval(body,coat,side*.018,.044,.021,.008,.016,.009).rotation.z=-.41*side
    b.oval(body,rabbit?'ivory':'oak',side*.013,.034,.023,.008,.009,.008)
  }
  if(rabbit) {
    b.oval(body,'fur',0,.024,-.029,.013)
    b.band(body,'wine',0,.061,0,.020,.0068,[half,.061,0])
    b.band(body,'ruby',0,.057,0,.021,.0039,[half,.043,0])
    b.oval(body,'wine',-.014,.057,.018,.009,.009,.008)
    b.block(body,'wine',-.017,.043,.024,.01,.024,.004,.002,[.39,-.45,-.34])
    b.block(body,'gold',-.019,.035,.028,.01,.002,.004,0,[.39,-.45,-.34])
  } else {
    const spine=new T.CatmullRomCurve3([
      v(.0,.013,-.01),v(.022,.028,-.032),v(.033,.047,-.041),
      v(.039,.083,-.039),v(.045,.105,-.031),v(.069,.103,-.018),v(.069,.082,-.012),
    ])
    const geo=new T.TubeGeometry(spine,47,.018,13,false)
    const pos=geo.attributes.position
    for(let i=0;i<=47;i++){
      const f=i/47
      const center=spine.getPointAt(f)
      const width=.16+1.22*Math.sin(f*Math.PI)**.78
      for(let j=0;j<14;j++) {
        const a=i*14+j
        const p=v().fromBufferAttribute(pos,a).sub(center).multiplyScalar(width).add(center)
        pos.setXYZ(a,...p)
      }
    }
    geo.computeVertexNormals()
    b.part(body,geo,'russet')
    b.pipe(body,'oak',[v(.022,.02,-.03),v(.047,.042,-.024),
      v(.055,.072,-.016),v(.059,.088,-.012),v(.068,.09,-.011)],.0027)
    b.oval(body,'fur',.069,.084,-.013,.005,.005,.004)
    b.oval(body,'bark',0,.041,.033,.009,.013,.008)
    b.oval(body,'oak',0,.048,.033,.011,.008,.009)
    b.rod(body,'gold',v(0,.051,.033),v(.004,.061,.033),.002,6)
  }
  carved(b,head,coat,v(),[[-.028,0],[-.024,.019],[-.018,.026],[-.009,.031],
    [.004,.03],[.016,.0265],[.025,.016],[.028,.006],[.029,0]],.88)
  for(const sign of [-1,1]){
    b.oval(head,'fur',sign*.008,-.012,.022,.014,.01,.011)
    b.oval(head,'ink',sign*.015,.003,.0225,.0044,.006,.0044)
    b.oval(head,'snow',sign*.015-.001,.005,.026,.0016)
    ears(head,b,sign,rabbit)
  }
  b.oval(head,rabbit?'copper':'ink',0,-.007,.033,.0043,.0031,.0038)
  b.pipe(head,'bark',[v(-.004,-.016,.031),v(0,-.014,.031),v(.004,-.016,.031)],.00067,6,4)
  press(body)
  press(head)
  return {doll,head}
}

export function tinyFir(parent,b) {
  const root=group(parent,v(.007,0,-.077))
  const trunk=group(root)
  b.disc(trunk,'cedar',0,.078,0,.004,.156,null,11,.009)
  b.part(trunk,star(.017,.002),'gold',v(0,.193,0))
  press(trunk)
  const rand=random(7707)
  const tiers=[]
  for(let k=0;k<4;k++){
    const level=group(root,v(0,.053+.038*k,0))
    const leaves=group(level)
    const shape=new T.BufferGeometry()
    const vertices=[]
    for(let j=0;j<15;j++) {
      const a=j*2.4
      const len=mix(.086,.033,k/3)*rand(.73,1.05)
      const anchor=v(0,rand(.0,.019),0)
      const width=polar(len*.288,a+half)
      const tip=polar(len,a,-len*rand(.12,.48))
      const left=tip.clone().lerp(anchor,.46).add(width)
      const right=tip.clone().lerp(anchor,.46).sub(width)
      const crest=tip.clone().lerp(anchor,.52).addScaledVector(up,.011)
      const base=tip.clone().lerp(anchor,.52).addScaledVector(up,-.008)
      for(const tri of [[anchor,left,crest],[anchor,crest,right],[crest,left,tip],[tip,right,crest],
        [base,left,anchor],[right,base,anchor],[base,tip,left],[tip,base,right]]) {
        vertices.push(...tri[0],...tri[1],...tri[2])
      }
      if(j%3)b.oval(leaves,'snow',crest.x,crest.y-.003,crest.z,.014,.007,len*.314,8).rotation.set(.28,a,0,'YXZ')
      if(j%6===0)b.oval(leaves,k%2?'wine':'gold',tip.x,tip.y-.007,tip.z,.006)
    }
    attribute(shape,'position',vertices,3)
    shape.computeVertexNormals()
    b.part(leaves,shape,'pine')
    press(leaves)
    tiers.push(level)
  }
  return {root,tiers,trunk}
}

export function lantern(parent,b) {
  const lamp=group(parent,v(0,.008,.087))
  const frame=group(lamp)
  b.disc(frame,'bronze',0,.006,0,.035,.013,null,8,.039)
  b.block(frame,'gold',0,.016,0,.061,.004,.048,.002)
  for(const sign of [-1,1]){
    for(const dir of [-1,1]){
      b.block(frame,'brass',.028*sign,.048,.021*dir,.004,.067,.004,.001)
    }
    b.block(frame,'brass',0,.048,.021*sign,.003,.067,.005)
    b.block(frame,'brass',0,.049,.021*sign,.056,.003,.005)
    b.block(frame,'brass',.028*sign,.049,0,.005,.003,.041)
  }
  for(let j=0;j<4;j++){
    const x=j%2?.013:-.013,y=j<2?.033:.064
    b.block(frame,['lamp','fire','sun','beam'][j],x,y,0,.025,.029,.039,.001)
  }
  b.block(frame,'gold',0,.081,0,.064,.006,.054,.001)
  b.disc(frame,'fir',0,.094,0,.013,.022,[0,Math.PI*.25,0],4,.049)
  b.oval(frame,'gold',0,.108,0,.006)
  b.band(frame,'brass',0,.118,0,.011,.0021)
  press(frame)
  return lamp
}
