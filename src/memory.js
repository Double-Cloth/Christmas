import { clamp, group, mix, polar, random, smooth, TAU, uniforms, up, v } from './shared.js'
import { snowMark } from './beats.js'
import { seedRoot, terrain } from './clearing.js'
import { flexPoint, layerDelay, trunkHeight } from './branches.js'
import { makeCone } from './pinecone.js'
import { starDust } from './sparks.js'
import { arc, hold } from './cast/blocking.js'

export function makeMemory(scene,keepsake,house,fir,plan) {
  const root=group(scene),cone=makeCone(root)
  const gold=starDust(root,511)
  const frost=starDust(root,480,true)
  const windfalls=[],rand=random(829)
  for(let i=0;i<118;i++) {
    const bank=fir.snow[Math.floor(rand(0,fir.snow.length))]
    windfalls.push({bank,start:bank.end+rand(.012,.14),r:rand(.017,.044)})
  }
  const p=v(),start=v(),end=v(),offset=v()
  const mote=v(-.125,.415,.184)
  function glow(loc,amount=1,radius=.27){
    uniforms.uGlint.value.set(loc.x,loc.y,loc.z,amount)
    gold.add(loc,radius,amount*.78,.104,.31)
    gold.add(loc,radius*.234,amount*2.3,.32,.92)
    gold.add(loc,radius*2.4,amount*.104,0)
  }

  function dust(t,origin,width=1,n=67) {
    if(t<0||t>1.4)return
    for(let i=0;i<n;i++){
      const a=i*2.3999,age=t-.112*Math.cos(a)
      if(age<=0)continue
      const speed=width*(.31+.149*Math.cos(a*4.1)),u=age*speed
      p.copy(origin)
      p.x+=Math.cos(a)*u
      p.z+=Math.sin(a)*u
      p.y+=u*(.23+.441*Math.sin(a*5.414)-1.664*age)
      frost.add(p,.018*(1+.53*Math.cos(a*3.6))*width,.76*(1-smooth(.47,1.19,age)),.79)
    }
  }
  function intoBall(t) {
    const tip=smooth(41.841,43.018,t)
    const power=hold(41.69,42.079,43.006,43.671,t)
    start.set(-.371,.759,.962)
    house.localToWorld(start)
    end.set(-.123,-.253,.059)
    keepsake.globe.localToWorld(end)
    for(let i=0;i<177;i++) {
      const fraction=clamp(tip-i*.0044)
      // 在远端让出较多空间，在靠近球时减速，保证焦点沿弧线匀速靠近。
      const u=(1-Math.exp(-3.18*fraction))/(1-Math.exp(-3.18))
      const wave=Math.sin(Math.PI*fraction)
      const a=11.7*fraction-t*3.61
      p.lerpVectors(start,end,u)
      p.x+=.68*wave*Math.sin(a)
      p.y+=.223*wave*Math.cos(a*1.33)
      const intensity=power*(1-i/177)*(i===0?1:i%3===0?.539:.243)
      const width=1-u
      if(!i)glow(p,power,.181+width*.521)
      else gold.add(p,(.024+.161*width)*(1+.47*Math.cos(a*i)),intensity,.079,i%5===0?.369:0)
      if(fraction===0)break
    }
  }
  function seed(t,reduced) {
    if(t<5){
      keepsake.window.getWorldPosition(start)
      const f=smooth(3.312,5,t)
      end.set(...snowMark)
      p.lerpVectors(start,end,f)
      p.x-=.072*Math.sin(f*TAU)
      p.z+=.397*Math.sin(f*Math.PI)
      glow(p,smooth(3.057,3.438,t),.099+.034*f)
    }else if(t<11.61) {
      const q=smooth(5,6.722,t)
      p.lerpVectors(start.set(...snowMark),mote,q)
      p.x+=.103*Math.sin(q*TAU)
      p.y+=.196*Math.sin(q*Math.PI)
      end.copy(cone.seed.position)
      end.y+=.02
      p.lerp(end,smooth(9.154,9.363,t))
      end.copy(seedRoot)
      end.y+=.012+.47*clamp(trunkHeight(t)-seedRoot.y,0,.13)
      p.lerp(end,smooth(10.123,10.381,t))
      const size=.982-.6*smooth(6.341,7.181,t)+.374*arc(9.19,9.943,t)
      glow(p,size*(1-smooth(10.657,11.392,t)),.133+.027*q-.074*smooth(9.16,9.43,t))
      dust(t-6.48,mote,.56,23)
      dust(t-9.241,mote,.58,reduced?6:24)
      dust(t-10.783,seedRoot,.473,reduced?2:11)
    }
  }
  function grow(t,reduced) {
    if(t<18.06||t>=23.15)return
    // 每片落粉从当时枝梢承雪后的高度起落，不从成树位置提前掉下。
    for(const [i,{bank,start,r}] of windfalls.entries()){
      if(reduced&&i%4)continue
      const q=t-start-layerDelay(uniforms.uVariant.value,bank.layer)
      if(q<=0||q>.84)continue
      flexPoint(p.copy(bank.center),bank.branch,start,reduced)
      p.x+=q*(.313+.25*Math.sin(i))
      p.y-=q*q*(1.43+.33*Math.sin(i*.333))
      p.z+=q*.253*Math.cos(i*2.39)
      frost.add(p,r,.843*hold(0,.081,.18,.84,q)*(1-smooth(22.83,23.15,t)),.78)
    }
    if(t<21.36||t>=23.06)return
    const y=8.654*smooth(21.36,22.91,t)
    for(let i=0;i<62;i+=reduced?3:1) {
      const u=clamp(y*.83-.036*i,0,8.6)
      const r=(.41+(1-u/8.6)*2.293)*(.793+.251*Math.cos(.67*i))
      p.copy(polar(r,u*1.16+.104*i,u))
      p.y+=y*.17
      const strength=hold(21.36,21.996,22.64,23.06,t)*(1-i/62)*(reduced?.27:.62)
      if(!i)glow(p,strength*.819,.198)
      else gold.add(p,.087,strength,.16,.439)
    }
  }
  function update(frame) {
    const {story:t,work,effects}=frame
    const memory=t!=null&&t<54
    root.visible=memory
    if(!memory)return
    cone.update(t,frame.reduced)
    if(t>3.057&&t<11.61)seed(t,frame.reduced)
    grow(t,frame.reduced)
    if(t>27.919&&t<29.61)dust(t-28.05,plan.ornaments[22].anchor,1.492,71)
    if(t>32.302&&t<34.25)dust(t-32.89,plan.ornaments[3].anchor,1.04,41)
    if(t>41.69&&t<43.68)intoBall(t)
    if(t>43.014&&t<45.613) {
      for(let i=0;i<56;i++){
        const u=(i/56+t*.876)%1
        const a=17.11*u+3*i
        p.set(.27*Math.sin(a),u*.54-.29,.18*Math.cos(a))
        p.add(work.globe)
        gold.add(p,.012,Math.sin(u*Math.PI)*hold(43,43.429,44.43,45.613,t),.01)
      }
    }
    gold.flush()
    frost.flush()
    if(!effects)gold.dust.visible=frost.dust.visible=false
  }
  return {root,update}
}
