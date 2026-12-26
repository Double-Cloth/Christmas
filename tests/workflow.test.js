import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { posix } from 'node:path'
import { runInNewContext } from 'node:vm'
import { load } from 'js-yaml'

const yaml=readFileSync('.github/workflows/ci-cd.yml','utf8')
const workflow=load(yaml)
const {jobs}=workflow
const step=(job,id)=>jobs[job].steps.find(s=>s.id===id)
const production="github.event_name == 'push' && !github.event.deleted && !github.event.forced && github.ref == format('refs/heads/{0}', github.event.repository.default_branch)"
const official=production+" && needs.ci.outputs.production == 'true'"

test('所有有效 push 与面向默认分支的 PR 先检查，生产组逐次排队并严格区分引用',()=>{
  assert.deepEqual(workflow.on,{push:null,pull_request:null})
  assert.equal(workflow.concurrency.group,"${{ "+production+" && 'production' || format('check-{0}', github.run_id) }}")
  assert.equal(workflow.concurrency.queue,'max')
  assert.equal(workflow.concurrency['cancel-in-progress'],false)
  assert.equal(workflow.env.NODE_VERSION,'26.13.0')
  const scope=step('ci','scope')
  assert.equal(scope.if,production)
  assert.ok(scope.run.includes('[[ "$GITHUB_REF" == "refs/heads/$DEFAULT_BRANCH" ]]'))
  const match=(condition,github,enabled=false)=>runInNewContext(condition,{
    github,needs:{ci:{outputs:{production:String(enabled)}}},
    format:(template,value)=>template.replace('{0}',value)
  })
  for(const [ref,flags,ci,release] of [
    ['refs/heads/stable',{},true,true],['refs/heads/feature',{},true,false],
    ['refs/tags/stable',{},true,false],['refs/heads/stable',{forced:true},true,false],
    ['refs/heads/stable',{deleted:true},false,false],['refs/pull/2/merge',{pr:'stable'},true,false],
    ['refs/pull/2/merge',{pr:'other'},false,false]
  ]){
    const context={ref,event_name:flags.pr?'pull_request':'push',base_ref:flags.pr,
      event:{...flags,repository:{default_branch:'stable'}}}
    assert.equal(match(jobs.ci.if,context),ci)
    assert.equal(match(scope.if,context),release)
    assert.equal(match(official,context,release),release)
    assert.equal(match(official,context,false),false)
  }
  for(const [name,job] of Object.entries(jobs))if(name!=='ci')assert.equal(job.if,official)
  for(const action of jobs.ci.steps.filter(s=>s.uses?.includes('upload-'))){
    assert.equal(action.if,"steps.scope.outputs.production == 'true'")
    assert.equal(action.with.path,'dist/')
  }
})

test('检查、打包、部署、上网核验逐级成功，依赖 SHA 固定且各作业独立限权',()=>{
  assert.deepEqual(workflow.permissions,{})
  assert.doesNotMatch(yaml,/pull_request_target|continue-on-error|always\(\)|--clobber/)
  for(const [name,job] of Object.entries(jobs)){
    for(const s of job.steps.filter(s=>s.uses)){
      assert.match(s.uses,/^actions\/[a-z-]+@[a-f0-9]{40}$/)
      if(s.uses.startsWith('actions/checkout@')){
        assert.equal(s.with.ref,'${{ github.sha }}')
        assert.equal(s.with['persist-credentials'],false)
      }
      if(s.uses.startsWith('actions/setup-node@'))assert.equal(s.with['node-version'],'${{ env.NODE_VERSION }}')
    }
    if(name==='deploy-pages')assert.deepEqual(job.permissions,{
      contents:'read',deployments:'read',pages:'write','id-token':'write'
    })
    else if(name==='release-windows')assert.deepEqual(job.permissions,{contents:'write',deployments:'read'})
    else assert.deepEqual(job.permissions,{contents:'read'})
  }
  const ci=jobs.ci.steps.map(s=>s.run).filter(Boolean)
  const install='npm ci --include=dev --include=optional'
  assert.deepEqual(ci.slice(1,5),[install,'npm test','npm run build','node scripts/site.mjs assemble'])
  for(const name of ['ci','package-windows']){
    const node=jobs[name].steps.find(s=>s.uses?.includes('setup-node@'))
    assert.equal(node.with.cache,'npm')
    assert.equal(node.with['cache-dependency-path'],'package-lock.json')
  }
  const pack=jobs['package-windows']
  assert.equal(pack.needs,'ci')
  assert.equal(pack['runs-on'],'windows-latest')
  assert.deepEqual(pack.steps.map(s=>s.run).filter(Boolean).slice(0,6),[install,
    'node scripts/site.mjs verify "$env:SITE_HASH"','npm run package:win','node scripts/portable.mjs "$env:SITE_HASH"',
    'npm run package:win:full','node scripts/portable.mjs "$env:SITE_HASH" --full'])
  const web=pack.steps.find(s=>s.uses?.includes('download-artifact@'))
  assert.equal(web.with.name,'${{ needs.ci.outputs.web_name }}')
  assert.equal(web.with.path,'dist/')
  assert.equal(web.with['digest-mismatch'],'error')
  assert.match(step('package-windows','checksum').run,/Get-FileHash -Algorithm SHA256/)
  assert.equal(pack.steps.at(-1).with.path.trim(),assets.map(name=>'release/publish/'+name).join('\n'))
  assert.deepEqual(jobs['deploy-pages'].needs,['ci','package-windows'])
  assert.equal(jobs['deploy-pages'].environment.name,'github-pages')
  assert.equal(step('deploy-pages','config').with.enablement,false)
  assert.equal(step('deploy-pages','pages').with.artifact_name,'${{ needs.ci.outputs.pages_name }}')
  assert.deepEqual(jobs['verify-pages'].needs,['ci','deploy-pages'])
  assert.ok(jobs['verify-pages'].steps.some(s=>s.run==='node scripts/site.mjs online "$SITE_HASH" "$PAGE_URL"'))
})

const old='a'.repeat(40),current='b'.repeat(40),newer='c'.repeat(40)
const page='https://example.invalid/SubFolder/'
const repo='owner/SubFolder'

// 直接取出 YAML 中的原始步骤。没有真实网络、凭据、磁盘写入或 gh 进程。
async function execute(job,id,env,modules,fetch){
  const source=step(job,id).run.trim().match(/^node <<'NODE'\n([\s\S]+)\nNODE$/)[1]
  const process={env:{...workflow.env,GITHUB_SHA:current,GITHUB_REPOSITORY:repo,GITHUB_STEP_SUMMARY:'summary',...env}}
  const errors=[]
  await runInNewContext(source,{process,URL,Buffer,AbortSignal,fetch,
    require:name=>{assert.ok(Object.hasOwn(modules,name),'未授权依赖 '+name);return modules[name]},
    console:{log(){},error:message=>errors.push(message)}
  })
  if(process.exitCode)throw new Error(errors.join('\n'))
}

async function guard({deployed=old,latest=old,online=old,status=200}={}){
  function answer(path){
    if(path.startsWith('deployments?'))return [[
      {id:1,sha:deployed},{id:3,sha:current},{id:2,sha:newer}
    ]]
    if(path.startsWith('deployments/3/'))return [[{state:'in_progress'}]]
    if(path.startsWith('deployments/2/'))return [[{state:'failure'}]]
    if(path.startsWith('deployments/1/'))return deployed?[[{state:'inactive'}],[{state:'success'}]]:[[]]
    if(path==='releases/latest')return {tag_name:'v1',html_url:'https://example.invalid/release'}
    if(path.startsWith('releases?'))return latest?[[{draft:false,prerelease:false}]]:[[]]
    if(path==='git/ref/tags/v1')return {object:{type:'tag',sha:'tag'}}
    if(path==='git/tags/tag')return {object:{type:'commit',sha:latest}}
    for(const [sha,result] of [[old,'ahead'],[workflow.env.REWRITTEN_MAIN,'ahead'],[newer,'behind'],['d'.repeat(40),'diverged']]){
      if(path==='compare/'+sha+'...'+current+'?per_page=1')return {status:result}
    }
    throw new Error('意外的 API '+path)
  }
  const log=[]
  await execute('deploy-pages','guard',{BASE_URL:page.slice(0,-1)},{
    'node:child_process':{execFileSync(command,args){
      assert.equal(command,'gh')
      assert.equal(args[0],'api')
      assert.ok(args[1].startsWith('repos/'+repo+'/'))
      const path=args[1].slice(('repos/'+repo+'/').length)
      if(path.includes('per_page=100'))assert.equal(args.slice(2).join(' '),'--paginate --slurp')
      return Buffer.from(JSON.stringify(answer(path)))
    }},
    'node:fs':{appendFileSync:(name,text)=>log.push(text)}
  },async(url,options)=>{
    assert.equal(String(url),page+'starfall-build.json')
    assert.equal(options.redirect,'error')
    assert.equal(options.headers,undefined)
    return {status,json:async()=>({commit:online})}
  })
  assert.match(log.join(''),/部署前/)
}

test('部署按成功环境记录而非分支最新提交排序，兼容首次开通与同轮重试',async()=>{
  await guard({deployed:null,latest:null,status:404})
  await guard()
  const prior=workflow.env.ORIGINAL_MAIN
  await guard({deployed:prior,latest:prior,online:prior})
  await guard({deployed:current,latest:current,online:current})
  await assert.rejects(guard({deployed:newer}),/拒绝回退/)
  await assert.rejects(guard({latest:newer}),/拒绝回退/)
  await assert.rejects(guard({online:newer}),/拒绝回退/)
  await assert.rejects(guard({online:'d'.repeat(40)}),/分叉部署/)
  await assert.rejects(guard({status:404}),/HTTP 404/)
  await assert.rejects(guard({status:503}),/HTTP 503/)
})

test('发布仅在站点核验之后，不检出、不安装、不运行下载的成品',()=>{
  const job=jobs['release-windows']
  assert.deepEqual(job.needs,['ci','package-windows','deploy-pages','verify-pages'])
  const actions=job.steps.filter(s=>s.uses)
  assert.equal(actions.length,1)
  assert.match(actions[0].uses,/^actions\/download-artifact@/)
  assert.equal(actions[0].with.name,'${{ needs.package-windows.outputs.windows_name }}')
  assert.equal(actions[0].with['digest-mismatch'],'error')
  const publish=step('release-windows','publish')
  assert.equal(publish.env.GH_TOKEN,'${{ github.token }}')
  assert.doesNotMatch(publish.run,/npm\s|require\(['"]\.|gh\s+auth|--clobber/)
  assert.deepEqual([...publish.run.matchAll(/execFileSync\('([^']+)'/g)].map(match=>match[1]),['gh'])
})

const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const file='starfall-noel-windows-x64.exe',sums='SHA256SUMS.txt'
const full='starfall-noel-windows-x64-full.exe',zip='starfall-noel-offline.zip'
const products=[file,full,zip],assets=[...products,sums]
const {version}=JSON.parse(readFileSync('package.json','utf8'))
const expectedTag='v'+version+'-build.32-'+current.slice(0,12)
const marker=Buffer.from(JSON.stringify({commit:current}))
function portable(stamp){
  const data=Buffer.alloc(180)
  data.write('MZ')
  data.writeUInt32LE(96,60)
  data.write('PE',96)
  data.writeUInt16LE(0x14c,100)
  data.writeUInt16LE(0x10b,120)
  data.writeUInt32LE(stamp,160)
  return data
}

// 模拟私有仓库的草稿、已有 Latest、下载和两阶段上传。除内存对象外没有写入目标。
function repository(){
  const origin='https://example.invalid/'+repo
  const baseline={id:7,tag_name:'v1',draft:false,prerelease:false,html_url:origin+'/releases/tag/v1'}
  const state={writes:[],notes:[],assets:[],latest:old,deployed:current,downloads:0}
  let files
  function api(path){
    if(path==='deployments?environment=github-pages&per_page=100')return state.deployed?
      [[{id:1,sha:old},{id:3,sha:newer}],[{id:2,sha:state.deployed}]]:[[]]
    if(path==='deployments/3/statuses?per_page=100')return [[{state:'failure'}]]
    if(path==='deployments/2/statuses?per_page=100')return [[{state:'inactive'}],[{state:'success'}]]
    if(path==='deployments/1/statuses?per_page=100')return [[{state:'success'}]]
    if(path.startsWith('releases?')){
      if(state.release?.draft&&state.unlisted>0){state.unlisted--;return [[baseline],[]]}
      return [[baseline],state.release?[state.release]:[]]
    }
    if(path==='releases/latest')return state.latest===current?state.release:baseline
    if(path.startsWith('git/matching-refs/tags/')){
      const name=path.split('/').at(-1)
      const sha=name==='v1'?state.latest:state.target
      return sha?[{ref:'refs/tags/'+name,object:{type:'commit',sha}}]:[]
    }
    const base=state.latest===workflow.env.ORIGINAL_MAIN?workflow.env.REWRITTEN_MAIN:state.latest
    if(path==='compare/'+base+'...'+current+'?per_page=1')return {status:[old,workflow.env.REWRITTEN_MAIN].includes(base)?'ahead':'behind'}
    if(path==='releases/8/assets?per_page=100'){
      if(state.assets.length===assets.length&&state.lag>0){state.lag--;return [[]]}
      return [state.assets.map(({bytes,...meta})=>meta)]
    }
    throw new Error('未预期的 API '+path)
  }
  function execFileSync(command,args,options){
    assert.equal(command,'gh')
    if(args[0]==='api'){
      const path=args[1].slice(('repos/'+repo+'/').length)
      assert.equal(args[1],'repos/'+repo+'/'+path)
      if(path.startsWith('releases/assets/')){
        assert.equal(args.at(-1),'Accept: application/octet-stream')
        state.downloads++
        return Buffer.from(state.assets.find(item=>item.id===Number(path.split('/').at(-1))).bytes)
      }
      return Buffer.from(JSON.stringify(api(path)))
    }
    assert.equal(args[0],'release')
    assert.equal(args[2],expectedTag)
    assert.equal(args[args.indexOf('--repo')+1],repo)
    assert.equal(args.includes('--clobber'),false)
    if(args[1]==='create'){
      assert.equal(state.release,undefined)
      assert.equal(args[args.indexOf('--target')+1],current)
      assert.ok(args.includes('--draft'))
      assert.equal(args.at(-1),'-')
      state.writes.push('草稿')
      state.release={id:8,tag_name:args[2],body:options.input,html_url:origin+'/releases/tag/'+args[2],
        draft:true,prerelease:false,target_commitish:current}
    }else if(args[1]==='upload'){
      const name=posix.basename(args[3])
      if(state.stop===name)throw new Error('中断上传 '+name)
      assert.equal(state.release.draft,true)
      assert.ok(!state.assets.some(a=>a.name===name))
      state.writes.push(name)
      const bytes=Buffer.from(files.get(name))
      state.assets.push({name,bytes,id:20+state.assets.length,state:'uploaded',size:bytes.length,
        digest:'sha256:'+digest(bytes),browser_download_url:origin+'/releases/download/'+expectedTag+'/'+name})
    }else if(args[1]==='edit'&&args.includes('--notes-file')){
      assert.equal(state.release.draft,true)
      assert.ok(!state.assets.some(a=>a.name===sums))
      state.writes.push('更新草稿')
      state.release.body=options.input
    }else if(args[1]==='edit'){
      assert.ok(args.includes('--draft=false')&&args.includes('--latest'))
      assert.equal(state.release.draft,true)
      assert.equal(state.assets.length,assets.length)
      assert.ok(state.downloads>=assets.length)
      if(state.stop==='发布')throw new Error('中断发布')
      state.writes.push('发布')
      state.target=current
      if(!state.delayLatest)state.latest=current
      state.release.draft=false
    }else throw new Error('未预期的 CLI '+args.join(' '))
  }
  state.run=async(stamp=1)=>{
    const archive=Buffer.alloc(64)
    archive.writeUInt32LE(0x04034b50)
    archive.writeUInt32LE(state.archiveStamp??1,16)
    let checks=0
    files=new Map([[file,portable(stamp)],[full,portable(stamp+100)],[zip,archive]])
    const list=Buffer.from(products.map(name=>digest(files.get(name))+'  '+name+'\n').join(''))
    files.set(sums,list)
    if(state.corrupt)files.get(state.corrupt)[20]++
    if(state.omit)files.delete(state.omit)
    if(state.badLocal)files.set(sums,Buffer.from('错误摘要'))
    await execute('release-windows','publish',{
      GITHUB_RUN_NUMBER:'32',GITHUB_RUN_ID:'105',GITHUB_SERVER_URL:'https://example.invalid',PACKAGE_DIR:'/artifact',
      SUMS_HASH:digest(list),SITE_HASH:digest(marker),PAGE_URL:page,VERSION:version
    },{
      'node:timers/promises':{setTimeout:async ms=>(state.waits??=[]).push(ms)},
      'node:path':posix,'node:crypto':{createHash},'node:child_process':{execFileSync},
      'node:fs':{
        appendFileSync:(_,text)=>state.notes.push(text),
        readdirSync:()=>[...files.keys()].map(name=>({name,isFile:()=>true})),
        readFileSync:name=>files.get(posix.basename(name)),
        writeFileSync:(path,data)=>{assert.equal(path,'/artifact/'+sums);files.set(sums,data)}
      }
    },async(url,options)=>{
      assert.equal(String(url),page+'starfall-build.json')
      assert.equal(options.headers,undefined)
      if(++checks===2)state.beforePublish?.()
      return {status:200,arrayBuffer:async()=>state.stale?Buffer.from('过期'):marker}
    })
  }
  return state
}

test('先建同 SHA 的草稿，回读三种产物和清单才发布，成品时间戳改变仍复用已发布版本',async()=>{
  const state=repository()
  await state.run()
  assert.deepEqual(state.writes,['草稿',...assets,'发布'])
  assert.equal(state.downloads,assets.length)
  const {body}=state.release
  assert.ok([page,current,'未做代码签名','Get-FileHash',...assets].every(value=>body.includes(value)))
  await state.run(2)
  assert.deepEqual(state.writes,['草稿',...assets,'发布'])
  assert.equal(state.downloads,2*assets.length)
  assert.ok(state.notes.join('').includes(state.assets[0].browser_download_url))
})

test('新草稿或上传的附件暂未列出时只重读，超时保留草稿且不重复创建',async()=>{
  const state=Object.assign(repository(),{unlisted:3,lag:2})
  await state.run()
  assert.deepEqual(state.writes,['草稿',...assets,'发布'])
  assert.equal(state.downloads,assets.length)
  assert.deepEqual(state.waits,[500,1000,2000,500,1000])

  const stuck=Object.assign(repository(),{unlisted:100})
  await assert.rejects(stuck.run(),/未找到刚创建的草稿/)
  assert.equal(stuck.waits.length,6)
  assert.deepEqual(stuck.writes,['草稿'])
  assert.equal(stuck.release.draft,true)
  stuck.unlisted=0
  await stuck.run()
  assert.deepEqual(stuck.writes,['草稿',...assets,'发布'])
})

test('重跑已发布版本也要确认 Latest，等待更新时提供既有链接且不重传或改标签',async()=>{
  const state=repository()
  state.delayLatest=true
  await assert.rejects(state.run(),/未确认 Latest/)
  assert.equal(state.release.draft,false)
  assert.equal(state.target,current)
  state.writes=[]
  state.notes=[]
  await assert.rejects(state.run(2),/未确认 Latest/)
  const summary=state.notes.join('')
  for(const value of [current,old,state.release.html_url,state.assets[0].browser_download_url])assert.ok(summary.includes(value))
  state.latest=current
  await state.run(3)
  assert.deepEqual(state.writes,[])
})

test('单独重跑发布时即使缓存命中旧网页也必须匹配最近一次成功部署',async()=>{
  for(const deployed of [newer,old,null]){
    const state=repository()
    state.deployed=deployed
    await assert.rejects(state.run(),/最近成功的 Pages 部署/)
    assert.deepEqual(state.writes,[])
  }
  const state=repository()
  state.beforePublish=()=>{state.deployed=newer}
  await assert.rejects(state.run(),/最近成功的 Pages 部署/)
  assert.deepEqual(state.writes,['草稿',...assets])
  assert.equal(state.release.draft,true)
  assert.equal(state.latest,old)
  assert.ok(state.notes.join('').includes(newer))
})

test('最后核对站点期间草稿标记、目标或附件被修改时保留草稿且不更新 Latest',async()=>{
  for(const [change,reason] of [
    [state=>{state.release.body='修改说明时误删标记'},/运行标记已变化/],
    [state=>{state.release.target_commitish=old},/草稿目标/],
    [state=>state.assets.pop(),/草稿附件发生变化/],
    [state=>{state.assets[0].id=100},/草稿附件发生变化/],
    [state=>state.assets.push({...state.assets[0],id:100,name:'其他文件'}),/远端附件多余/],
  ]){
    const state=repository()
    state.beforePublish=()=>change(state)
    await assert.rejects(state.run(),reason)
    assert.deepEqual(state.writes,['草稿',...assets])
    assert.equal(state.release.draft,true)
    assert.equal(state.latest,old)
  }
})

test('任一产物或校验清单上传中断时均可恢复，保留已上传版本并重新计算清单',async()=>{
  for(const stop of [...assets,'发布']){
    const state=repository()
    state.stop=stop
    await assert.rejects(state.run(),/中断/)
    assert.ok(state.notes.join('').includes(old))
    assert.ok(state.notes.join('').includes(current))
    assert.equal(state.release.draft,true)
    state.stop=null
    await state.run(2)
    const index=[...assets,'发布'].indexOf(stop)
    const expected=['草稿',...assets,'发布']
    if(index<2)expected.splice(index+1,0,'更新草稿')
    assert.deepEqual(state.writes,expected)
    const [light,bundled,,checksum]=state.assets
    assert.ok(light.bytes.equals(portable(index===0?2:1)))
    assert.ok(bundled.bytes.equals(portable(index<2?102:101)))
    assert.equal(checksum.bytes.toString(),state.assets.slice(0,-1).map(a=>digest(a.bytes)+'  '+a.name+'\n').join(''))
  }
})

test('从重写前的最后一个正式版升级时，按对应的同树提交检查先后关系',async()=>{
  const state=repository()
  state.latest=workflow.env.ORIGINAL_MAIN
  await state.run()
  assert.equal(state.latest,current)
  assert.deepEqual(state.writes,['草稿',...assets,'发布'])
})

test('任一产物缺失或被篡改均阻止创建草稿，续传拒绝混用不同的网页压缩包',async()=>{
  for(const name of products){
    for(const change of [{omit:name},{corrupt:name}]){
      const state=Object.assign(repository(),change)
      await assert.rejects(state.run(),/临时产物数量|校验清单损坏/)
      assert.deepEqual(state.writes,[])
    }
  }
  const state=Object.assign(repository(),{stop:zip})
  await assert.rejects(state.run(),/中断上传/)
  state.stop=null
  state.archiveStamp=2
  await assert.rejects(state.run(2),/同一份压缩包/)
  assert.deepEqual(state.writes,['草稿',file,full])
})

test('阻止旧站点、更新的 Latest、错误标签、损坏附件和不完整正式版，失败时不做写入',async()=>{
  for(const [change,reason] of [
    [{stale:true},/站点已变化/],[{latest:newer},/Latest 已更新/],
    [{target:old},/标签已指向其他提交/],[{badLocal:true},/校验清单损坏/]
  ]){
    const state=Object.assign(repository(),change)
    await assert.rejects(state.run(),reason)
    assert.deepEqual(state.writes,[])
  }
  const state=repository()
  await state.run()
  state.writes=[]
  const [exe,,,checksum]=state.assets
  for(const asset of state.assets){
    asset.bytes[20]^=1
    await assert.rejects(state.run(),/远端下载内容损坏/)
    asset.bytes[20]^=1
  }
  state.assets.push(checksum)
  await assert.rejects(state.run(),/多余或重名/)
  state.assets=[exe]
  await assert.rejects(state.run(),/正式版附件不完整/)
  assert.deepEqual(state.writes,[])
})
