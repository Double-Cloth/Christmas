// 验证网页实际引用及字节内容。清单只随正式构建生成，不改变 Vite 的离线路径。
import { createHash, randomInt } from 'node:crypto'
import { once } from 'node:events'
import { appendFile, readFile, readdir, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { basename, join, relative, sep } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { Script } from 'node:vm'

const marker='starfall-build.json'
const licenses=['licenses/MIT.txt','licenses/说明.txt','licenses/three.txt','licenses/OFL.txt','licenses/electron.txt']
const fonts=['serif','sans','ink','ink-text','wen','wen-text','round','round-text'].map(face=>'fonts/'+face+'.woff2')
const digest=data=>createHash('sha256').update(data).digest('hex')
const pathOf=name=>name.split('/').map(encodeURIComponent).join('/')

function requireSite(condition,message) {
  if(!condition)throw new Error(message)
}

async function collect(root) {
  const files=new Map()
  for(const entry of await readdir(root,{recursive:true,withFileTypes:true})){
    if(entry.isDirectory())continue
    const path=join(entry.parentPath,entry.name)
    const name=relative(root,path).split(sep).join('/')
    const allowed=['index.html','star.svg',marker,...fonts,...licenses].includes(name)
      ||/^assets\/[\w.-]+\.(?:js|css|woff2|svg|webp|png)$/.test(name)
    requireSite(entry.isFile()&&allowed,'网页包含非发布文件或链接 '+name)
    const data=await readFile(path)
    requireSite(data.length,'空文件 '+name)
    files.set(name,data)
  }
  for(const name of ['index.html','star.svg',...fonts,...licenses]){
    requireSite(files.has(name),'缺少文件或大小写错误 '+name)
  }
  for(const name of fonts)requireSite(files.get(name).toString('ascii',0,4)==='wOF2','字体格式错误 '+name)
  requireSite(/<svg\b/i.test(files.get('star.svg').toString()),'图标不是 SVG')
  return files
}

// 只取构建页中生效的资源标签。注释、模板和文本里的示例不能充当真正的入口。
function* resourceTags(html) {
  const tags=/<!--[\s\S]*?(?:-->|$)|<(title|textarea|style|noscript|template)\b[^>]*>[\s\S]*?<\/\1\s*>|<([a-z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/gi
  for(const [,,tag,body] of html.matchAll(tags)){
    const kind=tag?.toLowerCase()
    requireSite(kind!=='base','网页不能用 base 改写项目子路径')
    if(!['script','link','img','source'].includes(kind))continue
    // 顺序读完整属性，不把 data-src、title 内的 src= 等误作请求地址。
    const attrs=new Map()
    const field=/\s+([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>\x60]+)))?/y
    while(!/^\s*\/?\s*$/.test(body.slice(field.lastIndex))){
      const item=field.exec(body)
      requireSite(item,'无法解析资源标签 '+kind)
      const key=item[1].toLowerCase()
      requireSite(!attrs.has(key),'资源标签出现重复属性 '+key)
      attrs.set(key,item[2]??item[3]??item[4]??'')
    }
    yield {kind,attrs}
  }
}

function references(files) {
  const base=new URL('http://localhost/project/')
  const seen=new Set()
  function resolve(value,from){
    requireSite(value&&!/^(?:[a-z][\w+.-]*:|[\\/])/i.test(value),'资源必须使用相对路径 '+value)
    const url=new URL(value,new URL(from,base))
    requireSite(url.href.startsWith(base.href),'资源越过项目目录 '+value)
    const name=decodeURIComponent(url.pathname.slice(base.pathname.length))
    requireSite(files.has(name),from+' 引用不存在或大小写错误 '+name)
    seen.add(name)
    return name
  }
  const html=files.get('index.html').toString()
  const scripts=[],styles=[]
  let icon=false
  for(const {kind,attrs} of resourceTags(html)){
    const key=kind==='link'?'href':'src'
    const value=attrs.get(key)
    if((kind==='img'||kind==='source')&&attrs.has('srcset')){
      for(const candidate of attrs.get('srcset').split(','))resolve(candidate.trim().split(/\s+/)[0],'index.html')
      if(!attrs.has('src'))continue
    }
    requireSite(value,'资源标签 '+kind+' 缺少 '+key)
    const name=resolve(value,'index.html')
    if(kind==='script'){
      const type=(attrs.get('type')??'').trim().toLowerCase()
      requireSite(['','text/javascript','application/javascript'].includes(type)&&
        !attrs.has('nomodule')&&!attrs.has('crossorigin')&&name.endsWith('.js'),
        '入口必须支持离线普通脚本 '+name)
      scripts.push(name)
    }
    if(kind==='link'){
      const rel=(attrs.get('rel')??'').toLowerCase().split(/\s+/)
      if(rel.includes('icon')&&name==='star.svg')icon=true
      if(rel.includes('stylesheet')){
        requireSite(name.endsWith('.css')&&!attrs.has('disabled')&&!rel.includes('alternate'),'样式表未启用或格式错误 '+name)
        styles.push(name)
      }
    }
  }
  requireSite(scripts.length>0&&icon,'缺少网页入口或图标引用')
  for(const name of scripts){
    const code=files.get(name).toString()
    new Script(code,{filename:name})
    // Vite 的 IIFE 会把 CSS 注入 style，字体 URL 相对于 currentScript 构造。
    if(code.includes('@font-face')&&/createElement\(["'\x60]style["'\x60]\)/.test(code))styles.push(name)
    for(const [,value] of code.matchAll(/new URL\(\s*["'\x60]([^"'\x60]+)["'\x60]\s*,/g))resolve(value,name)
  }
  requireSite(styles.length>0,'缺少独立或内嵌样式')
  for(const name of styles){
    const css=files.get(name).toString()
    for(const [,value] of css.matchAll(/\burl\(\s*["']?([^"'\x60()\s]+)["']?\s*\)/gi)){
      if(!/^(?:data:|#)/i.test(value))resolve(value,name)
    }
  }
  for(const name of fonts)requireSite(seen.has(name),'没有引用本地字体 '+name)
  for(const name of files.keys())if(name.startsWith('assets/'))requireSite(seen.has(name),'未引用的网页资源 '+name)
  return {scripts,styles}
}

function manifest(files,commit){
  requireSite(/^[a-f0-9]{40}$/.test(commit),'需要本次构建的完整提交 SHA')
  const entries=[...files.keys()].filter(name=>name!==marker).sort().map(name=>{
    const data=files.get(name)
    return {name,bytes:data.length,sha256:digest(data)}
  })
  return Buffer.from(JSON.stringify({commit,files:entries},null,2)+'\n')
}

export async function verifySite(root,commit,hash){
  const files=await collect(root)
  const refs=references(files)
  const data=files.get(marker)
  requireSite(data&&digest(data)===hash&&data.equals(manifest(files,commit)),'网页清单、提交或文件摘要不符')
  return {files,...refs}
}

async function checkBytes(url,expected,bytes) {
  const response=await fetch(url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)})
  requireSite(response.status===200,'HTTP '+response.status+' '+url)
  const data=Buffer.from(await response.arrayBuffer())
  requireSite((bytes==null||data.length===bytes)&&digest(data)===expected,'服务器返回了不同版本 '+url)
  return data
}

export async function checkDeployment(url,commit,hash,attempts=6) {
  const base=new URL(url)
  if(!base.pathname.endsWith('/'))base.pathname+='/'
  requireSite(base.protocol==='https:'||base.hostname==='127.0.0.1','线上地址必须使用 HTTPS')
  for(let attempt=1;attempt<=attempts;attempt++){
    try {
      const data=await checkBytes(new URL(marker,base),hash)
      const meta=JSON.parse(data)
      requireSite(meta.commit===commit&&meta.files.length>0,'线上清单提交不符')
      await Promise.all(meta.files.map(({name,bytes,sha256})=>
        checkBytes(new URL(name==='index.html'?'':pathOf(name),base),sha256,bytes)))
      return meta.files.length+1
    }catch(error){
      if(attempt===attempts)throw error
      console.warn('等待站点更新，第 '+attempt+' 次检查失败。'+error.message)
      await delay(attempt*2000)
    }
  }
}

// 部分系统分给 listen(0) 的端口会被 Fetch 拒绝。只在 IANA 动态端口范围内
// 尝试绑定本机，遇到占用或系统保留才重试，网页内容和请求错误仍直接报错。
export async function listenLocal(server){
  for(let attempt=1;;attempt++){
    try{
      server.listen(randomInt(49152,65536),'127.0.0.1')
      await once(server,'listening')
      return
    }catch(error){
      if(attempt===12||!['EADDRINUSE','EACCES'].includes(error.code))throw error
    }
  }
}

export async function assemble(root,commit,repository) {
  const source=await collect(root)
  references(source)
  const data=manifest(source,commit)
  const hash=digest(data)
  await writeFile(join(root,marker),data)
  const {files,scripts,styles}=await verifySite(root,commit,hash)
  const prefix='/'+encodeURIComponent(repository)+'/'
  const routes=new Map([...files].map(([name,body])=>[prefix+pathOf(name),body]))
  routes.set(prefix,files.get('index.html'))
  const server=createServer((req,res)=>{
    const content=routes.get(req.url)
    res.writeHead(content?200:404)
    res.end(content)
  })
  await listenLocal(server)
  try {
    const base='http://127.0.0.1:'+server.address().port+prefix
    await checkDeployment(base,commit,hash,1)
    console.log(prefix+' 共 '+files.size+' 个文件。入口 '+scripts.join('、')+'，样式 '+styles.join('、'))
  }finally{
    server.close()
  }
  return hash
}

if(import.meta.main){
  const [mode,hash,url]=process.argv.slice(2)
  const {GITHUB_SHA:commit,GITHUB_REPOSITORY:repo,GITHUB_OUTPUT:output}=process.env
  if(mode==='assemble'){
    const sum=await assemble('dist',commit,basename(repo??process.cwd()))
    console.log('网页清单 SHA256 '+sum)
    if(output)await appendFile(output,'site_hash='+sum+'\n')
  }else if(mode==='verify'){
    const {files}=await verifySite('dist',commit,hash)
    console.log('已核对 '+files.size+' 个网页文件')
  }else if(mode==='online'){
    const count=await checkDeployment(url,commit,hash)
    console.log('已核对线上提交 '+commit+' 及 '+count+' 个文件')
  }else throw new Error('请选择 assemble、verify 或 online')
}
