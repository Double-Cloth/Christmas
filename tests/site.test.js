import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer, Server } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { assemble, checkDeployment, listenLocal, verifySite } from '../scripts/site.mjs'

const commit='c'.repeat(40)
const additional=['ink','ink-text','wen','wen-text','round','round-text'].map(name=>'fonts/'+name+'.woff2')
const style='@font-face{src:url("../fonts/serif.woff2")}@font-face{src:url(../fonts/sans.woff2)}'+
  additional.map(file=>'@font-face{src:url(../'+file+')}').join('')
const inline='const s=document.createElement("style");s.textContent="@font-face{src:url("+'+
  'new URL("../fonts/serif.woff2",document.currentScript.src).href+")}";'+
  'new URL("../fonts/sans.woff2",document.currentScript.src)'+
  additional.map(file=>';new URL("../'+file+'",document.currentScript.src)').join('')

async function fixture(t,embedded=false) {
  const root=await mkdtemp(join(tmpdir(),'starfall-site-'))
  t.after(()=>rm(root,{force:true,recursive:true}))
  const files={
    'index.html':'<link rel="icon" href="./star.svg">'+(embedded?'':'<link rel="stylesheet" href="./assets/s.css">')+
      '<script defer src="./assets/main.js"></script>',
    'star.svg':'<svg></svg>',
    'assets/main.js':embedded?inline:'(()=>{})()',
    'fonts/serif.woff2':'wOF2甲','fonts/sans.woff2':'wOF2乙',
    ...Object.fromEntries(additional.map(file=>[file,'wOF2'+file])),
    'licenses/MIT.txt':'许可','licenses/OFL.txt':'许可','licenses/说明.txt':'说明',
    'licenses/electron.txt':'许可','licenses/three.txt':'许可',
  }
  if(!embedded)files['assets/s.css']=style
  const put=async(name,value)=>{
    const file=join(root,name)
    await mkdir(dirname(file),{recursive:true})
    await writeFile(file,value)
  }
  for(const [name,value] of Object.entries(files))await put(name,value)
  return {files,root,put}
}

test('仓库子路径兼容内嵌样式和独立样式，Windows 还原后须逐字节且逐路径一致',async t=>{
  for(const embedded of [true,false]){
    const {root,put}=await fixture(t,embedded)
    const hash=await assemble(root,commit,'Christmas')
    const result=await verifySite(root,commit,hash)
    assert.deepEqual(result.styles,[embedded?'assets/main.js':'assets/s.css'])
    await assert.rejects(verifySite(root,'d'.repeat(40),hash),/摘要不符/)
    await put('assets/main.js','void 0;\n'+await readFile(join(root,'assets/main.js'),'utf8'))
    await assert.rejects(verifySite(root,commit,hash),/摘要不符/)
    await put('dist/index.html','多余一层')
    await assert.rejects(verifySite(root,commit,hash),/非发布文件/)
  }
})

test('本机发布检查只使用动态端口，被占用或被系统保留时换端口并照常核验每个文件',async t=>{
  const {root}=await fixture(t)
  const listen=Server.prototype.listen
  const errors=['EADDRINUSE','EACCES']
  let calls=0
  t.mock.method(Server.prototype,'listen',function(port,host,...rest){
    assert.equal(host,'127.0.0.1')
    assert.ok(Number.isInteger(port)&&port>=49152&&port<=65535,'端口超出动态范围 '+port)
    const code=errors[calls++]
    if(!code)return listen.call(this,port,host,...rest)
    process.nextTick(()=>this.emit('error',Object.assign(new Error(code),{code})))
    return this
  })
  const hash=await assemble(root,commit,'Christmas')
  assert.ok(calls>=3)
  assert.equal((await verifySite(root,commit,hash)).files.size,18)
})

test('端口重试有上限，非冲突错误直接上报，每次失败释放监听器',async t=>{
  for(const [code,count] of [['EADDRINUSE',12],['EADDRNOTAVAIL',1]]){
    const server=createServer()
    const initial=server.listenerCount('listening')
    const error=Object.assign(new Error(code),{code})
    const probe=t.mock.method(server,'listen',()=>{
      process.nextTick(()=>server.emit('error',error))
      return server
    })
    await assert.rejects(listenLocal(server),error)
    assert.equal(probe.mock.callCount(),count)
    assert.equal(server.listenerCount('listening'),initial)
    assert.equal(server.listenerCount('error'),0)
  }
})

test('构建拒绝跨域、跳出子目录、大小写错误、漏发许可及混入 EXE',async t=>{
  const {root,put,files}=await fixture(t)
  for(const bad of ['https://example.com/x','/star.svg','../star.svg','./Star.svg']){
    await put('index.html',files['index.html'].replace('./star.svg',bad))
    await assert.rejects(assemble(root,commit,'Christmas'),/相对路径|越过项目|大小写错误/)
  }
  await put('index.html',files['index.html'])
  await put('assets/s.css',style.replace('/sans.woff2','/Sans.woff2'))
  await assert.rejects(assemble(root,commit,'Christmas'),/大小写错误/)
  for(const path of additional){
    await put('assets/s.css',style.replace('@font-face{src:url(../'+path+')}',''))
    await assert.rejects(assemble(root,commit,'Christmas'),/没有引用本地字体/)
  }
  await put('assets/s.css',style)
  await put('licenses/OFL.txt','')
  await assert.rejects(assemble(root,commit,'Christmas'),/空文件/)
  await put('licenses/OFL.txt','许可')
  await put('星落圣诞夜.exe','禁止上传')
  await assert.rejects(assemble(root,commit,'Christmas'),/非发布文件/)
})

test('入口必须能被浏览器实际执行，注释、替代属性和绝对基地址不能通过',async t=>{
  const {root,put,files}=await fixture(t)
  const html=files['index.html']
  const entry='<script defer src="./assets/main.js"></script>'
  for(const [bad,reason] of [
    [html.replace(entry,'<!--'+entry+'-->'),/缺少网页入口/],
    [html.replace(entry,'<template>'+entry+'</template>'),/缺少网页入口/],
    [html.replace('defer src','defer data-src'),/script 缺少 src/],
    [html.replace('defer src','title="src=\'./assets/main.js\'" data-src'),/script 缺少 src/],
    [html.replace('defer','nomodule'),/离线普通脚本/],
    [html.replace('defer','crossorigin'),/离线普通脚本/],
    [html.replace('defer','type=MODULE'),/离线普通脚本/],
    [html.replace('defer','type="application/json"'),/离线普通脚本/],
    [html.replace('defer','src=""'),/重复属性/],
    ['<base href="/">'+html,/改写项目子路径/],
    [html.replace(' href=',' data-href='),/link 缺少 href/],
    [html.replace('rel="icon"','rel="preload"'),/图标引用/],
    [html.replace('rel="stylesheet"','rel="stylesheet" disabled'),/样式表未启用/],
    [html+'<img src=./Star.svg>',/大小写错误/],
    [html+'<source srcset="./star.svg 1x, ./Star.svg 2x">',/大小写错误/],
  ]){
    await put('index.html',bad)
    await assert.rejects(assemble(root,commit,'Christmas'),reason,bad)
  }
  await put('index.html',html.replace(entry,
    '<!--<base href="/">--><SCRIPT data-src="旧入口" title="a > b" SRC=./assets/main.js TYPE="text/javascript" defer></SCRIPT>'))
  const hash=await assemble(root,commit,'Christmas')
  assert.deepEqual((await verifySite(root,commit,hash)).scripts,['assets/main.js'])
})

test('线上复核必须匹配部署提交和每个文件，首页或字体等旧缓存返回 200 也算失败',async t=>{
  const {root}=await fixture(t)
  const hash=await assemble(root,commit,'Christmas')
  const {files}=await verifySite(root,commit,hash)
  let stale
  const server=createServer((req,res)=>{
    const name=decodeURIComponent(req.url.slice('/Christmas/'.length))||'index.html'
    res.writeHead(200)
    res.end(name===stale?'旧缓存':files.get(name))
  })
  await listenLocal(server)
  t.after(()=>server.close())
  const url='http://127.0.0.1:'+server.address().port+'/Christmas'
  assert.equal(await checkDeployment(url,commit,hash,1),files.size)
  for(stale of ['index.html','assets/main.js','assets/s.css','fonts/serif.woff2',...additional,'starfall-build.json']){
    await assert.rejects(checkDeployment(url,commit,hash,1),/不同版本/)
  }
})
