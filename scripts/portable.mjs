// 分享版拆验原生程序内嵌的 ZIP，完整版拆验 NSIS 和 ASAR。两条路径都不运行待验程序。
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { verifySite } from './site.mjs'

const product='星落圣诞夜.exe'
const magic=Buffer.from([0x37,0x7a,0xbc,0xaf,0x27,0x1c])
const zipMagic=Buffer.from('504b0304','hex')

export function architecture(data) {
  if(data.length<64||data.readUInt16LE()!==0x5a4d)throw new Error('缺少 Windows 可执行文件头')
  const pe=data.readUInt32LE(60)
  if(pe<64||pe+26>data.length||data.readUInt32LE(pe)!==0x4550)throw new Error('缺少 PE 头')
  const machine=data.readUInt16LE(pe+4)
  const type=data.readUInt16LE(pe+24)
  if(machine===0x8664&&type===0x20b)return 'x64'
  if(machine===0x14c&&type===0x10b)return 'x86'
  throw new Error('不支持的 PE 架构或格式')
}

export function payload(data) {
  const nsis=data.indexOf('NullsoftInst')
  const start=data.indexOf(magic,nsis)
  if(nsis<0||start<0||start+32>=data.length||data.indexOf(magic,start+1)>=0)
    throw new Error('无法确定唯一的 NSIS 内嵌压缩包')
  const end=start+32+Number(data.readBigUInt64LE(start+12)+data.readBigUInt64LE(start+20))
  if(end<=start+32||end>data.length)throw new Error('NSIS 内嵌压缩包长度异常')
  return data.subarray(start,end)
}

export function embeddedSite(data) {
  if(architecture(data)!=='x64')throw new Error('分享版必须为 x64')
  // PE32+ 的第 15 个数据目录为 CLR 头。分享版不应依赖托管运行时。
  const clr=data.readUInt32LE(60)+24+112+14*8
  if(clr+8>data.length||data.readBigUInt64LE(clr)!==0n)throw new Error('分享版缺少原生程序头或仍需 .NET')
  // 从无注释 ZIP 的目录尾反推资源边界。
  const start=data.indexOf(zipMagic)
  if(start<clr+8)throw new Error('缺少内嵌网页包')
  const end=data.lastIndexOf(Buffer.from('504b0506','hex'))+22
  if(end<=start+22||end>data.length||
    data.readUInt16LE(end-2)!==0||start+data.readUInt32LE(end-10)+data.readUInt32LE(end-6)!==end-22)
    throw new Error('内嵌网页包长度或目录异常')
  return data.subarray(start,end)
}

async function checkShare(commit,hash){
  const {files}=await verifySite('dist',commit,hash)
  const {default:unzipper}=await import('unzipper')
  const data=await readFile(join('release',product))
  const zip=embeddedSite(data)
  if(!zip.equals(await readFile(join('release','星落圣诞夜-离线网页.zip'))))
    throw new Error('离线网页 ZIP 和分享版内嵌资源不一致')
  const archive=await unzipper.Open.buffer(zip)
  const seen=new Set()
  for(const entry of archive.files){
    const name=entry.path
    const expected=files.get(name)
    if(!expected||seen.has(name)||entry.uncompressedSize!==expected.length||
      !expected.equals(await entry.buffer()))throw new Error('分享版网页与 CI 不符 '+name)
    seen.add(name)
  }
  if(seen.size!==files.size)throw new Error('分享版缺少网页文件')
  console.log('已拆验原生 x64 分享版和离线 ZIP，核对 '+seen.size+' 个网页文件，EXE 共 '+data.length+' 字节')
}

async function fileHashes(root) {
  const entries=await readdir(root,{recursive:true,withFileTypes:true})
  const result=new Map()
  for(const entry of entries){
    if(entry.isDirectory())continue
    if(!entry.isFile())throw new Error('发现非常规文件 '+entry.name)
    const path=join(entry.parentPath,entry.name)
    const hash=createHash('sha256')
    for await(const chunk of createReadStream(path))hash.update(chunk)
    result.set(relative(root,path),hash.digest('hex'))
  }
  return result
}

async function checkPortable(commit,hash) {
  const {files}=await verifySite('dist',commit,hash)
  // 复用锁文件中 electron-builder 的工具和 ASAR 读取器，不运行刚打出的程序。
  const {getPath7za}=await import('app-builder-lib/out/toolsets/7zip.js')
  const {extractFile,listPackage}=await import('@electron/asar')
  const portable=await readFile(join('release','星落圣诞夜-完整版.exe'))
  const launcher=architecture(portable)
  const tmp=await mkdtemp(join('release','check-'))
  try {
    const archive=join(tmp,'payload.7z')
    const root=join(tmp,'payload')
    await writeFile(archive,payload(portable))
    execFileSync(await getPath7za(),['x',archive,'-o'+root,'-y'],{windowsHide:true,timeout:120000})
    const inner=architecture(await readFile(join(root,product)))
    if(inner!=='x64')throw new Error('包内主程序必须为 x64')
    const expected=await fileHashes('release/win-unpacked')
    const actual=await fileHashes(root)
    if(actual.size!==expected.size)throw new Error('成品与 win-unpacked 的文件数量不同')
    for(const [name,digest] of expected){
      if(actual.get(name)!==digest)throw new Error('成品与 win-unpacked 不符 '+name)
    }
    const asar=join(root,'resources','app.asar')
    const names=listPackage(asar).map(path=>path.slice(1).split(sep).join('/'))
    for(const name of names){
      if(name.startsWith('dist/')&&!name.endsWith('/')&&!files.has(name.slice(5))&&
        !names.some(other=>other.startsWith(name+'/')))throw new Error('包内有额外网页文件 '+name)
    }
    for(const [name,data] of files){
      if(!data.equals(extractFile(asar,join('dist',name))))throw new Error('包内网页与 CI 不符 '+name)
    }
    for(const name of ['main.cjs','preload.cjs','star.ico']){
      const path=join('desktop',name)
      if(!(await readFile(path)).equals(extractFile(asar,path)))throw new Error('包内桌面文件不符 '+name)
    }
    console.log('NSIS 启动器 '+launcher+'，包内主程序 '+inner+'，逐一核对 '+actual.size+
      ' 个成品文件、'+files.size+' 个网页文件及桌面入口、预加载脚本和图标')
  }finally{
    await rm(tmp,{recursive:true,force:true,maxRetries:3})
  }
}

if(import.meta.main){
  const check=process.argv.includes('--full')?checkPortable:checkShare
  await check(process.env.GITHUB_SHA,process.argv[2])
}
