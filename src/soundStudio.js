import { sequence } from './shared.js'

// 所有音色都来自本地振荡器和同一块确定性噪声。瞬态各自有包络，结束时一并断开滤波与声像节点。
export function makeStudio(ctx,volume) {
  const master=ctx.createGain()
  master.gain.value=0
  master.connect(ctx.destination)
  // 先在静音中接好所有声部，再用 9 毫秒推起总线。第一记短音等推子就位。
  function output(on){
    const now=ctx.currentTime
    master.gain.cancelScheduledValues(now)
    master.gain.setValueAtTime(0,now)
    if(on)master.gain.linearRampToValueAtTime(volume,now+.009)
    return now+.009
  }
  function bus(level=1,destination=master) {
    const node=ctx.createGain()
    node.gain.value=level
    node.connect(destination)
    return node
  }
  // 以单次星光绽放为峰值保留余量。用户总音量独立于各声部的配平。
  const mix=bus(1.61),main=bus(1,mix),tune=bus(1,main)
  const effects=bus(1,mix),bell=bus(.94,mix),air=bus(0,mix)
  const sounding=new Map()
  const random=sequence(25122026)
  const noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*5.3),ctx.sampleRate)
  const data=noise.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=random(-1,1)
  let reflection,wind,serial=0
  const after=bus(.116,main)

  function echo(on) {
    if(reflection) {
      tune.disconnect(reflection)
      reflection.disconnect()
      reflection=null
    }
    if(on){
      reflection=ctx.createDelay(.37)
      reflection.delayTime.value=.218
      tune.connect(reflection).connect(after)
    }
  }
  function release(source) {
    const item=sounding.get(source)
    if(!item)return
    source.onended=null
    source.disconnect()
    for(const node of item.nodes)node.disconnect()
    sounding.delete(source)
    if(wind?.source===source)wind=null
  }
  function silence(group) {
    for(const [source,item] of sounding)if(!group||item.group===group) {
      source.stop()
      release(source)
    }
  }
  function route(source,group,start,pan,filter,amp,attack,hold,tail) {
    const nodes=[]
    let last=source
    if(filter){
      nodes.push(filter)
      last=source.connect(filter)
    }
    let end
    if(amp!=null){
      const env=ctx.createGain()
      nodes.push(env)
      const peak=start+attack
      end=peak+hold+tail
      env.gain.setValueAtTime(0,start)
      env.gain.linearRampToValueAtTime(amp,peak)
      env.gain.setValueAtTime(amp,peak+hold)
      env.gain.exponentialRampToValueAtTime(amp*.185,peak+hold+tail*.309)
      env.gain.exponentialRampToValueAtTime(.000008,end)
      env.gain.linearRampToValueAtTime(0,end+.007)
      last=last.connect(env)
    }
    let stereo
    if(Math.abs(pan)>.018||group===air) {
      stereo=ctx.createStereoPanner()
      stereo.pan.value=pan
      nodes.push(stereo)
      last=last.connect(stereo)
    }
    last.connect(group)
    sounding.set(source,{group,nodes})
    source.onended=()=>release(source)
    if(source.buffer)source.start(start,source.loop?0:.073+((++serial*.71991)%1.203))
    else source.start(start)
    if(end!=null)source.stop(end+.013)
    return stereo
  }
  // 使用一条持续的风轨，林间阵风和室内壁炉过渡时只调整滤波、响度及声像。
  function weather(gust,fire,weight,now=ctx.currentTime) {
    if(!wind){
      const source=ctx.createBufferSource()
      const filter=ctx.createBiquadFilter()
      source.buffer=noise
      source.loop=true
      filter.type='lowpass'
      filter.frequency.value=481
      filter.Q.value=-1
      wind={source,filter,stereo:route(source,air,now,0,filter),level:0,at:-1}
    }
    if(now-wind.at<.062)return
    wind.at=now
    const windmill=Math.min(1,Math.abs(gust))
    const target=weight*(.018+windmill*.137)+fire*.116
    if(Math.abs(target-wind.level)>.0014){
      air.gain.setTargetAtTime(target,now,.128)
      wind.level=target
    }
    wind.filter.frequency.setTargetAtTime(418+windmill*598+fire*117,now,.163)
    wind.stereo.pan.setTargetAtTime(-gust*.451+fire*.14,now,.119)
  }
  const hz=key=>440*2**((key-69)/12)

  function play(group,time,[,name,velocity=1,pan=0,key=74,duration]) {
    const f=hz(key)
    // 频率拐点为相对发声时刻，滑音只调节当前分音，不改变别的振荡器。
    function tone(freq,amp,attack,hold,tail,offset=0,glides=[]) {
      const start=time+offset
      const voice=ctx.createOscillator()
      voice.frequency.setValueAtTime(freq,start)
      for(const [t,h] of glides)voice.frequency.exponentialRampToValueAtTime(h,start+t)
      route(voice,group,start,pan,null,amp*velocity,attack,hold,tail)
    }
    function rush(freq,q,amp,attack,hold,tail,offset=0,to=0,type='bandpass') {
      const start=time+offset
      const source=ctx.createBufferSource()
      source.buffer=noise
      const filter=ctx.createBiquadFilter()
      filter.type=type
      filter.Q.value=q
      filter.frequency.setValueAtTime(freq,start)
      if(to)filter.frequency.exponentialRampToValueAtTime(to,start+attack+hold+tail*.45)
      route(source,group,start,pan,filter,amp*velocity,attack,hold,tail)
    }
    function ping(freq,amp,tail) {
      tone(freq,amp,.007,0,tail)
      tone(freq*2.003,amp*.174,.004,0,tail*.52)
      tone(freq*3.987,amp*.092,.004,0,tail*.26)
      tone(freq*5.412,amp*.041,.003,0,.14)
      tone(freq*.5,amp*.26,.024,0,tail*1.13)
    }
    function thud(freq,amp,tail) {
      tone(freq*1.48,amp,.004,.002,tail,0,[[.039,freq],[tail,freq*.84]])
      rush(freq*2.47,1.11,amp*2.1,.002,0,tail*.713,.004,freq*1.57)
    }
    function brush(freq,amp,span) {
      rush(freq,1.33,amp,.083,span*.23,span*.77,0,freq*.82)
      rush(freq*1.87,1.23,amp*.59,.047,span*.22,span*.641,.072,freq*1.14)
    }
    function tick(freq,amp) {
      tone(freq,amp,.002,0,.078)
      tone(freq*1.413,amp*.436,.002,0,.054)
      rush(3319,.91,amp,.002,0,.057)
    }
    switch(name){
      case 'tine':
        ping(f,.134,duration??2.47)
        rush(3893,2.296,.045,.002,0,.067)
        break
      case 'piano':
        tone(f,.114,.009,0,3.21)
        tone(f*2.001,.056,.008,0,2.47)
        tone(f*3.004,.019,.006,0,1.46)
        tone(f*4.014,.013,.005,0,.72)
        rush(1181,1.47,.056,.003,0,.109)
        break
      case 'bowed':
        tone(f*.9971,.02,.871,1.327,2.39)
        tone(f*1.0026,.016,.978,1.252,2.41)
        tone(f*2.001,.004,1.064,1.141,2.19)
        break
      case 'pluck':
        tone(f*1.006,.078,.005,0,.678,0,[[.066,f]])
        tone(f*2.001,.029,.004,0,.427)
        tone(f*3.01,.008,.003,0,.21)
        rush(927,1.9,.061,.005,0,.092)
        break
      case 'jingle':
        tone(f,.054,.002,0,.631)
        tone(f*1.51,.023,.002,0,.317,.031)
        tone(f*2.319,.013,.002,0,.31)
        tone(f*.751,.026,.004,0,.39,.048)
        rush(5316,1.71,.034,.002,0,.069)
        break
      case 'glass':
      case 'crystal':
        tone(f,.078,.003,0,.884)
        tone(f*2.638,.021,.002,0,.503)
        tone(f*3.15,.012,.002,0,.295)
        if(name==='crystal'){
          tone(f*1.503,.043,.008,0,.986,.067)
          tone(f*2,.027,.007,0,.751,.118)
        }
        break
      case 'chime':
        tone(f,.096,.012,0,2.711)
        tone(f*1.502,.026,.008,0,1.331)
        tone(f*2.761,.014,.006,0,.713)
        tone(f*.5,.036,.012,0,2.461)
        break
      case 'star':
        // 五尖汇合一次风铃。下方是同一击引出的 D 大和弦，后半段没有再次起音。
        ping(f,.127,2.758)
        for(const [i,midi] of [50,57,62,66,69].entries()){
          tone(hz(midi),.071-i*.006,.112+i*.076,.238,2.63)
        }
        rush(1421,.88,.063,.19,0,1.73,0,487)
        break
      case 'bloom':
        tone(147,.115,.072,.042,1.219)
        tone(219,.064,.136,.028,.974)
        rush(783,.84,.21,.048,0,.838,0,381)
        break
      case 'air':
        rush(593,.74,.104,.28,0,1.169,0,1191)
        rush(1928,1.17,.057,.32,0,1.11,.12,881)
        break
      case 'breath':
      case 'steam':
        rush(1364,1.83,.162,.061,.051,.544,0,671)
        rush(4027,1.34,.09,.082,.032,.482,.052,1873)
        if(name==='breath')rush(415,1.11,.22,.117,.117,.58,.064,251)
        break
      case 'bird':
        tone(f*.81,.062,.017,.042,.154,0,[[.048,f*1.1],[.083,f],[.168,f*.69]])
        tone(f*1.62,.009,.016,.033,.107,0,[[.049,f*2.2],[.09,f*2],[.159,f*1.53]])
        rush(2830,2.46,.042,.012,.039,.114)
        break
      case 'split':
        tick(687,.057)
        rush(1604,.96,.164,.002,0,.157,0,597)
        tone(388,.067,.002,0,.139,.031,[[.029,286]])
        rush(2878,1.7,.145,.002,0,.112,.073)
        break
      case 'sprout': {
        const k=1+pan*.639
        rush(1284*k,2.32,.126,.076,.043,.398*k,0,2571)
        rush(4561*k,1.27,.046,.137,.051,.313,.072,1846)
        tone(436*k,.011,.064,.011,.214,.081,[[.192,657*k]])
        break
      }
      case 'grain': {
        const k=1+pan*.87
        rush(321*k,1.18,.224,.11,.075,.517*k,0,513)
        rush(1873*k,1.71,.082,.082,.098,.45,0,743)
        tone(281*k,.014,.039,.037,.21,.023,[[.139,337*k],[.21,294*k]])
        tone(442*k,.016,.063,0,.186,.198,[[.103,356*k]])
        break
      }
      case 'leaf':
        brush(1672+631*pan,.097,.29+.128*pan)
        for(let j=0;j<4;j++){
          const offset=.039+j*(.074+.025*pan)
          rush(3872+277*j,1.42,.071-j*.007,.007,.014,.127,offset,2524)
        }
        break
      case 'feather':
        for(let i=0;i<3;i++)rush(884+i*95,.79,.218-i*.016,.043,0,.211,.129*i,2071)
        break
      case 'powder':
        rush(1327,.69,.184,.129,.057,.561,0,661)
        rush(4444,1.25,.076,.069,.077,.779,.036,1264)
        break
      case 'snow':
      case 'hoof':
      case 'boot':
      case 'grass':
        thud(name==='boot'?97:name==='hoof'?132+17*pan:174,name==='snow'?.056:.088,.175)
        rush(816,.87,name==='hoof'?.266:.317,.007,.027,.266,0,407)
        rush(name==='grass'?3471:2173,1.31,.134,.011,.022,.174,.025,1472)
        if(name==='hoof')tone(291,.042,.002,0,.084)
        break
      case 'pat':
        rush(1206,.67,.238,.003,0,.116,0,437)
        rush(5127,1.17,.054,.002,0,.062,.009)
        break
      case 'parcel':
        thud(78,.166,.38)
        rush(459,.63,.353,.008,.025,.387,0,214)
        rush(2134,1.2,.114,.011,.037,.248,.018)
        break
      case 'knock':
        thud(247,.123,.25)
        tone(437,.062,.003,0,.151,.009)
        tone(862,.038,.002,0,.092)
        break
      case 'wood':
        thud(293,.074,.191)
        tick(719,.041)
        break
      case 'hinge':
        // 木门先克服铰轴的阻力，音高稍抬后在开足前消退。
        rush(812,1.23,.073,.092,.013,.568,.011,431)
        tone(193,.038,.118,.123,.424,.014,[[.23,251],[.456,234],[.638,226]])
        tone(394,.013,.114,.038,.365,.039,[[.176,506],[.391,464]])
        break
      case 'ember':
        rush(1395,.781,.156,.002,0,.069,0,591)
        rush(4761,1.233,.095,.002,0,.053,.034)
        break
      case 'ribbon':
        brush(1261,.181,.411)
        rush(5163,1.621,.064,.121,.023,.431,.047,1663)
        break
      case 'lace':
        rush(3531,.92,.135,.055,.049,.185,0,2367)
        rush(1653,1.27,.199,.042,.031,.166,.096,739)
        tick(573,.026)
        break
      case 'paper':
      case 'fold':
        brush(name==='paper'?2534:1811,.167,.433)
        for(let i=0;i<3;i++)rush(1251+i*263,.764,.112,.005,.004,.106,.039+.137*i)
        if(name==='fold')tick(617,.043)
        break
      case 'hook':
        tick(2017,.054)
        tone(2981,.017,.003,0,.322)
        tone(1227,.05,.003,0,.454,.046)
        break
      case 'latch':
        tick(813,.081)
        tick(1467,.048)
        rush(1735,.99,.238,.002,0,.088,.016)
        break
      case 'tooth':
        tone(1467,.051,.002,0,.064)
        tone(513,.031,.003,0,.096)
        rush(3439,.94,.141,.002,0,.051)
        break
      case 'ratchet':
        for(let i=0;i<3;i++){
          tone(1327+i*177,.041,.002,0,.073,.051*i)
          rush(3439,.94,.133,.002,0,.083,.051*i)
        }
        tone(513,.044,.003,0,.121,.113)
        break
      case 'rail':
        tone(f,.042,.003,0,.094)
        tone(f*2.31,.022,.002,0,.106,.047)
        tone(1841,.029,.002,0,.205)
        tone(1287,.026,.003,0,.131,.047)
        rush(544,.811,.217,.004,0,.117)
        rush(2239,1.634,.113,.004,0,.117,.053)
        break
      case 'motor': {
        const sec=duration??.487
        const rise=Math.min(.128,sec*.21)
        const steady=sec-rise*2
        const glide=[[rise,f],[rise+steady,f*1.023],[sec,f*.71]]
        tone(f*.62,.036,rise,steady,rise*2.16,0,glide)
        tone(f*.61,.018,rise,steady,rise*2.17,0,glide.map(([t,z])=>[t,z+13.37]))
        rush(841,1.72,.118,rise,steady,rise*2.6,0,1577)
        break
      }
      case 'whistle':
        tone(551,.082,.073,.157,.43,0,[[.093,659],[.217,658],[.287,649],[.498,583]])
        tone(777,.029,.074,.147,.42,0,[[.093,881],[.214,878],[.467,793]])
        rush(2416,1.52,.068,.057,.146,.45,0,1171)
        break
      case 'shutter':
        thud(216,.091,.127)
        rush(2127,.62,.291,.002,.015,.121,0,641)
        tone(1116,.039,.002,0,.114)
        tone(551,.076,.002,0,.125,.071)
        rush(3511,1.27,.156,.002,0,.119,.071)
        break
      case 'kick':
        thud(111,.178,.284)
        tone(278,.082,.003,0,.137,0,[[.01,328],[.087,219]])
        rush(1624,.71,.198,.002,.012,.142,0,874)
        break
      case 'net':
        rush(1777,.68,.189,.026,.037,.254,0,814)
        rush(4326,1.36,.108,.006,.007,.125,.019)
        for(let i=0;i<3;i++){
          const h=274+i*72
          tone(h,.045,.014,0,.269,.019*i,[[.05,h*1.174],[.14,h*.873]])
        }
        break
      case 'wave':
        rush(321,.71,.329,.423,.087,1.435,0,854)
        rush(1197,.891,.127,.371,.197,1.671,.21,572)
        rush(3451,1.314,.042,.173,.141,1.163,.39,1137)
        break
      case 'jet':
        rush(512,.86,.32,.054,.016,.461,0,1419)
        rush(3314,.8,.129,.067,.068,.542,.031,1831)
        rush(4612,1.17,.077,.079,.023,.372,.37,1945)
        tone(1109,.026,.007,0,.119,.719,[[.035,1263]])
        break
      case 'splash':
        rush(598,.71,.341,.028,.039,.541,0,1142)
        rush(2781,.893,.153,.065,.028,.614,.027,1369)
        for(let i=0;i<4;i++){
          const h=416+107*i
          tone(h,.031,.004,0,.112,.083*i+.062,[[.027,h*1.23],[.065,h*1.39]])
        }
        break
      case 'whale':
        for(let i=1;i<=4;i++){
          tone(113*i,[0,.118,.055,.021,.009][i],.518,.911,2.391,0,
            [[.416,143*i],[1.269,150*i],[1.976,144*i],[3.027,116*i]])
        }
        break
      default:throw Error('没有定义音色 '+name)
    }
  }
  return {master,main,tune,effects,bell,play,weather,silence,echo,output,get voices(){return sounding.size}}
}
