import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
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
    else assert.deepEqual(job.permissions,{contents:name==='release-windows'?'write':'read'})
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
  assert.deepEqual(pack.steps.map(s=>s.run).filter(Boolean).slice(0,4),[install,
    'node scripts/site.mjs verify "$env:SITE_HASH"','npm run package:win','node scripts/portable.mjs "$env:SITE_HASH"'])
  const web=pack.steps.find(s=>s.uses?.includes('download-artifact@'))
  assert.equal(web.with.name,'${{ needs.ci.outputs.web_name }}')
  assert.equal(web.with.path,'dist/')
  assert.equal(web.with['digest-mismatch'],'error')
  assert.match(step('package-windows','checksum').run,/Get-FileHash -Algorithm SHA256/)
  assert.equal(pack.steps.at(-1).with.path.trim(),'release/publish/starfall-noel-windows-x64.exe\nrelease/publish/SHA256SUMS.txt')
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
  const process={env:{GITHUB_SHA:current,GITHUB_REPOSITORY:repo,GITHUB_STEP_SUMMARY:'summary',...env}}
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
    for(const [sha,result] of [[old,'ahead'],[newer,'behind'],['d'.repeat(40),'diverged']]){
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
  await guard({deployed:current,latest:current,online:current})
  await assert.rejects(guard({deployed:newer}),/拒绝回退/)
  await assert.rejects(guard({latest:newer}),/拒绝回退/)
  await assert.rejects(guard({online:newer}),/拒绝回退/)
  await assert.rejects(guard({online:'d'.repeat(40)}),/分叉部署/)
  await assert.rejects(guard({status:404}),/HTTP 404/)
  await assert.rejects(guard({status:503}),/HTTP 503/)
})
